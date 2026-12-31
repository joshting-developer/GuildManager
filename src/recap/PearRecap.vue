<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { chapters } from './story.js';
import PixelSmile from './PixelSmile.vue';
import WelcomeLetter from './WelcomeLetter.vue';
import { clauses } from './wrap-words.js';
import { pearFireworks } from './pear-fireworks.js';
import { youtubePlayer } from './youtube-player.js';
import photo from './moon-night.webp';
import lantern from './sky-lantern.webp';
const stage = ref(),
  sky = ref(),
  effects = ref(),
  album = ref(),
  index = ref(0),
  playing = ref(false),
  progress = ref(0);
let revealAt = 0;
const lastIndex = chapters.length - 1;
const current = computed(() => chapters[index.value]);
// 每頁停留時間（毫秒）：至少 12 秒，字多的頁面再久一點。
const pageTime = computed(() => Math.max(12000, 5000 + (current.value.body.length + (current.value.names?.join('').length || 0)) * 130));
const target = Date.parse('2027-01-01T00:00:00+08:00');
// 網址加上 ?letter 可以提早看到倒數完的畫面與信封，只影響開啟的人。
const early = new URLSearchParams(location.search).has('letter');
const seconds = () => early ? 0 : Math.max(0, Math.ceil((target - Date.now()) / 1000));
const left = ref(seconds()),
  preview = ref(0);
