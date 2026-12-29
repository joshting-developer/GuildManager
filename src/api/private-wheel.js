import {
  emptyLotteryBoard, updateLotteryBoard, drawLotteryPrize, resetLotteryBoard,
} from '../domain/lottery.js';

// One sandbox per mounted member page. No requests or shared account storage.
export function createPrivateWheel() {
  let id = 0;
  const options = {
    uuid: () => 'private-' + (++id),
    now: () => new Date().toISOString(),
    random: Math.random,
  };
  let lottery = updateLotteryBoard(emptyLotteryBoard(), {
    revision: 0,
    players: ['梨花', '小貓', '月亮', '星星', '小魚', '嫩芽'],
    prizes: ['幸運獎', '驚喜獎', '特別獎'],
  }, options);
  return {
    getLottery() { return { lottery }; },
    saveLottery(input) {
      lottery = updateLotteryBoard(lottery, input, options);
      return { lottery };
    },
    drawPrize(prizeId) {
      const { board, draw } = drawLotteryPrize(lottery, prizeId, options);
      lottery = board;
      return { lottery, draw };
    },
    resetLottery(revision) {
      lottery = resetLotteryBoard(lottery, revision, options);
      return { lottery };
    },
  };
}
