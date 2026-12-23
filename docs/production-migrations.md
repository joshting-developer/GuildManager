# 正式環境 MySQL migration

GitHub Actions 的 [Deploy workflow](../.github/workflows/deploy.yml) 依序執行 `Verify`、`Validation migration`、`Migrate`、`Deploy`。前一階段失敗就停在該階段。

1. **Verify** 跑隔離測試與建置。
2. **Validation migration** 取得目前部署的 Fly 映像 digest，用該映像的 migrations 建立隔離 MySQL。在舊 API 持續運作期間套用候選 migration，驗證舊版仍能登入、讀寫成員，新版也能讀到舊版寫入的資料。最後重啟舊版，另驗它能否在更新後的 schema 上啟動。這組成員測試是發布的基本檢查，受本次 schema 變更影響的功能仍須在 Verify 加上對應測試。
3. **Migrate** 核對 Fly 映像與目標、正式 MySQL 的 migration 紀錄，以及隔離驗證的起點。待套用的版本會在同一把 MySQL advisory lock 內先備份到私有 R2，讀回核對 SHA-256，再套用並比對驗證所得的版本紀錄。正式庫已符合目標版本時略過備份與 DDL。回退時只比對正式紀錄，沒有 migration 寫入。
4. **Deploy** 再核對目前映像與目標，發布已驗證的 commit 或明確指定的映像 digest，確認正式 HTTPS 的 `/api/live` 和 `/api/health`。

## GitHub Environment 設定

`Validation migration`、`Migrate` 與 `Deploy` 共用現有的 `fly` Environment、發布分支／Tag 規則，以及 `FLY_DEPLOY_CONFIG` 和 `FLY_API_TOKEN`。在同一個 Environment 新增下列兩個 Secrets。目前 workflow 只在 `Migrate` 的備份與套用步驟引用它們。

| Secret | 內容 |
| --- | --- |
| `MYSQL_MIGRATION_CONFIG` | JSON 物件，含 `DB_HOST`、`DB_DATABASE`、`DB_USERNAME`、`DB_PASSWORD`、`DB_SSL_MODE=verify_identity`、`DB_SSL_CA_BASE64`。`DB_PORT` 預設 3306。正式 MySQL 必須允許 runner 連線，帳號需要該 schema 的 migration 權限與 `mysqldump` 權限。 |
| `MIGRATION_BACKUP_CONFIG` | JSON 物件，含專用私有 R2 bucket 的 `R2_ENDPOINT`、`R2_BUCKET`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`，帳號須可寫入及讀回備份。 |

備份物件位於 `releases/<run-id>/<run-attempt>/<commit>.sql`，只存放在私有 bucket。設定正式憑證前，先用隔離資料確認 runner 網路、備份權限和還原流程。Fly App 仍使用 runtime 帳號，只在啟動時核對 migration。GitHub Environment 的審核與分支限制見 [GitHub 文件](https://docs.github.com/en/actions/concepts/workflows-and-actions/deployment-environments)。

## 舊映像重啟與回退

舊版可以在 migration 後繼續服務，仍可能在重啟時因為遇到新的 migration ID 而以 `MIGRATION_UNKNOWN_VERSION` 停止。預設在隔離驗證攔下，包含 Tag 觸發的發布。

### 先部署過渡映像

舊版因新增 migration ID 無法重啟時，對同一份待發布 commit 分兩次執行。先確認變更與舊程式相容。若會刪除舊程式依賴的欄位，先拆分 migration。

1. 在 GitHub Actions 手動執行 `Deploy`，只勾選 `bridge_only`。`image` 留空，`allow_rollback_incompatible` 保持關閉。這一步會部署到正式站，須先取得部署授權。
2. 工作流程從目前 Fly 映像建立過渡映像，保留舊版應用程式與 migration CLI，僅替換 API 啟動時的版本檢查。舊清單必須是候選清單的完整前綴。只接受完整舊版或完整新版的遷移紀錄，遇到未知版本、checksum 不符、步驟未完成或中間版本都會停止。這項檢查依據 `schema_migrations`，不會比對每個實體欄位。
3. 隔離 MySQL 驗證升級前、升級後與重啟後的讀寫，並確認候選版能讀到過渡版的寫入。成功後記下 `Validated bridge digest`。這次 `Migrate` 只核對正式庫仍在舊版，不執行備份或寫入。部署使用剛驗證的過渡映像 digest。
4. 確認過渡部署的 HTTPS 檢查通過，再對同一個 commit 打 Tag，或手動執行不帶選項的 `Deploy`。一般發布會重新取得已上線的過渡映像並驗證，通過後才備份、遷移與部署新版。若新版已上線，需回退時使用 `registry.fly.io/<app>@sha256:<digest>` 指向過渡映像，保留新版 schema。原始舊映像依然無法在新版 schema 啟動。

若隔離驗證失敗，先修正相容性問題。不要刪除遷移紀錄或修改已執行的 SQL。

### 例外發布與回退

若已安排發布窗口，維護者可在手動執行 `Deploy` 時明確勾選 `allow_rollback_incompatible`，接受當前映像在 migration 後無法重啟或直接回退。只有舊版重啟回報 `MIGRATION_UNKNOWN_VERSION` 且隔離 migration 確實推進時才套用這個選項。舊版持續運作、新版讀取、備份及正式 migration 檢查都須通過。

手動填入 `image` 回退時，指定映像必須先在隔離的目前 schema 通過啟動和資料讀取，再確認正式版本紀錄一致。映像回退不會還原 MySQL。如果 Fly 部署失敗而 migration 已成功，先檢查 Fly 與 schema，再決定重試相同版本或採用相容映像。若出現 `MIGRATION_INCOMPLETE`，先核對 `schema_migrations.completed_steps` 和實際 schema。MySQL DDL 可能已提交，盲目重跑或更改版本紀錄可能讓資料狀態更難判斷。參見 [MySQL 隱含提交說明](https://dev.mysql.com/doc/refman/8.4/en/implicit-commit.html)。

## 首次初始化或經授權的手動維護

首次初始化仍依 [Fly.io 部署](fly-deployment.md#首次設定) 在可信機器上執行。使用與發版 commit 一致的 migration 清單，確認資料庫目標、部署相容性和可還原備份後，在受控環境載入專用帳號的連線設定。

```sh
npm run db:status
npm run db:migrate
npm run db:status
```

第一次確認待套用版本符合預期，最後確認全部為 `applied`。若需手動復原，先保存現況和可能的新寫入，並另行取得正式資料操作授權。