// 真正跨年之後就不再顯示倒數與預演。
const arrived = computed(() => !left.value && !preview.value);
const count = computed(() => [
  Math.floor(left.value / 86400),
  Math.floor(left.value / 3600) % 24,
  Math.floor(left.value / 60) % 60,
  left.value % 60,
]);
let timer, ambientTimer, storyTimer, swipeX, bannerShow, stageShow, lastTime = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const celebrating = ref(false);
// 預設放在標題兩側，不擋住倒數。
function launch(x=.14, y=.42) {
  bannerShow.launch(x,y,1.12);
  if (calm) return;
  bannerShow.launch(1-x+.04,.4,1.08,380);
  bannerShow.launch(.3,.3,.7,820,'peony');
  bannerShow.launch(.68,.34,.7,1080,'peony');
  bannerShow.launch(1-x,.26,1,1600,'willow');
  bannerShow.launch(x > .5 ? .8 : .24,.4,1.2,2050);
}
// 平常每隔幾秒在兩側放一發；看不到橫幅或有視窗開著時不放。
let turn = 0;
function ambient() {
  const box = effects.value.getBoundingClientRect();
  if (document.hidden || box.bottom < 0 || box.top > innerHeight || document.querySelector('dialog[open]')) return;
  turn += 1;
  const x = turn % 2 ? .08 + Math.random() * .2 : (Math.random() < .5 ? .67 : .88) + Math.random() * .05;
  bannerShow.launch(x, .28 + Math.random() * .16, .7 + Math.random() * .25, 0, turn % 3 ? 'pear' : turn % 2 ? 'willow' : 'peony');
}
function endStage() {
  stageShow.stop();
  stage.value.close();
  preview.value = 0;
  left.value = seconds();
  celebrating.value = seconds() <= 10;
  revealAt = 0;
}
function tick() {
  const now = Date.now();
  const actual = seconds();
  if (actual && actual <= 10) preview.value = 0;
  const next = preview.value ? Math.max(0,Math.ceil((preview.value-now)/1000)) : actual;
  if (next <= 10 && next > 0 && !stage.value.open && !album.value.open &&
      !intro.value.open && !document.hidden && (preview.value || !celebrating.value)) {
    stage.value.showModal();
    celebrating.value = true;
  }
  if (next !== left.value && stage.value.open && next > 0 && !calm) {
    stageShow.launch(next%2 ? .2 : .8, .2+Math.random()*.32, next<=3 ? 1.1 : .64);
    if (next<=3) stageShow.launch(next%2 ? .79 : .21,.5,.82,220,'peony');
  }
  if (left.value > 0 && next === 0) {
    if (stage.value.open) {
      const flowers = [[.5,.27,1.25],[.22,.32,1],[.78,.34,1],[.1,.62,.8],[.9,.61,.8],
        [.31,.69,.77],[.67,.66,.88],[.18,.26,1],[.81,.26,1],[.5,.25,1.1],[.23,.57,.86],[.76,.56,.91]];
      flowers.slice(0,calm?3:12).forEach(([x,y,r],i)=>stageShow.launch(x,y,r,calm?0:i*320,calm||i%4!==3?'pear':i%8===3?'willow':'peony'));
    }
    revealAt=now+(calm?1800:5600);
  }
  left.value = next;
  if (revealAt && now >= revealAt && !document.hidden && !album.value.open && !intro.value.open) {
    endStage();
  }
}
function simulate() {
  revealAt=0;
  celebrating.value=false;
  preview.value=Date.now()+10000;
  tick();
}
function move(delta) {
  const next = index.value + delta;
  if (next < 0 || next >= chapters.length) return;
  index.value = next;
  progress.value = 0;
  if (next === chapters.length - 1) playing.value = false;
}
// 緩緩上升的天燈：[水平位置 %, 寬度, 上升秒數, 起始位移秒數]
const lanterns = [[6,58,34,6],[17,38,42,25],[29,30,48,40],[66,32,46,12],[74,46,38,30],[86,64,33,17],[94,36,44,3]];
const intro = ref();
const soundError = ref('');
const muted = ref(false);
const volume = ref(readVolume());
// iPhone 與 iPad 不開放網頁調音量，只提供靜音，音量用機身按鍵。
const fixedVolume = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function readVolume() {
  try {
    const saved = Number.parseInt(localStorage.getItem('guild-recap-volume'), 10);
    return saved > 0 && saved <= 100 ? saved : 30;
  } catch { return 30; }
}
// See You Again 鋼琴版。YouTube 播放器必須看得見，所以放在回顧卡片外側。
const videoId = '2TGyHJWwfwU';
const videoHost = ref();
const videoOn = ref(false);
let video;
function stopMusic() {
  video?.destroy();
  video = null;
  videoOn.value = false;
}
function startMusic() {
  videoOn.value = true;
  video = youtubePlayer(videoHost.value, videoId, {
    volume: volume.value,
    onError() {
      stopMusic();
      soundError.value = '音樂無法播放，已改為靜音觀看。';
    },
  });
  video.play();
}
watch(muted, (value) => video?.setMuted(value));
// 拉到底等於靜音，再往上拉就恢復。
function changeVolume(event) {
  const value = Number(event.target.value);
  muted.value = !value;
  if (!value) return;
  volume.value = value;
  video?.setVolume(value);
  try { localStorage.setItem('guild-recap-volume', String(value)); } catch { /* 無法儲存時只影響這次觀看 */ }
}
function closeAlbum() {
  playing.value = false;
  stopMusic();
}
function open() {
  if (intro.value.open) intro.value.close();
  stopMusic();
  soundError.value = '';
  muted.value = false;
  index.value = 0;
  progress.value = 0;
  album.value.showModal();
  startMusic();
  playing.value = !calm;
}
function toggle() {
  if (index.value === chapters.length - 1) {
    index.value = 0;
    progress.value = 0;
  }
  playing.value = !playing.value;
  // 音樂只跟著暫停鍵走；播到最後一頁仍會重複，直到關閉回顧。
  if (playing.value) video?.play();
  else video?.pause();
}
watch(playing, (active) => {
  clearInterval(storyTimer);
  if (!active) return;
  lastTime = performance.now();
  storyTimer = setInterval(() => {
    const now = performance.now();
    if (!document.hidden) progress.value += (now - lastTime) / pageTime.value;
    lastTime = now;
    if (progress.value >= 1) move(1);
  }, 80);
});
function swipe(e) {
  const dx = e.changedTouches[0].clientX - swipeX;
  if (Math.abs(dx) > 48) move(dx < 0 ? 1 : -1);
}
onMounted(() => {
  bannerShow = pearFireworks(effects.value,calm,.77);
  stageShow = pearFireworks(sky.value,calm);
  timer = setInterval(tick, 100);
  if (!calm) ambientTimer = setInterval(ambient, 2600);
});
onUnmounted(() => {
  stopMusic();
  bannerShow.stop();
  stageShow.stop();
  clearInterval(timer);
  clearInterval(ambientTimer);
  clearInterval(storyTimer);

});
</script>
<template>
  <section class="pear" aria-label="劍映梨花跨年">
    <img class="photo-bg" :src="photo" alt="" />
    <div class="lanterns" aria-hidden="true">
      <img v-for="([x, size, time, delay], i) in lanterns" :key="i" :src="lantern" alt=""
        :style="{ left: x + '%', width: size + 'px', animationDuration: time + 's', animationDelay: -delay + 's' }" />
    </div>
    <canvas
      ref="effects"
      aria-hidden="true"
      @click="
        launch(
          $event.offsetX / effects.clientWidth,
          $event.offsetY / effects.clientHeight,
        )
      "
    ></canvas>
    <div class="text">
      <h2>劍映梨花</h2>
      <p v-if="!arrived" class="toward">迎向 <b>2027</b></p>
      <div v-if="arrived" class="welcome">歡迎來到 2027</div>
      <div v-else-if="left > 10" class="count">
        <span v-for="(v, i) in count" :key="i"
          ><b>{{ i ? String(v).padStart(2, '0') : v }}</b
          >{{ '天時分秒'[i] }}</span
        >
      </div>
      <div v-else class="count"><b>{{ left || '2027' }}</b></div>
      <div class="actions">
        <button @click="intro.showModal()">回顧 2026</button>
        <button @click="launch()">放煙火</button>
        <button v-if="!arrived" @click="simulate">預演倒數</button>
      </div>
    </div>
    <WelcomeLetter v-if="arrived" :preview="early" />
  </section>
  <dialog ref="stage" class="celebration" aria-label="跨年倒數" @cancel.prevent="endStage">
    <img class="stage-bg" :src="photo" alt="" />
    <canvas ref="sky" aria-hidden="true"></canvas>
    <div class="moment" :class="{ finale: !left }">
      <svg v-if="left" viewBox="-60 -60 120 120" aria-hidden="true">
        <defs>
          <radialGradient id="pear-bloom" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="56">
            <stop offset=".3" stop-color="#cbd69a" /><stop offset=".6" stop-color="#fffaf0" /><stop offset="1" stop-color="#fff" />
          </radialGradient>
        </defs>
        <!-- 十秒開一朵梨花，每兩秒展開一瓣。 -->
        <g v-for="n in 5" :key="n" :transform="`rotate(${(n - 1) * 72})`">
          <path d="M0-4C-8-8-26-20-26-38C-26-51-10-56 0-51C10-56 26-51 26-38C26-20 8-8 0-4Z" class="bud-line" />
          <path d="M0-4C-8-8-26-20-26-38C-26-51-10-56 0-51C10-56 26-51 26-38C26-20 8-8 0-4Z" class="bloom" :class="{ open: left <= 12 - n * 2 }" />
        </g>
        <g v-for="n in 20" :key="'s' + n" :transform="`rotate(${n * 18})`" class="stamen">
          <path :d="`M0-16V-${n % 2 ? 24 : 21}`" /><circle :cy="n % 2 ? -24 : -21" r="1" />
        </g>
        <circle r="17.5" class="heart" />
      </svg>
      <strong :key="left">{{ left || '2027' }}</strong>
      <p v-if="!left">新年快樂</p>
    </div>
    <button class="leave-stage" :aria-label="preview ? '結束預演' : '關閉倒數'" @click="endStage">✕</button>
  </dialog>
  <dialog ref="intro" class="sound-intro" aria-labelledby="sound-title">
    <button class="sound-dismiss" aria-label="取消觀看" @click="intro.close()">✕</button>
    <small>劍映梨花　·　2026</small>
    <h2 id="sound-title">開始前，先確認音量</h2>
    <p>回顧會播放背景音樂，戴耳機的朋友請先調低音量。</p>
    <button class="start-recap" autofocus @click="open">播放開始</button>
  </dialog>
  <dialog
    ref="album"
    aria-label="劍映梨花年度回顧"
    @close="closeAlbum"
    @keydown.left.prevent="move(-1)"
    @keydown.right.prevent="move(1)"
  >
    <div class="album-shell" :class="{ 'with-video': videoOn }">
      <button class="close-album" aria-label="關閉回顧" @click="album.close()">✕</button>
      <div
        class="book"
        :style="{
          '--tint': ['#ffd799', '#aee9d8', '#ffbbbe', '#b8caff'][index % 4],
        }"
        @touchstart.passive="swipeX = $event.touches[0].clientX"
        @touchend="swipe"
      >
        <header>
          <div class="bars">
            <i v-for="(_, i) in chapters" :key="i"
              ><b
                :style="{
                  width:
                    (i < index || index === lastIndex ? 100 : i === index ? progress * 100 : 0) + '%',
                }"
              ></b
            ></i>
          </div>
          <div class="tools">
            <span v-if="soundError" role="status">{{ soundError }}</span>
            <span v-else>劍映梨花♛　/　2026</span>
          </div>
        </header>
        <article :key="index">
          <div class="type" :class="{ long: current.body.length > 85 }">
            <span>{{ current.date }}</span>
            <h2>{{ current.title }}</h2>
            <p v-for="line in current.body.split('\n')" :key="line">
            <span v-for="(clause, i) in clauses(line)" :key="i">{{ clause }}</span>
          </p>
          <div v-if="current.sign" class="sign">{{ current.sign }}<PixelSmile /></div>
          </div>
          <button
            class="photo"
            :class="{ paused: !playing && index < lastIndex, fill: current.fill }"
            :aria-label="index === lastIndex ? '重播' : playing ? '暫停' : '播放'"
            @click="toggle"
          >
            <img aria-hidden="true" class="wash" :src="current.src" alt="" />
            <span v-if="current.names" class="names">
            <span v-for="name in current.names" :key="name">{{ name }}</span>
          </span>
          <img v-else-if="!current.fill" :src="current.src" :alt="current.title" />
            <!-- 暫停時顯示播放圖示；最後一頁放在角落，不擋住文件。 -->
            <span class="play-state" :class="{ corner: index === lastIndex }" aria-hidden="true">
              <template v-if="index === lastIndex">↻ 重播</template>
              <svg v-else viewBox="0 0 24 24"><path :d="playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z'" /></svg>
            </span>
          </button>
        </article>
        <footer>
          <button :disabled="!index" @click="move(-1)">← 上一頁</button
          ><small>{{ index + 1 }} / {{ chapters.length }}</small
          ><button v-if="index < lastIndex" @click="move(1)">下一頁 →</button
          ><button v-else @click="album.close()">明年見 ✦</button>
        </footer>
      </div>
      <aside v-show="videoOn" class="now" :style="{ '--art': `url(${photo})` }" aria-label="背景音樂">
        <div class="song">
          <small>音樂來源・YouTube</small>
          <strong>See You Again</strong>
          <p>鋼琴版　alexpianistedj</p>
          <p class="origin">原唱 Wiz Khalifa ft. Charlie Puth</p>
          <div class="volume">
            <button :aria-label="muted ? '開啟聲音' : '靜音'" :aria-pressed="muted" @click="muted = !muted">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
                <path :d="muted ? 'M16.5 9.5l5 5m0-5l-5 5' : 'M16 8.8a4.5 4.5 0 0 1 0 6.4M18.6 6.2a8.2 8.2 0 0 1 0 11.6'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </svg>
              <span v-if="fixedVolume">{{ muted ? '開啟聲音' : '靜音' }}</span>
            </button>
            <input
              v-if="!fixedVolume"
              type="range"
              min="0"
              max="100"
              :value="muted ? 0 : volume"
              :style="{ '--level': `${muted ? 0 : volume}%` }"
              aria-label="音量"
              @input="changeVolume"
              @keydown.stop
            />
          </div>
        </div>
        <div ref="videoHost" class="video"></div>
      </aside>
    </div>
  </dialog>
