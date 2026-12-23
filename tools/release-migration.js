import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdtemp, open, rm, stat, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createMysqlDatabase, DatabaseError, mysqlPoolOptions } from '../server/database/mysql.js';
import { migrateMysql, migrationFingerprint, migrationStatus, MigrationError } from '../server/database/migrate.js';
import { mysqlMigrations } from '../server/database/migrations.js';
import { r2Config } from '../server/storage/r2.js';

const mode = process.argv[2];
const env = process.env;
let stage = 'Load migration configuration';

class ReleaseError extends Error {}

function requiredJson(name) {
  try {
    const value = JSON.parse(env[name]);
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {}
  throw new ReleaseError('Configure ' + name + ' as a JSON secret in the GitHub fly environment.');
}

async function digest(stream) {
  const hash = createHash('sha256');
  for await (const chunk of stream) hash.update(chunk);
  return hash.digest('hex');
}

async function saveBackup(dbEnv) {
  stage = 'Check private MySQL backup configuration';
  const backup = requiredJson('MIGRATION_BACKUP_CONFIG');
  let config;
  try {
    if (env.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Error();
    config = r2Config(backup);
  } catch {
    throw new ReleaseError('Check the dedicated private backup bucket endpoint and credentials in MIGRATION_BACKUP_CONFIG.');
  }
  if (!/^[a-zA-Z0-9_]+$/.test(dbEnv.DB_DATABASE) || !/^[0-9]+$/.test(env.GITHUB_RUN_ID)
    || !/^[0-9]+$/.test(env.GITHUB_RUN_ATTEMPT) || !/^[0-9a-f]{40}$/.test(env.GITHUB_SHA)) {
    throw new ReleaseError('Invalid migration database name or GitHub release identity.');
  }

  const directory = await mkdtemp(join(tmpdir(), 'guild-mysql-release-'));
  const dumpPath = join(directory, 'mysql.sql');
  const ssl = mysqlPoolOptions(dbEnv).ssl;
  const client = new S3Client({ endpoint: config.endpoint, region: 'auto', forcePathStyle: true,
    credentials: { accessKeyId: backup.R2_ACCESS_KEY_ID, secretAccessKey: backup.R2_SECRET_ACCESS_KEY },
    maxAttempts: 1, requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED' });
  try {
    stage = 'Create MySQL backup before DDL';
    const caPath = join(directory, 'ca.pem');
    await writeFile(caPath, ssl.ca, { mode: 0o600 });
    const output = await open(dumpPath, 'wx', 0o600);
    try {
      const dump = spawn('mysqldump', [
        '--no-defaults', '--protocol=TCP', '--host=' + dbEnv.DB_HOST, '--port=' + (dbEnv.DB_PORT || '3306'),
        '--user=' + dbEnv.DB_USERNAME, '--ssl-mode=VERIFY_IDENTITY', '--ssl-ca=' + caPath,
        '--single-transaction', '--quick', '--no-tablespaces', '--set-gtid-purged=OFF', '--hex-blob', '--skip-add-drop-table',
        '--default-character-set=utf8mb4', '--', dbEnv.DB_DATABASE,
      ], { env: { PATH: env.PATH, MYSQL_PWD: dbEnv.DB_PASSWORD }, stdio: ['ignore', output.fd, 'ignore'] });
      const [status] = await once(dump, 'close');
      if (status !== 0) throw new ReleaseError('mysqldump failed. Check MySQL reachability, TLS and backup grants. No migration was applied.');
    } finally {
      await output.close();
    }

    stage = 'Store and verify the private MySQL backup';
    const size = (await stat(dumpPath)).size;
    if (!size) throw new ReleaseError('mysqldump returned an empty backup.');
    const checksum = await digest(createReadStream(dumpPath));
    const key = 'releases/' + env.GITHUB_RUN_ID + '/' + env.GITHUB_RUN_ATTEMPT + '/' + env.GITHUB_SHA + '.sql';
    try {
      await client.send(new PutObjectCommand({ Bucket: config.bucket, Key: key, Body: createReadStream(dumpPath),
        ContentLength: size, Metadata: { sha256: checksum }, IfNoneMatch: '*' }));
    } catch {
      throw new ReleaseError('Backup upload failed. Check private R2 connectivity, bucket write access and whether this run already stored a backup.');
    }
    stage = 'Read back and verify the private MySQL backup';
    let stored;
    try {
      stored = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: key }));
    } catch {
      throw new ReleaseError('Backup read-back failed. Check access to the uploaded object before retrying.');
    }
    if (stored.ContentLength !== size || await digest(stored.Body) !== checksum) {
      throw new ReleaseError('The uploaded backup failed byte-for-byte checksum verification.');
    }
    console.log('Private MySQL backup stored and SHA-256 verified. Release run ' + env.GITHUB_RUN_ID + '/' + env.GITHUB_RUN_ATTEMPT + '.');
  } finally {
    client.destroy();
    await rm(directory, { recursive: true, force: true });
  }
}

async function applyProduction(database, dbEnv) {
  const { BASELINE_LEDGER: baseline, TARGET_LEDGER: target } = env;
  if (![baseline, target].every(value => /^[a-f0-9]{64}$/.test(value ?? ''))) {
    throw new ReleaseError('The validation job did not provide both migration ledger fingerprints.');
  }

  stage = 'Compare live MySQL migration ledger with the isolated rehearsal';
  const current = await migrationFingerprint(database);
  if (env.DEPLOY_IMAGE || env.BRIDGE_ONLY === 'true') {
    if (current !== baseline || baseline !== target) {
      throw new ReleaseError('Live migration ledger differs from the schema used for validation. Image-only deployment blocked.');
    }
    console.log('Image-only deployment validated against the live migration ledger. No migrations to run.');
    return;
  }
  const status = await migrationStatus(database, mysqlMigrations);
  if (status.some(({ state }) => state === 'started')) throw new MigrationError('MIGRATION_INCOMPLETE');
  if (current === target && status.every(({ state }) => state === 'applied')) {
    console.log('Production MySQL already matches the validated release. No migrations to run.');
    return;
  }
  if (baseline === target) {
    throw new ReleaseError('No migration was validated for this deployment. Refusing to apply pending SQL.');
  }
  if (current !== baseline) {
    throw new ReleaseError('Live migration ledger differs from the deployed-image baseline. Check for an out-of-band or partially completed migration.');
  }

  stage = 'Acquire production MySQL migration lock';
  const result = await migrateMysql(database, mysqlMigrations, {
    async beforeApply(connection) {
      stage = 'Recheck live MySQL migration ledger under lock';
      if (await migrationFingerprint(connection) !== baseline) {
        throw new ReleaseError('Live migration ledger changed before migration. Start a new release run.');
      }
      await saveBackup(dbEnv);
      stage = 'Apply production MySQL migration';
    },
  });
  stage = 'Verify the production MySQL migration result';
  const final = await migrationStatus(database, mysqlMigrations);
  if (final.some(({ state }) => state !== 'applied') || await migrationFingerprint(database) !== target) {
    throw new ReleaseError('Production migration ledger does not match the validated target. Inspect it before retrying or deploying.');
  }
  console.log('Production migrations applied: ' + result.applied.join(', '));
}

const recovery = {
  DATABASE_TLS: 'Check the MySQL CA, hostname and verify_identity configuration.',
  DATABASE_AUTHENTICATION: 'Check the dedicated migration account and its grants.',
  DATABASE_UNAVAILABLE: 'Check runner network access to the configured MySQL endpoint.',
  DATABASE_QUERY: 'Check the database operation and account grants. If DDL began, inspect schema_migrations before retrying.',
  MIGRATION_INCOMPLETE: 'A migration is marked started. Inspect completed_steps and the actual schema before retrying.',
  MIGRATION_BUSY: 'Another migration holds the lock. Wait for it to finish and start a new release run.',
  MIGRATION_UNKNOWN_VERSION: 'The release does not know a migration recorded in MySQL.',
  MIGRATION_CHECKSUM: 'A recorded migration has changed. Restore its original definition before retrying.',
  MIGRATION_HISTORY_GAP: 'A recorded migration follows a missing version. Inspect schema_migrations before retrying.',
  MIGRATION_LOCK_RELEASE: 'The migration connection failed to release its lock cleanly. Verify the ledger before retrying.',
};

let database;
try {
  switch (mode) {
    case 'fingerprint':
    case 'apply-validation':
      stage = 'Connect to isolated migration MySQL';
      database = createMysqlDatabase(env);
      if (mode === 'fingerprint') console.log(await migrationFingerprint(database));
      else {
        stage = 'Run candidate SQL on isolated MySQL';
        const result = await migrateMysql(database, mysqlMigrations);
        console.log('Isolated migrations applied: ' + (result.applied.join(', ') || 'none'));
      }
      break;
    case 'apply-production': {
      const dbEnv = { ...requiredJson('MYSQL_MIGRATION_CONFIG'), NODE_ENV: 'production' };
      if (dbEnv.DB_SSL_MODE !== 'verify_identity' || !dbEnv.DB_SSL_CA_BASE64 || dbEnv.DB_SSL_CA_FILE) {
        throw new ReleaseError('Use DB_SSL_MODE=verify_identity and DB_SSL_CA_BASE64 for the production migration account.');
      }
      database = createMysqlDatabase(dbEnv);
      await applyProduction(database, dbEnv);
      break;
    }
    default:
      throw new ReleaseError('Expected fingerprint, apply-validation or apply-production.');
  }
} catch (error) {
  const classified = error instanceof DatabaseError || error instanceof MigrationError;
  const code = classified ? error.code + '. ' : '';
  const migration = error.migrationId ? 'Migration ' + error.migrationId + ', SQL step ' + error.migrationStep + '. ' : '';
  const detail = error instanceof ReleaseError ? error.message : classified ? recovery[error.code] : '';
  console.error('::error title=' + stage + ' failed::' + migration + code +
    (detail || 'Check this stage configuration and private provider logs. Raw provider details are withheld.'));
  process.exitCode = 1;
} finally {
  if (database) await database.close().catch(() => {
    console.error('::error title=Close MySQL connection failed::Verify the migration ledger before retrying.');
    process.exitCode = 1;
  });
}
