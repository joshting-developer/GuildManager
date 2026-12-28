import test from 'node:test';
import assert from 'node:assert/strict';
import { recapSeason } from '../src/season.js';
import { lineupImageFilename, newYearLine } from '../src/domain/lineup-image.js';

test('the New Year scene follows Taipei dates and turns itself off', () => {
  for (const [instant, expected] of [
    ['2026-12-27T15:59:59.999Z', false], ['2026-12-27T16:00:00Z', true],
    ['2026-12-31T16:00:00Z', true],
    ['2027-01-03T15:59:59.999Z', true], ['2027-01-03T16:00:00Z', false],
  ]) assert.equal(recapSeason(Date.parse(instant)), expected);
});

test('JPG themes have separate filenames and the plain JPEG name remains compatible', () => {
  const data = { date: '2026-12-25', title: '幫戰' };
  assert.equal(lineupImageFilename(data), '2026-12-25_幫戰_戰場排表.jpg');
  assert.equal(lineupImageFilename(data, { newYear: true }), '2026-12-25_幫戰_戰場排表_新年.jpg');
});

test('New Year lines stay the same for one event and vary between events', () => {
  const event = { date: '2026-12-30', title: '幫戰' };
  assert.equal(newYearLine(event), newYearLine({ ...event }));
  const lines = new Set(Array.from({ length: 40 }, (_, i) => newYearLine({ ...event, title: `約戰 ${i}` })));
  assert.equal(lines.size, 5);
});

import { selectWinterShow, winterShows } from '../src/domain/winter-show.js';

test('six equal visual choices, no immediate repeat, no competing slice needed for solo', () => {
  assert.deepEqual(winterShows, ['portal', 'bowling', 'slip', 'break', 'swap', 'grow']);
  for (const previous of [null, ...winterShows]) {
    for (const count of [1, 2, 8, 500]) {
      const options = (count === 1 ? winterShows.slice(0, 2) : winterShows).filter(k => k !== previous);
      for (let n = 0; n < 600; n++) {
        assert.equal(selectWinterShow(count, previous, () => (n + .5) / 600),
          options[Math.floor((n + .5) * options.length / 600)]);
      }
    }
  }
});
