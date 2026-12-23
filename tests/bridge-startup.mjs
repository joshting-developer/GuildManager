// Run inside the assembled bridge so these checks use the deployed validator.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { migrationStatus } from './bridge/startup.js';
import { mysqlMigrations as baseline } from './server/database/migrations.js';
import { mysqlMigrations as target } from './bridge/migrations.js';

const rows = target.map(({ id, statements }) => ({
  id, state: 'applied', completed_steps: statements.length,
  checksum: createHash('sha256').update(JSON.stringify(statements)).digest('hex'),
}));
async function canStart(ledger) {
  const database = { query: async sql => sql.includes('information_schema') ? [{ count: 1 }] : ledger };
  const status = await migrationStatus(database, baseline);
  return status.every(row => row.state === 'applied');
}

for (let length = 0; length <= rows.length; length++) {
  assert.equal(await canStart(rows.slice(0, length)), length === baseline.length || length === rows.length);
}
const last = rows.at(-1);
const replaceLast = changes => [...rows.slice(0, -1), { ...last, ...changes }];
assert.equal(await canStart(replaceLast({ state: 'started' })), false);
await assert.rejects(canStart(replaceLast({ completed_steps: 0 })), { code: 'MIGRATION_INCOMPLETE' });
await assert.rejects(canStart(replaceLast({ checksum: 'invalid' })), { code: 'MIGRATION_CHECKSUM' });
await assert.rejects(canStart([...rows, { ...last, id: '9999_unknown' }]), { code: 'MIGRATION_UNKNOWN_VERSION' });
await assert.rejects(canStart(rows.slice(1)), { code: 'MIGRATION_HISTORY_GAP' });
