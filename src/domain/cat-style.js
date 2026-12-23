export const wardrobe = {
  fur: ['原色','橘貓','白貓','黑貓','三花','賓士','銀漸層'],
  hat: ['無','小鈴鐺','蝴蝶結','金色皇冠','星月冠','傳說龍角'],
  frame: ['原框','金玉','冰晶','櫻花'],
};
export const requirements = {
  小鈴鐺: 5, 蝴蝶結: 10, 金色皇冠: 20, 傳說龍角: 25,
  星月冠: '解鎖隱藏稱號',
};
export function catOptions(unlocked) {
  const n = unlocked.filter(t => t.category !== '影片徽章').length;
  const allowed = item => {
    if (item === '星月冠') return unlocked.some(t => t.category === '隱藏');
    return n >= (requirements[item] || 0);
  };
  return Object.fromEntries(Object.entries(wardrobe).map(([k, list]) => [k, list.filter(allowed)]));
}
export function catStyle(uid, options, saved, random = false) {
  let seed = 2166136261;
  for (const ch of uid) seed = Math.imul(seed ^ ch.codePointAt(0), 16777619);
  return Object.fromEntries(Object.entries(options).map(([key, list]) => {
    seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 0;
    if (random) return [key, list[Math.floor(Math.random() * list.length)]];
    return [key, list.includes(saved?.[key]) ? saved[key] : list[seed % list.length]];
  }));
}
