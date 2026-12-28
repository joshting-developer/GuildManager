// Taiwan is UTC+8 all year. Keep this independent of the browser's time zone.
export function christmasSeason(now = Date.now()) {
  const local = new Date(now + 8 * 3600000);
  return local.getUTCMonth() === 11 && local.getUTCDate() <= 27;
}

export function readDecorations() {
  try { return localStorage.getItem('guild-christmas') !== 'off'; }
  catch { return true; }
}

export function recapSeason(now = Date.now()) {
  return now >= Date.parse('2026-12-28T00:00:00+08:00') &&
    now < Date.parse('2027-01-04T00:00:00+08:00');
}
