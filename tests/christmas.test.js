import test from 'node:test';
import assert from 'node:assert/strict';
import { christmasSeason } from '../src/season.js';
import { lineupImageFilename } from '../src/domain/lineup-image.js';

test('Taipei Christmas starts at Dec 1 midnight and ends before Dec 28 each year', () => {
  for (const year of [2026, 2027, 2028]) {
    for (const [instant, expected] of [
      ['11-30T15:59:59.999Z', false], ['11-30T16:00:00Z', true],
      ['12-27T15:59:59.999Z', true], ['12-27T16:00:00Z', false],
      ['12-31T16:00:00Z', false],
    ]) assert.equal(christmasSeason(Date.parse(`${year}-${instant}`)), expected);
  }
});

test('PNG themes have separate filenames and the plain JPEG name remains compatible', () => {
  const data = { date: '2026-12-25', title: '幫戰' };
  assert.equal(lineupImageFilename(data), '2026-12-25_幫戰_戰場排表.jpg');
  assert.equal(lineupImageFilename(data, { format: 'png' }), '2026-12-25_幫戰_戰場排表.png');
  assert.equal(lineupImageFilename(data, { format: 'png', christmas: true }), '2026-12-25_幫戰_戰場排表_聖誕.png');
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
