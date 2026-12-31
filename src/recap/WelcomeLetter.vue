<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue';
import LetterEnvelope from './LetterEnvelope.vue';
import { pages } from './new-year-letter.js';
import { youtubePlayer } from './youtube-player.js';
import night from './letter/night.webp';
import guild from './letter/guild.webp';
import party from './letter/party.webp';
import moon from './letter/moon.webp';
import sleigh from './letter/sleigh.svg';
import grain from './letter/grain.webp';

// preview：用 ?letter 提早試看，每次都會跳出信封，也不留下「看過」的紀錄。
const props = defineProps({ preview: Boolean });
const stamps = { guild, party, moon };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dialog = ref(), openButton = ref(), host = ref();
const at = ref('env'), opened = ref(false), kept = ref(false);
const now = ref(0), way = ref('next'), more = ref(false), down = ref(false);
let paper, waiting, opening;

const SEEN = 'guild-letter-2027';
function seen() {
  try { return localStorage.getItem(SEEN) === 'yes'; } catch { return false; }
}
function deliver() {
  clearInterval(waiting);
  if (dialog.value.open) return;
  kept.value = false;
  opened.value = false;
  at.value = 'env';
  dialog.value.showModal();
  openButton.value.focus();
}
// 等倒數、回顧或登入等視窗都關了，再讓信封出現。
const busy = () => document.hidden || document.querySelector('dialog[open], .v-overlay--active .v-overlay__scrim');
function wait() {
  let calmSince = 0;
  waiting = setInterval(() => {
    if (busy()) calmSince = 0;
    else if (!calmSince) calmSince = Date.now();
    else if (Date.now() - calmSince >= 1300) deliver();
  }, 200);
}

// 背景音樂：點開信封才載入，關上信就停。
const videoId = 'sRZT-BU2Xe0';
const music = ref(true), muted = ref(false), volume = ref(readVolume());
// iPhone 與 iPad 不開放網頁調音量，只提供靜音，音量用機身按鍵。
const fixedVolume = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let video;
function readVolume() {
  try {
    const saved = Number.parseInt(localStorage.getItem('guild-recap-volume'), 10);
    return saved > 0 && saved <= 100 ? saved : 30;
  } catch { return 30; }
}
function stopMusic() {
  video?.destroy();
  video = null;
}
function loadMusic() {
  stopMusic();
  music.value = true;
  muted.value = false;
  video = youtubePlayer(host.value, videoId, {
    volume: volume.value,
    onError() { stopMusic(); music.value = false; nextTick(measure); },
  });
}
function mute(value) {
  muted.value = value;
  video?.setMuted(value);
}
function changeVolume(event) {
  const value = Number(event.target.value);
  mute(!value);
  if (!value) return;
  volume.value = value;
  video?.setVolume(value);
  try { localStorage.setItem('guild-recap-volume', String(value)); } catch { /* 無法儲存時只影響這次觀看 */ }
}

function openLetter() {
  if (opened.value) return;
  opened.value = true;
  now.value = 0;
  way.value = 'next';
  loadMusic();
  opening = setTimeout(() => {
    at.value = 'book';
    video?.play();
    paper.scrollTop = 0;
    measure();
    paper.focus({ preventScroll: true });
  }, calm ? 200 : 2150);
}
function closed() {
  clearTimeout(opening);
  stopMusic();
  at.value = 'env';
  kept.value = true;
  if (props.preview) return;
  try { localStorage.setItem(SEEN, 'yes'); } catch { /* 無法儲存時，下次會再跳一次 */ }
}

const rest = () => paper.scrollHeight - paper.clientHeight - paper.scrollTop;
function measure() {
  if (!paper) return;
  more.value = rest() > 24;
  down.value = paper.scrollTop > 8;
}
// 還沒看完就先往下捲，看到底才翻頁。
function turn(step) {
  if (at.value !== 'book') return;
  if (step > 0 && rest() > 24) {
    paper.scrollBy({ top: paper.clientHeight * 0.8, behavior: calm ? 'auto' : 'smooth' });
    return;
  }
  if (!pages[now.value + step]) return;
  way.value = step > 0 ? 'next' : 'prev';
  now.value += step;
  nextTick(measure);
}
const steps = { ArrowLeft: -1, PageUp: -1, ArrowRight: 1, PageDown: 1 };
function keys(event) {
  // 音量滑桿自己要用方向鍵。
  if (!steps[event.key] || event.target.matches('input')) return;
  event.preventDefault();
  turn(steps[event.key]);
}
let startX, startY;
function touch(event) {
  startX = event.touches[0].clientX;
  startY = event.touches[0].clientY;
}
function swipe(event) {
  const x = event.changedTouches[0].clientX - startX, y = event.changedTouches[0].clientY - startY;
  if (Math.abs(x) > 56 && Math.abs(x) > Math.abs(y) * 1.5) turn(x < 0 ? 1 : -1);
}

