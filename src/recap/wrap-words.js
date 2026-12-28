// 中文預設可在任何兩個字之間換行，容易切斷詞語。
// 這裡在詞與詞之間插入零寬空格，搭配 CSS 的 word-break: keep-all，只在詞界換行。
const KEEP = ['里長伯', '俱樂部', '夥伴', '真好', '劍映梨花', '小豬賽跑', '聖誕轉盤', '非洲酋長', '一次次', '一場場', '第幾名', '第一天', '往後', '怎麼可能', '這一欄', '那一欄看', '回答時', '三、四的', '35 人', '54 人', '35 個人', '54 個人', '19 個人', '站在一起', '領地戰', '升降賽', '兩週一次', '那天', '重組', '幾秒內', '做決定', '一點鼓勵', '一起聊', '撐著', '扛下', '得罪到', '不小心', '原諒我', '繼續玩囉', '要不要試試看', '指揮了啦', '還擠進了', '想好好',  '胡搞瞎搞', '接下來', '好多事', '走起來', '一個人', '這幾頁', '做錯', '別再', '幾個月', '沐煙', '前幫會', '統籌起來', '好多忙', '真的沒想過', '這個故事裡', '說定了', '每一個', '創幫', '那時候', '每個禮拜', '這次', '那天晚上', '越轉越慢', '越辦越多', '一直在變', '第一天', '導師們', '管理們', '試試看', '來玩了', '一堆', '復盤', '看回放', '幫眾', '幫戰', '幫裡', '一個一個', '走下去', '這幾個月', '過得好好的', '去了', '打過', '亮起來', '有人可以問', '什麼', '下一個', '波波', '接棒', '位置', '善待', '所有幫眾', '重新排隊伍', '甲乙丙丁戊己庚', '再陪我', '數一次', '出現在', '重新排', '隊伍', '每一場遊戲',
  '這張圖', '這副牌', '那幾秒', '那天', '那隻', '那位', '這張', '這回', '這次', '大家', '自己', '我們', '回來了', '站穩了', '有沒有', '一頁', '一份', '確認一下', '皮卡丘', '立約人',
  '一群', '門射過', '龍門', '猜絕技', '每一場', '每一招', '在那之前', '越來越慢', '越來越多', '對戰表', '玩不動', '爬上來', '傳出去', '一起玩', '跨年', '甲組', '庚組'];
const segmenter = globalThis.Intl?.Segmenter && new Intl.Segmenter('zh-Hant', { granularity: 'word' });
const BREAK = '\u200b';

export function wrapWords(text) {
  if (!segmenter) return text;
  const cuts = new Set([...segmenter.segment(text)].map((part) => part.index));
  for (const word of KEEP) {
    for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
      for (let i = 1; i < word.length; i++) cuts.delete(at + i);
    }
  }
  // 單字助詞跟著前一個詞，標點不放在行首，開引號和「從、往、在」不留在行尾。
  return [...text].map((char, i) => {
    const stay = !i || !cuts.has(i) || /[的了嗎過得地著，。？！：」、\s]/.test(char) || /[「\s從往在讓把]/.test(text[i - 1]);
    return (stay ? '' : BREAK) + char;
  }).join('');
}

// 把一段話拆成小句（以，。？！結尾，引號內不拆），畫面上放不下時整句換到下一行。
export function clauses(paragraph) {
  const parts = [''];
  let quoted = 0;
  for (const char of paragraph) {
    if (char === '「') quoted += 1;
    if (char === '」') quoted -= 1;
    parts[parts.length - 1] += char;
    if (!quoted && /[，。？！]/.test(char)) parts.push('');
  }
  return parts.filter(Boolean).map(wrapWords);
}
