export const innerPowerConfigs = {
  id: '0013_inner_power_configs',
  statements: [
    `CREATE TABLE inner_power_configs (
      id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      member_uid VARCHAR(64) NOT NULL,
      slot TINYINT NOT NULL CHECK (slot BETWEEN 1 AND 4),
      name VARCHAR(64) NOT NULL,
      config_json TEXT NOT NULL,
      revision BIGINT NOT NULL DEFAULT 1,
      updated_at VARCHAR(40) NOT NULL,
      UNIQUE KEY config_member_slot (member_uid, slot),
      CONSTRAINT config_member_fk FOREIGN KEY (member_uid) REFERENCES members (uid) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`,
    `CREATE TABLE inner_power_requests (
      request_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      input_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      result_json TEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`,
  ],
};
