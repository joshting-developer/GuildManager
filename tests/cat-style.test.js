import test from 'node:test';
import assert from 'node:assert/strict';
import { catOptions, catStyle, wardrobe } from '../src/domain/cat-style.js';
import { achievements, videoBadges } from '../src/domain/battle-card.js';

test('personal defaults are repeatable and distinct, saved choices take priority', () => {
  const options = catOptions([]);
  const a = catStyle('001', options);
  assert.deepEqual(a, catStyle('001', options));
  assert.notDeepEqual(a, catStyle('002', options));
  assert.deepEqual(catStyle('002', options, a), a);
  assert.equal(catStyle('001', options, {hat:'金色皇冠'}).hat, '無');
});
test('cosmetics require the correct kind of achievement', () => {
  assert.deepEqual(catOptions([...achievements,...videoBadges]), wardrobe);
  assert.deepEqual(catOptions(videoBadges).hat, ['無']);
  assert.deepEqual(Object.keys(wardrobe), ['fur','hat','frame']);
  for (const [n,slot,item] of [[5,'hat','小鈴鐺'],[10,'hat','蝴蝶結'],[20,'hat','金色皇冠'],[25,'hat','傳說龍角']]) {
    assert.ok(!catOptions(achievements.slice(0,n-1))[slot].includes(item));
    assert.ok(catOptions(achievements.slice(0,n))[slot].includes(item));
  }
  assert.ok(catOptions(achievements.slice(-1)).hat.includes('星月冠'));
  for (let i=0; i<50; i++) assert.equal(catStyle('test', catOptions([]), null, true).hat,'無');
});
