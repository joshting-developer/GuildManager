// Taiwan is UTC+8 all year. Keep this independent of the browser's time zone.
export function christmasSeason(now = Date.now()) {
  const local = new Date(now + 8 * 3600000);
  return local.getUTCMonth() === 11 && local.getUTCDate() <= 27;
}

export function readDecorations() {
  try { return localStorage.getItem('guild-christmas') !== 'off'; }
  catch { return true; }
}
