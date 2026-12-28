import test from 'node:test';
import assert from 'node:assert/strict';
import { frameOptions } from '../src/domain/cat-style.js';
import { achievements, videoBadges } from '../src/domain/battle-card.js';
const available = titles => frameOptions(titles).filter(f => f.available).map(f => f.name);
test('video badges do not unlock frames, hidden titles unlock the moon', () => {
  assert.deepEqual(available(videoBadges), ['原框']);
  assert.deepEqual(available(achievements.slice(-1)), ['原框','星月流光']);
});
test('frame thresholds include the required title', () => {
  for (const [n,name] of [[3,'秋日楓葉'],[5,'櫻花'],[7,'雲端月兔'],[10,'錦鯉逐浪'],[15,'玄龍夜焰']]) {
    assert.ok(!available(achievements.slice(0,n-1)).includes(name));
    assert.ok(available(achievements.slice(0,n)).includes(name));
  }
});
