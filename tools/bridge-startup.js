// Installed only in the temporary image, alongside the candidate manifest.
import { migrationStatus as check, MigrationError } from '../server/database/migrate.js';
import { mysqlMigrations as target } from './migrations.js';

export { MigrationError };

export async function migrationStatus(database, deployed) {
  if (target.length <= deployed.length || deployed.some((item, index) =>
    item.id !== target[index].id || JSON.stringify(item.statements) !== JSON.stringify(target[index].statements))) {
    throw new MigrationError('MIGRATION_MANIFEST');
  }
  const status = await check(database, target);
  if (status.some((row, index) => row.state === 'applied' && row.completedSteps !== target[index].statements.length)) {
    throw new MigrationError('MIGRATION_INCOMPLETE');
  }
  // The original API rejects every non-applied row. Only trim the entire
  // unstarted suffix, never a partial upgrade or a missing baseline row.
  return status.slice(deployed.length).every(row => row.state === 'pending')
    ? status.slice(0, deployed.length)
    : status;
}
