import { calculateAwards } from '../card-features.js';
import { hasStreak, qualifies, streakTitle, videoTitle, earnedTitles, attendanceTitles } from '../../src/domain/battle-card.js';

// Persist one proof per player in the same transaction as its source round.
// Member corrections use the existing UID links; deleting a round removes only its proofs.
export function roundAwards(players) {
  const highest = new Map();
  for (const p of players) highest.set(p.side, Math.max(highest.get(p.side) || 0, p.seriousInjury || 0));
  return players.map(player => ({
    names: earnedTitles([{ player }]).filter(t => t.unlocked).map(t => t.name),
    leader: player.seriousInjury > 0 && player.seriousInjury === highest.get(player.side),
    side: player.side,
  }));
}

export async function readCollection(db, uid, videoAward) {
  const rows = await db.prepare(`SELECT r.id, r.round_number, r.played_at, r.battle_type, r.our_side, r.is_internal,
    p.card_awards, IF(p.card_awards IS NULL,p.player_json,NULL) AS legacy_player,
    CASE WHEN p.card_awards IS NULL AND r.is_internal=0 AND r.our_side IS NOT NULL
      AND JSON_VALUE(p.player_json, '$.seriousInjury' RETURNING UNSIGNED)>0
      AND JSON_UNQUOTE(JSON_EXTRACT(p.player_json, '$.side'))=r.our_side
      THEN JSON_VALUE(p.player_json, '$.seriousInjury' RETURNING UNSIGNED) = (
        SELECT MAX(JSON_VALUE(m.player_json, '$.seriousInjury' RETURNING UNSIGNED))
        FROM battle_player_stats m WHERE m.record_id=p.record_id
        AND JSON_UNQUOTE(JSON_EXTRACT(m.player_json, '$.side'))=r.our_side
      ) ELSE 0 END AS legacy_peak
    FROM battle_player_links l
    JOIN battle_player_stats p ON p.record_id=l.record_id AND p.player_index=l.player_index
    JOIN battle_records r ON r.id=l.record_id WHERE l.member_uid=?
      ${calculateAwards ? '' : 'AND p.card_awards IS NOT NULL'}`).all(uid);
  const names = new Set();
  if (videoAward === 1 || (videoAward === 2 && calculateAwards)) names.add(videoTitle);
  const legacy = [];
  const days = [];
  const rounds = [];
  for (const row of rows) {
    const info = { recordId: row.id, playedAt: row.played_at, type: row.battle_type, roundNumber: row.round_number };
    if (row.card_awards == null) {
      const player = JSON.parse(row.legacy_player);
      info.qualified = qualifies(player);
      legacy.push({ ...info, player, mostInjuries: !!Number(row.legacy_peak) });
    } else {
      const proof = JSON.parse(row.card_awards);
      info.qualified = proof.names.includes('我沒在摸魚');
      for (const name of proof.names) names.add(name);
      if (!Number(row.is_internal) && row.our_side && proof.side === row.our_side && proof.leader)
        names.add('奈何橋月票');
    }
    rounds.push(info);
    if (info.type === 'scrimmage') days.push(info);
  }
  if (legacy.length) for (const t of earnedTitles(legacy)) if (t.unlocked && t.name !== streakTitle) names.add(t.name);
  if (hasStreak(rounds)) names.add(streakTitle);
  for (const name of attendanceTitles(days)) names.add(name);
  return { collection: [...names] };
}
