// Keep the distinction between previously eligible records and NULL (awards paused).
// Version 0 tells readCollection to use player_json with the current scoring rules.
export const resetCardAwards = {
  id: '0017_reset_card_awards',
  statements: [
    `UPDATE battle_player_stats SET card_awards = JSON_OBJECT('version', 0)
      WHERE card_awards IS NOT NULL AND COALESCE(JSON_EXTRACT(card_awards, '$.version'), 0) < 4`,
  ],
};
