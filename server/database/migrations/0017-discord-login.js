export const discordLogin = {
  id: '0017_discord_login',
  statements: [
    `CREATE TABLE discord_sessions (
      token_hash CHAR(64) PRIMARY KEY,
      discord_id VARCHAR(20) NOT NULL,
      username VARCHAR(64) NOT NULL,
      expires_at BIGINT NOT NULL,
      KEY session_expiry (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`,
    `CREATE TABLE discord_applications (
      discord_id VARCHAR(20) PRIMARY KEY,
      username VARCHAR(64) NOT NULL,
      request_id CHAR(36) NOT NULL UNIQUE,
      member_uid VARCHAR(64) NOT NULL,
      status ENUM('pending','approved','rejected') NOT NULL,
      approved TINYINT GENERATED ALWAYS AS (IF(status='approved',1,NULL)) STORED,
      proof_file_id VARCHAR(64) NULL,
      submitted_at VARCHAR(32) NOT NULL,
      reviewed_at VARCHAR(32) NULL,
      reviewed_by VARCHAR(64) NULL,
      UNIQUE KEY one_binding (member_uid,approved),
      KEY review_queue (status,submitted_at,request_id),
      FOREIGN KEY (member_uid) REFERENCES members(uid) ON DELETE CASCADE,
      FOREIGN KEY (proof_file_id) REFERENCES file_metadata(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`,
  ],
};
