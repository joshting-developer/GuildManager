// Only non-video titles count toward the frame collection.
export const frames = [
  { name:'原框', count:0 },
  { name:'秋日楓葉', count:3 },
  { name:'櫻花', count:5 },
  { name:'雲端月兔', count:7 },
  { name:'錦鯉逐浪', count:10 },
  { name:'星月流光', hidden:true },
  { name:'玄龍夜焰', count:15 },
];

export function frameOptions(unlocked) {
  const titles = unlocked.filter(t => t.category !== '影片徽章');
  return frames.map(frame => ({
    ...frame,
    available: frame.hidden ? titles.some(t => t.category === '隱藏') : titles.length >= frame.count,
    hint: frame.hidden ? '隱藏稱號 1 個' : frame.count ? frame.count + ' 個稱號' : '初始',
  }));
}
