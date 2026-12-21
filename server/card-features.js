// Read once at process startup. No settings table or polling.
function enabled(name) {
  const value = (process.env[name] ?? 'true').trim().toLowerCase();
  if (['true', '1', 'on'].includes(value)) return true;
  if (['false', '0', 'off'].includes(value)) return false;
  throw new Error(name + ' must be true or false');
}
export const battleCardsEnabled = enabled('BATTLE_CARDS_ENABLED');
export const calculateAwards = enabled('BATTLE_AWARDS_ENABLED');
