import { InnerPowerError, validateInnerPowerConfig } from '../../src/domain/inner-power-config.js';
import { createInnerPowerStore } from './inner-power-store.js';

export function createInnerPowerRepository(db) {
  const defense = createInnerPowerStore(db, { configTable: 'inner_power_configs', requestTable: 'inner_power_requests', validate: validateInnerPowerConfig });
  return {
    async searchInnerPowerMembers(query = {}) {
      const q = query.q ?? '';
      if (typeof q !== 'string' || q.length > 64) throw new InnerPowerError('搜尋文字過長');
      const page = Number(query.page ?? 1);
      if (!Number.isSafeInteger(page) || page < 1 || page > 10000) throw new InnerPowerError('頁碼不正確');
      const professionId = query.professionId;
      if (professionId !== undefined && (!['string', 'number'].includes(typeof professionId) || !/^[1-9]\d*$/.test(String(professionId)) || !Number.isSafeInteger(Number(professionId)))) throw new InnerPowerError('職業不正確, 請重新選擇');
      const pattern = `%${q.replace(/[!%_]/g, char => `!${char}`)}%`;
      const professionFilter = professionId === undefined ? '' : ' AND (primary_profession_id=? OR secondary_profession_id=?)';
      const rows = await db.prepare(`SELECT uid, name, primary_profession_id AS primaryProfessionId, secondary_profession_id AS secondaryProfessionId FROM members WHERE removed_at IS NULL AND (name LIKE ? ESCAPE '!' OR uid LIKE ? ESCAPE '!')${professionFilter} ORDER BY name, uid LIMIT 51 OFFSET ?`).all(pattern, pattern, ...(professionId === undefined ? [] : [Number(professionId), Number(professionId)]), (page - 1) * 50);
      return { members: rows.slice(0, 50), hasMore: rows.length > 50 };
    },
    listInnerPowerConfigs: uid => defense.list(uid),
    saveInnerPowerConfig: (uid, id, input, access) => defense.save(uid, id, input, access),
    deleteInnerPowerConfig: (uid, id, input, access) => defense.remove(uid, id, input, access),
  };
}
