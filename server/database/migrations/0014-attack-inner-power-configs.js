// 進攻套路與防守分表, 避免兩種公式的配置互相佔用四個套路位置。
export const attackInnerPowerConfigs = {
  id: '0014_attack_inner_power_configs',
  statements: [
    `CREATE TABLE attack_inner_power_configs (
      id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      member_uid VARCHAR(64) NOT NULL,
      slot TINYINT NOT NULL CHECK (slot BETWEEN 1 AND 4),
      name VARCHAR(64) NOT NULL,
      config_json TEXT NOT NULL,
      revision BIGINT NOT NULL DEFAULT 1,
      updated_at VARCHAR(40) NOT NULL,
      UNIQUE KEY attack_config_member_slot (member_uid, slot),
      CONSTRAINT attack_config_member_fk FOREIGN KEY (member_uid) REFERENCES members (uid) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`,
    `CREATE TABLE attack_inner_power_requests (
      request_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
      input_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      result_json TEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`,
  ],
};
