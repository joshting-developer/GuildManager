import { sessionFetch } from './session.js';

// scope 為 'attack' 時改用進攻套路的獨立路由, 成員搜尋兩邊共用。
export function createInnerPowerClient({ fetchImpl = sessionFetch, scope = 'defense' } = {}) {
  async function call(path, method = 'GET', input) {
    let response;
    try {
      response = await fetchImpl(`/api/inner-power${path}`, { method, ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}) });
    } catch { throw new Error('無法連線, 請稍後重試'); }
    let data;
    try { data = await response.json(); } catch { throw new Error('回應格式不正確, 請重新載入'); }
    if (!response.ok) {
      const error = new Error(data.error?.message || '無法完成配置操作');
      error.code = data.error?.code;
      throw error;
    }
    return data;
  }
  const path = uid => `${scope === 'attack' ? '/attack' : ''}/members/${encodeURIComponent(uid)}/configs`;
  return {
    members: (q = '', page = 1, professionId) => call(`/members?${new URLSearchParams({ q, page, ...(professionId != null ? { professionId } : {}) })}`),
    list: uid => call(path(uid)),
    save: (uid, id, input) => call(`${path(uid)}${id ? `/${encodeURIComponent(id)}` : ''}`, id ? 'PATCH' : 'POST', input),
    remove: (uid, id, input) => call(`${path(uid)}/${encodeURIComponent(id)}`, 'DELETE', input),
  };
}
