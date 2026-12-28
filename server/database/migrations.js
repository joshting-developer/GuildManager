import { resetCardAwards } from './migrations/0019-reset-card-awards.js';
import { discordOAuthSettings } from './migrations/0018-discord-oauth-settings.js';
import { discordLogin } from './migrations/0017-discord-login.js';
import { cardSeason } from './migrations/0016-card-season.js';
import { cardAwards } from './migrations/0015-card-awards.js';
import { attackInnerPowerConfigs } from './migrations/0014-attack-inner-power-configs.js';
import { innerPowerConfigs } from './migrations/0013-inner-power-configs.js';
import { memberEditAudit } from './migrations/0011-member-edit-audit.js';
import { dropMemberUpdatedBy } from './migrations/0012-drop-member-updated-by.js';
import { discordSettings } from './migrations/0010-discord-settings.js';
import { lineupOb } from './migrations/0009-lineup-ob.js';
import { professionManagement } from './migrations/0008-profession-management.js';
import { battlePlayerStats } from './migrations/0006-battle-player-stats.js';
import { initialSchema } from './migrations/0001-initial-schema.js';
import { repositoryLock } from './migrations/0002-repository-lock.js';

import { fileMetadata } from './migrations/0003-file-metadata.js';

import { fileStaging } from './migrations/0004-file-staging.js';

import { attendance } from './migrations/0005-attendance.js';

import { eventVideoMoves } from './migrations/0007-event-video-moves.js';

export const mysqlMigrations = [initialSchema, repositoryLock, fileMetadata, fileStaging, attendance, battlePlayerStats, eventVideoMoves, professionManagement, lineupOb, discordSettings, memberEditAudit, dropMemberUpdatedBy, innerPowerConfigs, attackInnerPowerConfigs, cardAwards, cardSeason, discordLogin, discordOAuthSettings, resetCardAwards];
