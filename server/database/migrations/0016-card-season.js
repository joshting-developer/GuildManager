// Link only submissions with a verified roster identity. Never match by display name.
export const cardSeason = {
  id: '0016_card_season',
  statements: [
    `CREATE TABLE card_video_owners (
      video_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      member_uid VARCHAR(64) NOT NULL,
      awarded TINYINT NOT NULL,
      KEY by_member (member_uid),
      FOREIGN KEY (video_id) REFERENCES event_video_submissions(id) ON DELETE CASCADE,
      FOREIGN KEY (member_uid) REFERENCES members(uid) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`,
    `INSERT INTO card_video_owners (video_id,member_uid,awarded)
      SELECT v.id,m.uid,m.video_award=1 FROM event_video_requests r
      JOIN event_video_submissions v ON v.id=CONVERT(JSON_UNQUOTE(JSON_EXTRACT(r.result_json,'$.video.id')) USING ascii) COLLATE ascii_bin
      JOIN members m ON m.uid=JSON_UNQUOTE(JSON_EXTRACT(r.input_json,'$.memberUid')) COLLATE utf8mb4_bin
      WHERE JSON_TYPE(JSON_EXTRACT(r.input_json,'$.memberUid'))='STRING'
        AND v.created_at >= '2026-12-15T16:00:00.000Z'
        AND NOT EXISTS (SELECT 1 FROM member_uid_revisions retired WHERE retired.uid=m.uid)`,
  ],
};
