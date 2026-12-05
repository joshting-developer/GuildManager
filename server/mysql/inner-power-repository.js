import { createHash, randomUUID } from 'node:crypto';
import { InnerPowerError, validateInnerPowerConfig } from '../../src/domain/inner-power-config.js';

export function createInnerPowerRepository(db) {
  const decode = row => ({ id: row.id, memberUid: row.member_uid, slot: Number(row.slot), revision: row.revision, updatedAt: row.updated_at, ...JSON.parse(row.config_json) });
  async function member(uid, lock = '') {
    if (typeof uid !== 'string' || !uid || uid.length > 64) throw new InnerPowerError('成員識別碼不正確');
    const row = await db.prepare(`SELECT uid, name, removed_at FROM members WHERE uid=?${lock}`).get(uid);
    if (!row || row.removed_at !== null) throw new InnerPowerError('找不到這位成員, 請重新選擇', 404, 'MEMBER_NOT_FOUND');
    return { uid: row.uid, name: row.name };
  }
  async function mutate(uid, id, input, access, deleting) {
    if (!input || typeof input.requestId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(input.requestId)) throw new InnerPowerError('操作識別碼不正確, 請重新操作');
    if (id && (!Number.isSafeInteger(input.revision) || input.revision < 1)) throw new InnerPowerError('配置版本不正確, 請重新載入');
    const config = deleting ? null : validateInnerPowerConfig(input);
    const requestedSlot = deleting ? undefined : input.slot;
    const hash = createHash('sha256').update(JSON.stringify([uid, id, deleting, input.revision, config, ...(requestedSlot === undefined ? [] : [requestedSlot])])).digest('hex');
    return db.transaction(async () => {
      const owner = await member(uid, ' FOR UPDATE');
      await access.assertAccess();
      const previous = await db.prepare('SELECT input_hash, result_json FROM inner_power_requests WHERE request_id=?').get(input.requestId);
      if (previous) {
        if (previous.input_hash !== hash) throw new InnerPowerError('此操作識別碼已用於其他資料', 409, 'REQUEST_CONFLICT');
        return JSON.parse(previous.result_json);
      }
      let result;
      if (id) {
        const current = await db.prepare('SELECT id, revision, slot FROM inner_power_configs WHERE id=? AND member_uid=? FOR UPDATE').get(id, uid);
        if (!current) throw new InnerPowerError('找不到這套配置, 請重新載入', 404, 'CONFIG_NOT_FOUND');
        if (requestedSlot !== undefined && requestedSlot !== Number(current.slot)) throw new InnerPowerError('套路位置已變更, 請重新載入', 409, 'CONFIG_CONFLICT');
        if (current.revision !== input.revision) throw new InnerPowerError('配置已被其他人修改, 請重新載入後再操作', 409, 'CONFIG_CONFLICT');
        if (deleting) {
          await db.prepare('DELETE FROM inner_power_configs WHERE id=?').run(id);
          result = { deleted: id };
        } else {
          await db.prepare('UPDATE inner_power_configs SET name=?, config_json=?, revision=revision+1, updated_at=? WHERE id=?').run(config.name, JSON.stringify(config), new Date().toISOString(), id);
        }
      } else {
        const used = await db.prepare('SELECT slot FROM inner_power_configs WHERE member_uid=? ORDER BY slot LIMIT 4').all(uid);
        const slot = requestedSlot ?? [1, 2, 3, 4].find(value => !used.some(row => Number(row.slot) === value));
        if (!slot) throw new InnerPowerError('這位成員已儲存 4 套配置, 請選擇既有配置更新或刪除', 409, 'CONFIG_LIMIT');
        if (used.some(row => Number(row.slot) === slot)) throw new InnerPowerError('此套路已被其他人儲存, 請重新載入後再操作', 409, 'CONFIG_CONFLICT');
        id = randomUUID();
        await db.prepare('INSERT INTO inner_power_configs (id, member_uid, slot, name, config_json, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, uid, slot, config.name, JSON.stringify(config), new Date().toISOString());
      }
      if (!result) result = { member: owner, config: decode(await db.prepare('SELECT * FROM inner_power_configs WHERE id=?').get(id)) };
      await db.prepare('INSERT INTO inner_power_requests VALUES (?, ?, ?)').run(input.requestId, hash, JSON.stringify(result));
      return result;
    });
  }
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
    async listInnerPowerConfigs(uid) {
      const owner = await member(uid);
      const rows = await db.prepare('SELECT * FROM inner_power_configs WHERE member_uid=? ORDER BY slot LIMIT 4').all(uid);
      return { member: owner, configs: rows.map(decode) };
    },
    saveInnerPowerConfig: (uid, id, input, access) => mutate(uid, id, input, access, false),
    deleteInnerPowerConfig: (uid, id, input, access) => mutate(uid, id, input, access, true),
  };
}
