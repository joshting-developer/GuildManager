import { validateAttackConfig } from '../../src/domain/attack-inner-power-config.js';
import { createInnerPowerStore } from './inner-power-store.js';

// 進攻套路與防守分表保存, 成員搜尋沿用防守 Repository 的共用選單。
export function createAttackInnerPowerRepository(db) {
  const attack = createInnerPowerStore(db, { configTable: 'attack_inner_power_configs', requestTable: 'attack_inner_power_requests', validate: validateAttackConfig });
  return {
    listAttackInnerPowerConfigs: uid => attack.list(uid),
    saveAttackInnerPowerConfig: (uid, id, input, access) => attack.save(uid, id, input, access),
    deleteAttackInnerPowerConfig: (uid, id, input, access) => attack.remove(uid, id, input, access),
  };
}
