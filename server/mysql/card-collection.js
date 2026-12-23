import { calculateAwards } from '../card-features.js';
import { earnedTitles, performanceScore, seasonStart, taipeiDay, videoBadges } from '../../src/domain/battle-card.js';

export function roundAwards(players) {
  return players.map(player => ({ version: 2, names: [], score: performanceScore(player) }));
}

export function monthlyVideos(rows) {
  const months = new Map();
  for (const row of rows) {
    const date = taipeiDay(row.created_at);
    if (date < seasonStart || !date.startsWith('20')) continue;
    const month = date.slice(0, 7);
    if (!months.has(month)) months.set(month, new Set());
    for (const url of [row.first_url, row.second_url]) {
      if (url?.trim()) months.get(month).add(url.trim());
    }
  }
  return months;
}

export async function readCollection(db, uid) {
  // Old proofs store title names, not scores. Recalculate them without altering battle history.
  const rows = await db.prepare(`SELECT r.id,r.round_number,r.played_at,p.card_awards,
    IF(JSON_EXTRACT(p.card_awards,'$.version')=2,NULL,p.player_json) AS legacy_player
    FROM battle_player_links l
    JOIN battle_player_stats p ON p.record_id=l.record_id AND p.player_index=l.player_index
    JOIN battle_records r ON r.id=l.record_id WHERE l.member_uid=? AND r.played_at>=?
      ${calculateAwards ? '' : 'AND p.card_awards IS NOT NULL'}`).all(uid, '2026-12-15');
  const rounds = rows.map(row => ({
    recordId: row.id, playedAt: row.played_at, roundNumber: row.round_number,
    score: row.legacy_player ? performanceScore(JSON.parse(row.legacy_player)) : JSON.parse(row.card_awards).score,
  }));
  const collection = earnedTitles(rounds).filter(t => t.unlocked).map(t => t.name);
  const month = taipeiDay(new Date().toISOString()).slice(0, 7);
  const videos = await db.prepare(`SELECT v.created_at,v.first_url,v.second_url,o.awarded
    FROM card_video_owners o JOIN event_video_submissions v ON v.id=o.video_id
    JOIN scheduled_events e ON e.id=v.event_id WHERE o.member_uid=? AND e.deleted_at IS NULL
    AND v.created_at >= '2026-12-15T16:00:00.000Z'`).all(uid);
  const months = monthlyVideos(videos);
  const eligible = calculateAwards ? months : monthlyVideos(videos.filter(v => Number(v.awarded)));
  const best = Math.max(0, ...Array.from(eligible.values(), urls => urls.size));
  for (const badge of videoBadges) if (best >= badge.count) collection.push(badge.name);
  const leave = await db.prepare(`SELECT COUNT(*) AS total FROM event_member_responses r
    JOIN scheduled_events e ON e.id=r.event_id JOIN event_dates d ON d.event_id=e.id
    WHERE r.member_uid=? AND r.status='leave' AND e.deleted_at IS NULL AND d.date>=?
    AND d.date<DATE_ADD(?, INTERVAL 1 MONTH)`).get(uid, [seasonStart, month + '-01'].sort().at(-1), month + '-01');
  return { collection, activity: { month, videos: months.get(month)?.size || 0, leaves: Number(leave.total) } };
}
