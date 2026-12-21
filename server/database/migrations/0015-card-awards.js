// Existing records keep their original stats. NULL denotes a pre-collection upload.
export const cardAwards = {
  id: '0015_card_awards',
  statements: [
    'ALTER TABLE battle_player_stats ADD COLUMN card_awards JSON NULL, ALGORITHM=INSTANT',
    // 0 = no submission, 1 = awarded, 2 = submitted while awards paused.
    'ALTER TABLE members ADD COLUMN video_award TINYINT NOT NULL DEFAULT 0 INVISIBLE, ALGORITHM=INSTANT',
    `UPDATE members m JOIN event_video_requests v
      ON m.uid = JSON_UNQUOTE(JSON_EXTRACT(v.input_json, '$.memberUid')) COLLATE utf8mb4_bin
      SET m.video_award = 1 WHERE JSON_TYPE(JSON_EXTRACT(v.input_json, '$.memberUid')) = 'STRING'
      AND NOT EXISTS (SELECT 1 FROM member_uid_revisions retired WHERE retired.uid=m.uid)`,
  ],
};