onMounted(() => {
  if (props.preview || !seen()) wait();
  else kept.value = true;
  addEventListener('resize', measure);
  document.fonts?.ready.then(measure);
});
onUnmounted(() => {
  clearInterval(waiting);
  clearTimeout(opening);
  stopMusic();
  removeEventListener('resize', measure);
});
</script>
<template>
  <div class="new-letter" :class="{ quiet: !music }">
    <svg width="0" height="0" class="defs" aria-hidden="true"><defs>
    <clipPath id="e-fi"><path d="M14 5H286C250 44 204 85 167 106Q150 115 133 106C96 85 50 44 14 5Z"/></clipPath>
    <pattern id="e-grain" width="60" height="60" patternUnits="userSpaceOnUse"><image :href="grain" width="60" height="60"/></pattern>
    <linearGradient id="e-side" x1="0" x2="1"><stop stop-color="#efe6d3"/><stop offset=".5" stop-color="#cfc0a3"/><stop offset="1" stop-color="#e6dac3"/></linearGradient>
    <linearGradient id="e-low" x1="0" y1="0" x2=".25" y2="1"><stop stop-color="#fffaf0"/><stop offset="1" stop-color="#e9dec8"/></linearGradient>
    <linearGradient id="e-flap" x1="0" y1="0" x2=".2" y2="1"><stop stop-color="#f3ead9"/><stop offset=".65" stop-color="#fbf5e9"/><stop offset="1" stop-color="#fffdf7"/></linearGradient>
    <linearGradient id="e-gold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a87a2c"/><stop offset=".3" stop-color="#f6e0a0"/><stop offset=".5" stop-color="#c4933c"/><stop offset=".72" stop-color="#fbeab4"/><stop offset="1" stop-color="#a87a2c"/></linearGradient>
    <linearGradient id="e-night" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#14224a"/><stop offset="1" stop-color="#34508c"/></linearGradient>
    <radialGradient id="e-pet" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="21"><stop stop-color="#e3ecd2"/><stop offset=".4" stop-color="#fffdf8"/><stop offset="1" stop-color="#fff"/></radialGradient>
    <linearGradient id="e-leaf" x1="0" x2="1"><stop offset=".5" stop-color="#8aa45f"/><stop offset=".5" stop-color="#6c884b"/></linearGradient>
    <linearGradient id="e-rib" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7d1820"/><stop offset=".2" stop-color="#b5303a"/><stop offset=".45" stop-color="#d2525a"/><stop offset=".7" stop-color="#a5242e"/><stop offset="1" stop-color="#6d121a"/></linearGradient>
    <radialGradient id="e-wax" cx=".36" cy=".28" r=".8"><stop stop-color="#f7dc94"/><stop offset=".55" stop-color="#d0a044"/><stop offset="1" stop-color="#8f6420"/></radialGradient>
    <radialGradient id="e-dish" cx=".6" cy=".7" r=".75"><stop stop-color="#e3bb62"/><stop offset="1" stop-color="#a87a2e"/></radialGradient>
    <filter id="e-soft" x="-10%" y="-20%" width="120%" height="150%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="e-emb" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.300" result="b"/><feSpecularLighting in="b" surfaceScale="3.500" specularConstant=".5" specularExponent="24" lighting-color="#fff6d8" result="s"><feDistantLight azimuth="235" elevation="42"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="s"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="s"/></feMerge></filter>
    </defs></svg>
    <button v-if="kept" class="mini" type="button" aria-label="打開信封" @click="deliver"><LetterEnvelope /></button>
    <dialog
      ref="dialog"
      :data-at="at"
      aria-label="一封信"
      @close="closed"
      @keydown="keys"
    >
      <img class="bg" :src="night" alt="" />
      <button class="x" type="button" aria-label="關閉" @click="dialog.close()">✕</button>
      <div class="env">
        <button ref="openButton" class="open" :class="{ opened }" type="button" aria-label="一個信封，點一下打開" @click="openLetter">
          <LetterEnvelope /><b>點一下，打開它</b>
        </button>
      </div>
      <div class="book">
        <div class="desk" @touchstart.passive="touch" @touchend="swipe">
          <Transition :name="way" :css="!calm">
            <div :key="now" class="leaf" :class="{ more, down }">
              <div :ref="(el) => { if (el) paper = el; }" class="paper" tabindex="0" @scroll.passive="measure">
                <div v-for="(column, c) in pages[now]" :key="c" class="col">
                  <section v-for="(part, i) in column.parts" :key="i">
                    <h2 v-if="part.title" :class="{ big: !now && !c }">{{ part.title }}</h2>
                    <p v-for="line in part.body" :key="line">{{ line }}</p>
                    <p v-if="part.key" class="key" :class="{ love: part.key.startsWith('我愛') }">{{ part.key }}</p>
                  </section>
                  <div v-if="column.stamp" class="stamp" :class="column.stamp" aria-hidden="true">
                    <div class="perf"><div class="pic">
                      <img :src="stamps[column.stamp]" alt="" />
                      <div v-if="column.stamp === 'moon'" class="fly"><img :src="sleigh" alt="" /></div>
                    </div></div>
                  </div>
                  <p v-if="column.sign" class="by">{{ column.sign }}<small>{{ column.date }}</small></p>
                </div>
              </div>
              <div class="fade"></div>
            </div>
          </Transition>
        </div>
        <div class="foot">
          <button class="prev-page" type="button" :style="{ visibility: now ? null : 'hidden' }" @click="turn(-1)">上一頁</button>
          <button class="next-page" type="button" :style="{ visibility: more || now < pages.length - 1 ? null : 'hidden' }" @click="turn(1)">
            {{ more ? '往下看' : '翻到下一頁' }}
            <svg viewBox="0 0 34 16" aria-hidden="true"><path d="M3 3L17 14L31 3" fill="none" stroke="#ffe9b8" stroke-width="2.5" /><path d="M17 1l3 4-3 4-3-4z" fill="#ffe9b8" /></svg>
          </button>
          <small>{{ now + 1 }} / {{ pages.length }}</small>
        </div>
        <aside v-show="music" class="bgm" aria-label="背景音樂">
          <div ref="host" class="tube"></div>
          <div class="track">
            <small>音樂來源・YouTube</small>
            <b>ヒトミナカ</b>
            <p>《弦音 －聯繫的一箭－》片尾曲<br />京アニチャンネル</p>
            <div class="volume">
              <button type="button" :aria-label="muted ? '開啟聲音' : '靜音'" @click="mute(!muted)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor" /><path :d="muted ? 'M16 9.500l5 5m0-5l-5 5' : 'M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11'" /></svg>
                <span v-if="fixedVolume">{{ muted ? '開啟聲音' : '靜音' }}</span>
              </button>
              <input v-if="!fixedVolume" type="range" min="0" max="100" aria-label="音量" :value="muted ? 0 : volume" :style="{ '--level': `${muted ? 0 : volume}%` }" @input="changeVolume" />
            </div>
          </div>
        </aside>
      </div>
    </dialog>
  </div>
