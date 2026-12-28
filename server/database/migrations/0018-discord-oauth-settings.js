export const discordOAuthSettings = {
  id: '0018_discord_oauth_settings',
  statements: [
    `CREATE TABLE discord_oauth_settings (
      id TINYINT PRIMARY KEY CHECK (id=1),
      client_id VARCHAR(20) NULL,
      encrypted_secret VARCHAR(512) NULL,
      revision INT UNSIGNED NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`,
    'INSERT INTO discord_oauth_settings (id) VALUES (1)',
  ],
};