</template>
<style scoped>
@font-face {font-family:'Pear Title';src:url('./pear-title.woff') format('woff');font-weight:400 700;font-display:swap}
dialog.sound-intro { width:min(92vw,420px);padding:30px 25px;border-radius:22px;border:1px solid #efce8f66;background:linear-gradient(145deg,#21395a,#101a2b);color:#fff9ec }
.sound-intro h2 {margin:12px 0;font-size:22px}
.sound-intro p,.sound-intro small {display:block;line-height:1.7;color:#d7e3f2}
.sound-intro small:first-of-type {color:#f6d395;letter-spacing:2px}
.sound-dismiss {position:absolute;right:10px;top:10px}
.sound-intro .start-recap {display:block;width:100%;border-radius:12px;padding:12px;margin:14px 0;border:1px solid #ecc88688}
.sound-intro .start-recap {background:#ffe2ac;color:#201b14;font-weight:700}
.pear,
dialog {
  font-family: 'PingFang TC', 'Microsoft JhengHei', sans-serif;
  color: #fff;
  box-sizing: border-box;
}
.pear {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border-radius: 20px;
  height: clamp(318px, 28vw, 440px);
  margin-bottom: 24px;
  color: var(--ink);
  background: #0d1729;
  --ink: #fff8e6;
  --ink-soft: #e9e2d0;
  --accent: linear-gradient(#d8402f, #a81f24);
  --on-accent: #fff0c9;
  --glass: #0c1528a8;
  --line: #f6d89866;
}
/* 三種模式共用同一片月夜，只調整冷暖與明暗。 */
.photo-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 40%;
  filter: brightness(1.05) saturate(1.12);
}
[data-theme='sepia'] .photo-bg { filter: sepia(0.45) saturate(1.15) brightness(1.02); }
[data-theme='dark'] .photo-bg { filter: none; }
canvas,
.text {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.text {
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 4%;
  text-align: center;
  background: radial-gradient(ellipse 34% 62% at 50% 52%, #0a1326b8, transparent);
  box-sizing: border-box;
}
.text p {
  font-size: clamp(16px, 1.5vw, 21px);
  font-weight: 600;
  letter-spacing: 0.2em;
  color: var(--ink-soft);
  margin: 0;
}
.lanterns {position:absolute;inset:0;overflow:hidden;pointer-events:none}
.lanterns img {position:absolute;bottom:-24%;opacity:.95}
@media (prefers-reduced-motion:no-preference) {.lanterns img {animation:lantern-rise linear infinite}}
@media (prefers-reduced-motion:reduce) {.lanterns img {bottom:auto;top:26%} .lanterns img:nth-child(even) {top:48%}}
@keyframes lantern-rise {
  0% {transform:translate(0,0);opacity:0} 9% {opacity:.95} 50% {transform:translate(16px,-280px)} 84% {opacity:.9}
  100% {transform:translate(-8px,-560px);opacity:0}
}
.text .toward {display:flex;align-items:baseline;gap:.4em;margin-top:2px;color:#ffe9c0}
.toward b {font:700 1.75em/1 'Pear Title',Georgia,serif;letter-spacing:.06em;background:linear-gradient(#fff3c4,#f7c65c 55%,#e08a35);-webkit-background-clip:text;background-clip:text;color:transparent}
.welcome {
  margin: 12px 0 22px;
  font-size: clamp(22px, 2.3vw, 36px);
  font-weight: 600;
  letter-spacing: 0.08em;
}
.count {
  display: flex;
  align-items: baseline;
  gap: 14px;
  margin: 16px 0 22px;
  font-size: 15px;
  color: var(--ink-soft);
  font-variant-numeric: tabular-nums lining-nums;
}
.count b {
  margin-right: 4px;
  font: 400 clamp(40px, 4.3vw, 66px)/1.1 'Pear Title', Georgia, serif;
  color: #ffe3a3;
  text-shadow: 0 0 22px #ffcf7a66;
}
button {
  font: inherit;
  cursor: pointer;
  outline-offset: 3px;
  border: 0;
  background: none;
  color: inherit;
  padding: 9px 12px;
}
.actions {
  pointer-events: auto;
  display: flex;
  gap: 6px;
  font-size: 14px;
}
.actions button {
  border-radius: 22px;
  background: var(--glass);
  border: 1px solid var(--line);
  color: var(--ink);
}
.actions button:first-child {
  background: var(--accent);
  color: var(--on-accent);
  padding-inline: 20px;
  font-weight: 600;
}
button:hover:not(:disabled) {
  filter: brightness(1.16);
  text-decoration: underline;
}
button:disabled {
  opacity: 0.35;
  cursor: default;
}
dialog {
  position: fixed;
  margin: auto;
  padding: 0;
  background: none;
  border: none;
  max-width: 100%;
  max-height: 100dvh;
  overscroll-behavior: contain;
}
dialog::backdrop {
  background: #040917e8;
}
.book {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  width: min(94vw, 950px);
  height: min(86dvh, 650px);
  border-radius: 24px;
  overflow: hidden;
  background:
    radial-gradient(
      ellipse at 85% 0%,
      color-mix(in srgb, var(--tint) 30%, transparent),
      transparent 62%
    ),
    linear-gradient(140deg, #11182e, #202e49);
  padding: 22px 30px 12px;
  box-sizing: border-box;
}
.bars,
.tools,
footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
}
.bars i {
  flex: 1;
  height: 3px;
  background: #fff3;
}
.bars b {
  display: block;
  height: 100%;
  background: var(--tint);
}
.tools,
footer {
  font-size: 14px;
  margin-top: 8px;
}
.tools span {
  margin-right: auto;
  font-weight: 600;
  letter-spacing: 0.1em;
}
article {
  display: grid;
  grid-template-columns: 40% 56%;
  gap: 4%;
  align-items: center;
  min-height: 0;
  grid-template-rows: 100%;
  overflow: auto;
}
.type span {
  font: bold 21px Georgia;
  color: var(--tint);
  letter-spacing: 0.09em;
}
.type h2 {
  font-size: clamp(30px, 3.5vw, 48px);
  line-height: 1.25;
  text-wrap: balance;
  margin: 14px 0 20px;
}
.type p {
  font-size: 17px;
  line-height: 1.9;
  color: #ecedf7;
  margin: 0;
}
.photo {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 0;
  overflow: hidden;
  border-radius: 16px;
  background: #08132b4d;
}
.photo img {
  position: absolute;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 6px;
}
.photo .wash {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: blur(24px);
  opacity: 0.38;
  transform: scale(1.14);
}
.play-state {
  position: absolute;
  display: grid;
  place-items: center;
  width: 76px;
  height: 76px;
  border-radius: 50%;
  background: #091021c7;
  border: 1.5px solid #ffffffb3;
  box-sizing: border-box;
  opacity: 0;
  transform: scale(0.86);
  transition: opacity 0.2s, transform 0.2s;
}
.play-state svg { width: 38px; fill: #fff; }
.photo.paused .play-state { opacity: 1; transform: none; }
.play-state.corner {
  right: 12px;
  bottom: 12px;
  width: auto;
  height: auto;
  padding: 7px 14px;
  border-radius: 20px;
  font-size: 14px;
  opacity: 1;
  transform: none;
}
@media (hover: hover) {
  .photo:hover .play-state, .photo:focus-visible .play-state { opacity: 0.9; transform: none; }
}
footer {
  border-top: 1px solid #ffffff30;
  padding-top: 6px;
}
footer small {
  letter-spacing: 0.2em;
}
@media (prefers-reduced-motion: no-preference) {
  article {
    animation: pearIn 0.4s ease-out;
  }
  @keyframes pearIn {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
}
@media (max-width: 720px) {
  .pear {
    height: 386px;
  }
  .text {
    align-items:center;justify-content:flex-end;padding:0 4px 22px;
  }
  .text p {
    font-size: 12px;
    letter-spacing: 0.12em;
  }
  .actions {
    font-size: 12px;
    gap: 4px;
  }
  .actions button,
  .actions button:first-child {
    padding: 10px;
  }
  .book {
    width: 100vw;
    height: 100dvh;
    border-radius: 0;
    padding: max(14px, env(safe-area-inset-top)) 18px
      max(10px, env(safe-area-inset-bottom));
  }
  article {
    grid-template-columns: 100%;
    grid-template-rows: minmax(160px, 1fr) auto;
    gap: 14px;
  }
  .type {
    grid-row: 2;
    padding: 6px 0 12px;
  }
  .type h2 {
    font-size: 26px;
    margin: 6px 0;
  }
  .type p {
    font-size: 15px;
    line-height: 1.65;
  }
  .type span {
    font-size: 16px;
  }
  .tools {
    font-size: 12px;
  }
}
@media (max-height: 480px) {
  .book {
    height: 100dvh;
    padding: 8px 16px;
  }
  article {
    display: flex;
    gap: 14px;
    align-items: flex-start;
  }
  .type {
    width: 48%;
    flex-shrink: 0;
  }
  .type h2 {
    font-size: 21px;
    margin: 6px 0;
  }
  .type p {
    font-size: 14px;
    line-height: 1.5;
  }
  .tools {
    margin-top: 0;
  }
}
.text h2 {
  margin: 8px 0 0;
  font: 700 clamp(36px, 4.2vw, 66px)/1.28 'Pear Title','Noto Serif TC',serif;
  letter-spacing: .1em;
}
dialog.celebration {width:100vw;height:100dvh;overflow:hidden;background:#0d1729}
.stage-bg {position:absolute;inset:-20px;width:calc(100% + 40px);height:calc(100% + 40px);object-fit:cover;object-position:74% 0;filter:blur(2px) brightness(.72)}
.moment {
  position:absolute;inset:0;display:grid;place-items:center;align-content:center;
  text-align:center;color:#fffaf0;pointer-events:none;
}
.moment svg {grid-area:1/1;width:min(88vw,74dvh);overflow:visible;filter:drop-shadow(0 0 18px #ffe3a83d)}
.bud-line {fill:#fff8e60d;stroke:#fff3d659;stroke-width:.4;stroke-dasharray:.1 1.6;stroke-linecap:round}
.bloom {
  fill:url(#pear-bloom);stroke:#b9c3b8;stroke-width:.25;opacity:0;transform:scale(.3) rotate(-14deg);
  transition:transform 1.2s cubic-bezier(.2,.9,.3,1),opacity .5s
}
.bloom.open {opacity:1;transform:none}
.stamen path {stroke:#d9c67f;stroke-width:.35} .stamen circle {fill:#c4687a}
.heart {fill:#14253c;stroke:#f3dcae;stroke-width:.5}
.moment strong {
  grid-area:1/1;font:400 min(21vw,17.5dvh)/1 'Pear Title',Georgia,serif;
  font-variant-numeric:lining-nums;color:#ffedbe
}
.finale strong {grid-area:auto;font-size:min(27vw,34dvh);text-shadow:0 2px 30px #0d1729}
.moment p {margin:0;font:700 clamp(30px,6vw,64px)/1.4 'Pear Title','Noto Serif TC',serif;letter-spacing:.28em;text-indent:.28em;text-shadow:0 2px 18px #0d1729}
.leave-stage {position:absolute;right:16px;top:max(16px,env(safe-area-inset-top));width:44px;height:44px;padding:0;color:#fff;background:#0f1c30b0;border:1px solid #f3dcae55;border-radius:50%}
@media(prefers-reduced-motion:no-preference){
  .moment strong {animation:arrive .35s ease-out both}
  .finale p {animation:arrive .9s .4s ease-out both}
}
@media(prefers-reduced-motion:reduce){.bloom{transition:none}}
@keyframes arrive {from{opacity:0;transform:scale(1.18)} to{opacity:1;transform:scale(1)}}
@media(max-width:720px){
  .text h2 {font-size:36px}
  .photo-bg {object-position:80% 0}
  .text {background:linear-gradient(transparent 30%,#0a1326d9 62%)}
  .text p {font-size:15px}
  .count {margin:8px 0 14px;gap:9px;font-size:14px}
  .count b {font-size:35px;margin-right:2px}
  .actions button,.actions button:first-child {padding:10px 12px}
}
/* 音樂側欄與回顧同框同高。YouTube 規定播放器至少 200 x 200，且要看得見、不可遮蔽。 */
.album-shell.with-video {display:flex;width:min(96vw,1180px);height:min(86dvh,650px);border-radius:24px;overflow:hidden}
.with-video .book {flex:1;min-width:0;width:auto;height:100%;border-radius:0}
.now {
  flex:none;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;
  width:300px;padding:18px;color:#fff3d6;border-left:1px solid #ffffff1f;
  background:linear-gradient(#14203a26 20%,#14203ae6 58%,#182641),var(--art) 79% 0 / auto 78% no-repeat #182641
}
.video {flex:none;width:100%;height:200px;border-radius:14px;overflow:hidden;background:#08132b}
.video :deep(iframe) {display:block;width:100%;height:100%;border:0}
.song {margin-top:auto;padding-bottom:16px}
.song strong {display:block;margin:4px 0 6px;font:600 23px/1.25 Georgia,'Times New Roman',serif;letter-spacing:.02em}
.song p {margin:0;font-size:13px;line-height:1.7;color:#f3e6c6}
.song .origin {font-size:12px;color:#c9cfdb}
.song small {font-size:12px;letter-spacing:.08em;color:#f6d898}
/* 音量：整條都能拖，手指也好按。 */
.volume {display:flex;align-items:center;gap:10px;margin-top:10px}
.volume button {flex:none;display:flex;align-items:center;justify-content:center;gap:8px;min-width:44px;height:44px;padding:0 11px;border-radius:22px;color:#fff3d6;font-size:14px;background:#ffffff1f;border:1px solid #ffffff38}
.volume svg {width:22px;height:22px}
.volume input {flex:1;min-width:0;height:44px;margin:0;cursor:pointer;appearance:none;-webkit-appearance:none;background:none}
.volume input::-webkit-slider-runnable-track {height:8px;border-radius:4px;background:linear-gradient(90deg,#f6d898 var(--level),#ffffff3d var(--level))}
.volume input::-moz-range-track {height:8px;border-radius:4px;background:linear-gradient(90deg,#f6d898 var(--level),#ffffff3d var(--level))}
.volume input::-webkit-slider-thumb {-webkit-appearance:none;width:24px;height:24px;margin-top:-8px;border-radius:50%;background:#fff8e6;box-shadow:0 1px 6px #0009}
.volume input::-moz-range-thumb {width:24px;height:24px;border:0;border-radius:50%;background:#fff8e6;box-shadow:0 1px 6px #0009}
.volume input:focus-visible {outline:2px solid #f6d898;outline-offset:2px;border-radius:12px}
/* 直式與手機：側欄改成底部一列。 */
@media (max-width:900px) and (min-height:481px) {
  .album-shell.with-video {flex-direction:column;width:min(100vw,720px);height:min(100dvh,980px)}
  .with-video .book {width:100%;height:auto;min-height:0}
  .now {flex-direction:row-reverse;justify-content:flex-end;align-items:center;gap:18px;width:100%;height:224px;padding:12px;border-left:0;border-top:1px solid #ffffff1f;background:linear-gradient(90deg,#182641 45%,#18264166),var(--art) 80% 20% / cover}
  .song {flex:1;margin:0;padding:0;min-width:0}
  .video {width:200px}
  .volume {max-width:320px;gap:8px}
  .song strong {font-size:20px}
  .with-video article {grid-template-rows:minmax(110px,1fr) auto;gap:8px}
}
@media (max-width:720px) and (min-height:481px) {
  .album-shell.with-video {height:100dvh;border-radius:0}
  .with-video .type p {font-size:14px;line-height:1.55}
}
@media (max-height:480px) {
  .album-shell.with-video {width:100vw;height:100dvh;border-radius:0}
  .now {width:226px;padding:12px}
  .song {padding-bottom:8px} .song strong {font-size:18px;margin:6px 0 2px} .song .origin {display:none}
  .song p {line-height:1.4} .volume {margin-top:4px}
}
.album-shell {position:relative}
.close-album {position:absolute;z-index:2;right:14px;top:14px;display:grid;place-items:center;width:40px;height:40px;padding:0;border-radius:50%;color:#fff;font-size:17px;background:#0c1526b8;border:1px solid #ffffff4d}
.album-shell:not(.with-video) .tools {padding-right:44px}
@media (max-width:900px) and (min-height:481px) {.album-shell .tools {padding-right:44px}}
/* 標題依欄寬縮放並固定一行，避免在詞中間斷行（最長約 10 個字）。 */
.type {container-type:inline-size}
.book .type h2 {font-size:clamp(20px,9.8cqi,42px);white-space:nowrap;text-wrap:nowrap}
.book .type p + p {margin-top:.4em}
.book .type p span {display:inline-block;font:inherit;color:inherit;letter-spacing:normal}
.book .type p {word-break:keep-all;overflow-wrap:anywhere;line-break:strict;text-wrap:pretty}
/* 較矮的手機：縮小照片與字級，讓長文字不用捲動。 */
@media (max-width:720px) and (min-height:481px) and (max-height:700px) {
  .with-video article {grid-template-rows:minmax(70px,1fr) auto}
  .book .type h2 {font-size:26px;margin:2px 0 4px}
  .book .type p {font-size:13.5px;line-height:1.5}
  .with-video .type {padding:0 0 4px}
  .sign {margin-top:2px;font-size:13px}
}
/* 感謝名單：直接排在月夜上。 */
.photo {container-type:size}
.photo.fill .wash {filter:none;opacity:1;transform:none;object-position:78% 40%}
.photo.fill:has(.names) .wash {filter:brightness(.52)}
.names {position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(8px,4.6cqh,26px) 8px;width:min(92%,460px);text-align:center;color:#fff0c9;font-size:clamp(14px,min(4.6cqw,8cqh),22px);font-weight:600;letter-spacing:.06em;text-shadow:0 1px 10px #081226}
.names span {white-space:nowrap}
.sign {display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:10px;letter-spacing:.12em;color:var(--tint)}
.photo.fill:has(.names) .play-state {right:12px;bottom:12px;width:46px;height:46px}
.photo.fill:has(.names) .play-state svg {width:24px}
/* 字多的頁面縮小字級與間距，讓整頁不用捲動。 */
.book .type.long p {font-size:15px;line-height:1.6}
.book .type.long p + p {margin-top:.3em}
.book .type.long h2 {margin:8px 0 10px}
@media (max-width:720px) and (min-height:481px) {.book .type.long p {font-size:13.5px;line-height:1.5}}
@media (max-width:720px) and (min-height:481px) and (max-height:700px) {
  .book .type.long p {font-size:12.5px;line-height:1.4}
  .book .type.long p + p {margin-top:.15em}
  .book .type.long h2 {font-size:22px;margin:0 0 2px}
}
@media (max-height:480px) {
  .book .type p {font-size:13px;line-height:1.45}
  .book .type.long p {font-size:12px;line-height:1.36}
  .book .type.long p + p {margin-top:.1em}
  .book .type.long h2 {font-size:19px;margin:0 0 2px}
  .book .type > span {font-size:14px}
}
</style>
