FROM guild-migration-baseline
WORKDIR /app
# Keep the deployed app and its migration CLI intact. Only API startup gets
# the additional manifest. A different entrypoint must be reviewed first.
COPY server/database/migrations.js ./bridge/migrations.js
COPY server/database/migrations/ ./bridge/migrations/
COPY tools/bridge-startup.js ./bridge/startup.js
USER root
RUN grep -Fxq "import { migrationStatus, MigrationError } from './database/migrate.js';" server/index.js && \
    sed -i "s|from './database/migrate.js'|from '../bridge/startup.js'|" server/index.js
USER node
