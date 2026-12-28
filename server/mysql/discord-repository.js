import { randomUUID } from 'node:crypto';
import { AuthError } from './auth-repository.js';
import { createFileMetadataRepository } from './file-metadata.js';

const stale = () => new AuthError(409, 'DISCORD_CHANGED', '申請狀態已變更, 請重新整理');
const unavailable = () => new AuthError(409, 'DISCORD_MEMBER_UNAVAILABLE', '這個角色已綁定或不在名單中, 請重新選擇');
const active = 'removed_at IS NULL AND (is_in_guild=1 OR is_in_club=1)';

export function createDiscordRepository(db) {
  const files = createFileMetadataRepository(db);
  async function eligible(uid, lock) {
    const member = await db.prepare(`SELECT uid FROM members WHERE uid=? AND ${active}${lock}`).get(uid);
    if (!member || member.uid !== uid ||
        await db.prepare('SELECT 1 FROM discord_applications WHERE member_uid=? AND approved=1').get(uid))
      throw unavailable();
  }
  return {
    async discordChoices({ source, search = '', professionId }) {
      if (!['guild', 'club'].includes(source) || typeof search !== 'string' || search.length > 64)
        throw new AuthError(422, 'INVALID_SEARCH', '請重新選擇名單或輸入角色名稱');
      if (professionId !== undefined && (typeof professionId !== 'string' || !/^[1-9]\d{0,8}$/.test(professionId)))
        throw new AuthError(422, 'INVALID_SEARCH', '請重新選擇職業');
      const column = source === 'guild' ? 'is_in_guild' : 'is_in_club';
      const job = professionId === undefined ? null : Number(professionId);
      const members = await db.prepare(`SELECT uid,name,is_in_guild AS isInGuild,is_in_club AS isInClub,
        primary_profession_id AS primaryProfessionId,secondary_profession_id AS secondaryProfessionId,
        primary_profession AS profession FROM members m WHERE removed_at IS NULL AND ${column}=1
        AND (? IS NULL OR primary_profession_id=? OR secondary_profession_id=?)
        AND LOCATE(LOWER(?),LOWER(name))>0
        AND NOT EXISTS (SELECT 1 FROM discord_applications a WHERE a.member_uid=m.uid AND approved=1)
        ORDER BY name,uid LIMIT 51`).all(job, job, job, search.trim());
      return { members: members.slice(0, 50), hasMore: members.length > 50 };
    },

    async submitDiscordApplication(uid, { assertApplicant, file }) {
      if (typeof uid !== 'string' || !uid || uid.length > 64) throw unavailable();
      return db.transaction(async () => {
        const applicant = await assertApplicant();
        await eligible(uid, file ? ' FOR UPDATE' : '');
        const current = await db.prepare('SELECT status,member_uid FROM discord_applications WHERE discord_id=? FOR UPDATE')
          .get(applicant.id);
        if (current?.status === 'pending' && current.member_uid === uid) return { status: 'pending' };
        if (current && current.status !== 'rejected') throw stale();
        if (!file) return { requiresFile: true };
        const proofId = await files.insert(file);
        // A fresh server ID on every resubmission prevents an old review approving a different proof.
        const values = [applicant.username, randomUUID(), uid, proofId, new Date().toISOString(), applicant.id];
        if (current) {
          await db.prepare(`UPDATE discord_applications SET username=?,request_id=?,member_uid=?,proof_file_id=?,
            submitted_at=?,status='pending',reviewed_by=NULL,reviewed_at=NULL WHERE discord_id=?`).run(values);
        } else {
          await db.prepare(`INSERT INTO discord_applications
            (username,request_id,member_uid,proof_file_id,submitted_at,discord_id,status) VALUES (?,?,?,?,?,?,'pending')`).run(values);
        }
        return { status: 'pending' };
      });
    },

    async listDiscordApplications(page, status = 'pending') {
      if (!['pending', 'approved'].includes(status))
        throw new AuthError(422, 'INVALID_STATUS', '請重新選擇審核狀態');
      if (!Number.isSafeInteger(page) || page < 1 || page > 10000)
        throw new AuthError(422, 'INVALID_PAGE', '頁碼不正確');
      const rows = await db.prepare(`SELECT a.request_id AS id,a.username,a.discord_id AS discordId,
        m.uid,m.name,a.submitted_at AS submittedAt,a.reviewed_at AS reviewedAt
        FROM discord_applications a JOIN members m ON m.uid=a.member_uid
        WHERE a.status=? ORDER BY a.submitted_at,a.request_id LIMIT 21 OFFSET ?`).all(status, (page - 1) * 20);
      return { applications: rows.slice(0, 20), hasMore: rows.length > 20 };
    },

    async unlinkDiscord(id, input, { assertAccess }) {
      return db.transaction(async () => {
        await assertAccess();
        const row = await db.prepare(`SELECT discord_id,member_uid FROM discord_applications
          WHERE request_id=? AND status='approved' FOR UPDATE`).get(id);
        if (!row || row.member_uid !== input?.uid) throw stale();
        await db.prepare('DELETE FROM discord_sessions WHERE discord_id=?').run(row.discord_id);
        await db.prepare('DELETE FROM discord_applications WHERE request_id=?').run(id);
        return { unlinked: true };
      });
    },

    async getDiscordProof(id) {
      const row = await db.prepare("SELECT proof_file_id FROM discord_applications WHERE request_id=? AND status='pending'").get(id);
      if (!row) throw stale();
      return files.get(row.proof_file_id);
    },

    async reviewDiscordApplication(id, input, { assertAccess }) {
      if (typeof input?.uid !== 'string' || !input.uid || input.uid.length > 64) throw stale();
      const status = input.status;
      if (!['approved', 'rejected'].includes(status)) throw new AuthError(422, 'INVALID_REVIEW', '請選擇通過或退回');
      return db.transaction(async () => {
        const admin = await assertAccess();
        if (status === 'approved') await eligible(input.uid, ' FOR UPDATE');
        const row = await db.prepare('SELECT member_uid,status FROM discord_applications WHERE request_id=? FOR UPDATE').get(id);
        if (!row || row.member_uid !== input.uid || row.status !== 'pending') throw stale();
        const reviewed = [new Date().toISOString(), admin.id];
        await db.prepare(`UPDATE discord_applications SET status=?,reviewed_at=?,reviewed_by=?,proof_file_id=NULL
          WHERE request_id=?`).run(status, ...reviewed, id);
        if (status === 'approved') {
          // One owner per UID. Other applicants can immediately choose another character.
          await db.prepare(`UPDATE discord_applications SET status='rejected',reviewed_at=?,reviewed_by=?,proof_file_id=NULL
            WHERE member_uid=? AND status='pending'`).run(...reviewed, row.member_uid);
        }
        return { status };
      });
    },
  };
}