</template>
<style>
@font-face{font-family:'Letter Kai';src:url('./letter/iansui-subset.woff2') format('woff2');font-display:swap}
@keyframes letter-bob{to{transform:rotate(-3deg) translateY(-8px)}}
@keyframes letter-pop{from{opacity:0;transform:translateY(60px) scale(.4) rotate(-9deg)}}
@keyframes letter-glow{to{opacity:.45;transform:scale(1.12)}}
@keyframes letter-nudge{to{transform:translateY(6px)}}
@keyframes letter-turn{from{opacity:0;transform:translateY(34px)}}
@keyframes letter-back{from{opacity:0;transform:translateY(-30px)}}
@keyframes letter-gone{to{opacity:0;transform:translateY(-36px)}}
.new-letter {
  display:contents;
  .mini,button{font:inherit;color:inherit;cursor:pointer;background:none;border:0;padding:0}
  button:focus-visible{outline:3px solid #e2b552;outline-offset:3px}
  .defs{position:absolute}
  .mini{position:absolute;z-index:2;left:5%;bottom:9%;width:92px;transform:rotate(-7deg);filter:drop-shadow(0 6px 12px #000a);animation:letter-bob 4s ease-in-out infinite alternate}

  /* 信 */
  &{--music:208px}&.quiet{--music:0px}
  dialog{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;color:#fff8e6;background:#0b1424}
  .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:100% 50%;filter:brightness(.55) blur(3px);transform:scale(1.04)}
  .x{position:absolute;z-index:9;right:14px;top:14px;width:46px;height:46px;border-radius:50%;background:#0c1526d9;border:1px solid #ffffff59;font-size:18px}
  /* 信紙一開始就排好但看不見，音樂播放器才能先載入。 */
  .env,.book{position:absolute;inset:0;visibility:hidden}
  .env{display:grid}.book{display:flex}[data-at=env] .env,[data-at=book] .book{visibility:visible}
  /* 信封 */
  .env{place-items:center;perspective:1200px}
  .open{--w:min(84vw,540px,78vh);position:relative;width:var(--w);animation:letter-pop .9s cubic-bezier(.2,1.5,.4,1) both}

  .open::before{content:'';position:absolute;inset:-40%;border-radius:50%;background:radial-gradient(#cfe4ff52,transparent 66%);animation:letter-glow 3s ease-in-out infinite alternate}
  .cover{position:relative;display:block;width:100%;aspect-ratio:3/2;perspective:1000px;filter:drop-shadow(0 22px 26px #0009);transition:transform 1s .5s ease-in-out}
  .cover>*{position:absolute}.cover svg{overflow:visible}.back,.shade{inset:0;width:100%;height:100%}.back{z-index:0}
  .sheet{left:5%;right:5%;top:6%;height:88%;z-index:1;border-radius:2px;background:linear-gradient(165deg,#fffefa,#e6edf1);box-shadow:0 0 10px #0b142466;transition:transform 1s .85s cubic-bezier(.3,.7,.3,1)}
  .sheet::before{content:'';position:absolute;inset:3.5%;border:1px solid #c9a75c}.sheet i{display:none;position:absolute;right:7%;top:-2%;width:7%;height:36%;background:linear-gradient(90deg,#f6db8f,#e2b552 50%,#f3d480);clip-path:polygon(0 0,100% 0,100% 100%,50% 84%,0 100%)}
  .pocket{inset:0;width:100%;height:100%;z-index:2}.shade{z-index:2;clip-path:inset(0);transition:opacity .4s .25s}
  .flap{left:0;top:0;width:100%;aspect-ratio:300/130;z-index:3;transform-origin:top;transform-style:preserve-3d;transition:transform .8s .25s ease-in-out,z-index 0s .65s}
  .flap svg{position:absolute;inset:0;width:100%;height:100%;backface-visibility:hidden;-webkit-backface-visibility:hidden}.flap .in{transform:rotateX(180deg) scaleY(-1)}
  .ribbon{left:0;top:51%;width:100%;height:12%;z-index:4;filter:drop-shadow(0 3px 3px #3d290f80);transition:transform .8s ease-in,opacity .5s .25s}
  .seal{left:50%;top:57%;width:21%;transform:translate(-50%,-50%);z-index:5;filter:drop-shadow(0 4px 4px #0a162a99);transition:transform .3s,opacity .3s}
  .open:hover .seal{transform:translate(-50%,-50%) scale(1.06)}
  .open:focus-visible{outline:0}.open:focus-visible .seal{filter:drop-shadow(0 0 7px #ffdf94) drop-shadow(0 4px 4px #0a162a99)}
  .open .cover{transform:rotate(-2.5deg)}
  .open b{position:absolute;left:0;right:0;top:calc(100% + 16px);text-align:center;font:700 18px/1.5 'Noto Serif TC','Songti TC','PMingLiU',serif;letter-spacing:.1em;color:#ffeec4;text-shadow:0 1px 8px #000;animation:letter-nudge 1.6s 1.4s ease-in-out infinite alternate}
  .opened .seal{transform:translate(-50%,-50%) scale(1.6)!important;opacity:0}.opened .flap{transform:rotateX(180deg);z-index:0}.opened .ribbon{transform:translateX(-60%);opacity:0}.opened .shade{opacity:0}.open.opened .cover{transform:translateY(15%) rotate(0)}.opened .sheet{transform:translateY(-64%)}
  .open.opened{animation:none}.opened b{opacity:0;animation:none!important}
  /* 信箋 */
  .book{flex-direction:column;align-items:center;padding:16px 12px 10px;gap:8px}
  .desk{flex:1;min-height:0;width:min(100%,640px);position:relative;display:flex;align-items:center;justify-content:center}
  .leaf{position:relative;width:calc(100% - 12px);max-height:100%;color:#2b3550;font:400 19px/1.95 'Letter Kai','Noto Serif TC','Noto Serif CJK TC','PMingLiU',serif;filter:drop-shadow(0 24px 34px #0009)}
  .paper{position:relative;max-height:calc(100dvh - 118px);overflow:hidden auto;scrollbar-width:thin;scrollbar-color:#c9b57f transparent;padding:46px 40px 40px;border-radius:3px;background:url('./letter/grain.webp') 0 0/60px,linear-gradient(165deg,#fffefa,#f7f5ee 45%,#e6edf1)}
  .leaf::after{content:'';position:absolute;inset:12px;pointer-events:none;border:1px solid #c9a75c;outline:1px solid #c9a75c66;outline-offset:-5px;border-radius:2px}
  .paper section{margin:0 0 30px}.paper section:last-of-type{margin-bottom:0}
  .paper p{margin:0 0 .5em;text-wrap:pretty}
  .paper h2{margin:0 0 6px;font:inherit;font-size:1.16em;line-height:1.6;color:#2f5f8f}
  .paper h2.big{font-size:2em;line-height:1.3;margin:0 0 18px;letter-spacing:.04em;color:#26406f}
  .paper .key{margin:.5em 0 0;font-size:1.2em;line-height:1.6;color:#b3322a;text-wrap:balance}
  .paper .love{font-size:1.75em}
  .by{text-align:right;font-size:1.3em;color:#26406f;margin:26px 0 0!important}
  .by small{display:block;font-size:.72em;line-height:1.5;letter-spacing:.04em;color:#5b6c8c}
  .stamp{position:relative;width:290px;margin:26px auto 0;transform:rotate(-2.5deg);filter:drop-shadow(0 5px 7px #14264059)}.stamp.moon{transform:rotate(2deg)}.stamp.party{transform:rotate(1.8deg);margin-top:10px;width:260px}.party .perf{height:150px}
  .perf{height:190px;padding:10px;background:#fffefb;--d:10px;-webkit-mask:radial-gradient(circle at 50% 50%,#0000 2.6px,#000 3px) calc(var(--d)/-2) calc(var(--d)/-2)/var(--d) var(--d),linear-gradient(#000 0 0) center/calc(100% - 9px) calc(100% - 9px) no-repeat;mask:radial-gradient(circle at 50% 50%,#0000 2.6px,#000 3px) calc(var(--d)/-2) calc(var(--d)/-2)/var(--d) var(--d),linear-gradient(#000 0 0) center/calc(100% - 9px) calc(100% - 9px) no-repeat}
  .pic{position:relative;overflow:hidden;height:100%}.pic img{display:block;width:100%;height:100%;object-fit:cover}
  .fly{position:absolute;left:24%;top:20%;width:50%;transform:rotate(-6deg)}.fly img{height:auto;filter:brightness(0) opacity(.86)}
  .leaf::after{z-index:3}.leaf .fade{position:absolute;z-index:2;inset:0;pointer-events:none}.fade::before,.fade::after{content:'';position:absolute;left:1px;right:1px;height:74px;opacity:0;transition:opacity .3s}
  .fade::after{bottom:0;border-radius:0 0 3px 3px;background:linear-gradient(#f0f1ee00,#f0f1ee 72%)}.fade::before{top:0;height:50px;border-radius:3px 3px 0 0;background:linear-gradient(#fdfcf7 50%,#fdfcf700)}.leaf.more .fade::after,.leaf.down .fade::before{opacity:1}
  .next-enter-active{animation:letter-turn .7s cubic-bezier(.2,.75,.3,1) both}
  .prev-enter-active{animation:letter-back .6s cubic-bezier(.2,.75,.3,1) both}
  .next-leave-active,.prev-leave-active{position:absolute!important;animation:letter-gone .45s ease-in both!important;pointer-events:none}
  .foot{flex:none;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;width:min(100%,640px);height:60px}
  .foot small{justify-self:end;font-size:15px;color:#d9e4ee;padding-right:8px}
  .prev-page{justify-self:start;min-height:44px;padding:0 12px;color:#d9e4ee;font-size:15px}
  .next-page{min-height:58px;padding:0 22px;font:400 21px/1.3 'Letter Kai','Noto Serif TC','Songti TC','PMingLiU',serif;letter-spacing:.1em;text-shadow:0 1px 8px #000}
  .next-page svg{display:block;width:34px;margin:2px auto 0;animation:letter-nudge 1.2s ease-in-out infinite alternate}
  /* 背景音樂：YouTube 播放器至少 200 x 200，要看得見、不可遮蔽。 */
  .bgm{flex:none;display:flex;gap:16px;align-items:center;width:min(100%,640px)}
  .tube{flex:none;width:200px;height:200px;border-radius:6px;overflow:hidden;background:#0c1526;box-shadow:0 0 0 1px #c9a75c,0 0 0 6px #0c152680,0 0 0 7px #c9a75c55}.tube iframe{display:block;width:100%;height:100%;border:0}
  .bgm p{margin:0;font-size:14px;line-height:1.6;color:#d9e4ee}.bgm b{display:block;font:400 21px/1.4 'Letter Kai','Noto Serif TC','Songti TC','PMingLiU',serif;color:#ffe9b8}
  .track{min-width:0;flex:1}.track small{font-size:12px;letter-spacing:.06em;color:#c9d6e6}
  .volume{display:flex;align-items:center;gap:8px;margin-top:8px;max-width:260px}
  .volume button{flex:none;display:flex;align-items:center;justify-content:center;gap:8px;min-width:44px;height:44px;padding:0 10px;border-radius:22px;color:#fff3d6;font-size:14px;background:#ffffff1f;border:1px solid #ffffff38}
  .volume svg{width:22px;height:22px}
  .volume input{flex:1;min-width:0;height:44px;margin:0;cursor:pointer;appearance:none;-webkit-appearance:none;background:none}
  .volume input::-webkit-slider-runnable-track{height:8px;border-radius:4px;background:linear-gradient(90deg,#f6d898 var(--level),#ffffff3d var(--level))}
  .volume input::-moz-range-track{height:8px;border-radius:4px;background:linear-gradient(90deg,#f6d898 var(--level),#ffffff3d var(--level))}
  .volume input::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-8px;border-radius:50%;background:#fff8e6;box-shadow:0 1px 6px #0009}
  .volume input::-moz-range-thumb{width:24px;height:24px;border:0;border-radius:50%;background:#fff8e6;box-shadow:0 1px 6px #0009}
  .volume input:focus-visible{outline:2px solid #f6d898;outline-offset:2px;border-radius:12px}
  @media(min-width:1000px) and (min-height:520px){.book{display:grid;grid-template:1fr auto/minmax(0,1000px) 200px;justify-content:center;column-gap:44px;padding:22px 24px 10px}.desk{grid-area:1/1}.foot{grid-area:2/1}.desk,.foot{width:100%}
  .paper{display:grid;grid-template-columns:1fr 1fr;padding:52px 0 46px;min-height:min(560px,calc(100dvh - 118px));align-items:start;background:url('./letter/grain.webp') 0 0/60px,linear-gradient(90deg,#0000 46%,#5d728a1f 49.6%,#40587433 50%,#fff9 50.3%,#fff0 54%),linear-gradient(165deg,#fffefa,#f7f5ee 45%,#e6edf1)}
  .col{padding:0 50px}.leaf{font-size:18px;line-height:1.85}.paper section{margin-bottom:24px}.bgm{grid-area:1/2/3/3;flex-direction:column;align-items:flex-start;align-self:end;width:200px;padding-bottom:30px}}
  @media(max-width:999px),(max-height:519px){.paper{max-height:calc(100dvh - 88px - var(--music))}}
  @media(max-width:600px){.book{padding-top:70px}.paper{max-height:calc(100dvh - 148px - var(--music))}.stamp{width:220px;margin:24px auto 30px}.perf{height:150px}.party.stamp{width:220px}.party .perf{height:130px}.leaf{font-size:18px;line-height:1.85}.paper{padding:38px 30px 34px}.leaf::after{inset:9px}.mini{width:74px;bottom:auto;top:44px}}
  /* 手機橫放：播放器移到信紙右邊。 */
  @media(max-height:519px){.book{display:grid;grid-template:minmax(0,1fr) 46px/minmax(0,1fr) 200px;column-gap:22px;padding:8px 66px 4px 14px}.desk,.foot{width:100%}.foot{height:46px}.next-page{min-height:44px;font-size:17px}.next-page svg{display:none}.paper{max-height:calc(100dvh - 62px)}.bgm{grid-area:1/2/3/3;flex-direction:column;align-items:flex-start;justify-content:center;width:200px;gap:10px}.track b{font-size:17px}.track p,.track small{display:none}.volume{margin:0;width:200px}}
  @media(max-width:620px) and (max-height:519px){.book{grid-template-columns:minmax(0,1fr)}.bgm{display:none}}
  @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
}
</style>
