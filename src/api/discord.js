import { sessionFetch } from './session.js';

async function call(path, input) {
  let response;
  try {
    response = await sessionFetch('/api/auth/discord/' + path, input ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
    } : {});
  } catch {
    throw new Error('無法連線, 請稍後重試');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error?.message || '無法完成操作, 請稍後重試');
  return data;
}

export function discordChoices(source, search, professionId) {
  const query = new URLSearchParams({ source, search });
  if (professionId) query.set('professionId', professionId);
  return call('choices?' + query);
}
export const applyDiscord = (uid, image) => call('apply', { uid, image });

export async function readProof(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || !file.size || file.size > 4 * 1024 * 1024)
    throw new Error('請選擇 4 MB 以內的 PNG、JPEG 或 WebP 圖片');
  const src = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('無法讀取圖片, 請重新選擇'));
    reader.readAsDataURL(file);
  });
  const preview = new Image();
  preview.src = src;
  await preview.decode().catch(() => { throw new Error('無法顯示圖片, 請重新選擇'); });
  return { mimeType: file.type, base64: src.split(',')[1] };
}
