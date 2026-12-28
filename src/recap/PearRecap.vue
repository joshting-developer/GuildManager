<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { chapters } from './story.js';
import { paintCity } from './moon.js';
const city = ref(),
  effects = ref(),
  album = ref(),
  viewer = ref(),
  index = ref(0),
  playing = ref(false),
  progress = ref(0);
const letter = ref();
const managers =
  '溫溫 情書 光哥 空城 小煙堡 里長伯 小希 檸檬 初城 小熊 年糕 小花堡'.split(
    ' ',
  );
const mentors =
  '屿白 柚原柚美 迷途羔羊 迷途羔花 戚戚子 蘋果茶茶 肖凡 孤杏 未來 將星 玄歌 小听风'.split(
    ' ',
  );
let revealAt = 0;
function readLetter() {
  revealAt = 0;
  if (letter.value.open) return;
  letter.value.showModal();
  letter.value.scrollTop = 0;
}
const lastIndex = chapters.length - 1;
const current = computed(() => chapters[index.value]);
const target = Date.parse('2027-01-01T00:00:00+08:00');
const seconds = () => Math.max(0, Math.ceil((target - Date.now()) / 1000));
const left = ref(seconds()),
  preview = ref(0);
const count = computed(() => [
  Math.floor(left.value / 86400),
  Math.floor(left.value / 3600) % 24,
  Math.floor(left.value / 60) % 60,
  left.value % 60,
]);
let observer,
  timer,
  frame,
  storyTimer,
  swipeX,
  bursts = [],
  lastTime = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function launch(x = 0.5, y = 0.32, n = 1) {
  const el = effects.value;
  if (!el || document.hidden || album.value.open) return;
  const w = el.clientWidth,
    h = el.clientHeight;
  if (!bursts.length) {
    el.width = w;
    el.height = h;
  }
  for (let i = 0; i < n && bursts.length < 9; i++) {
    const color = ['#ffdaa1', '#ffbfb6', '#c8dcff'][i % 3];
    bursts.push({
      x: (i ? Math.random() * 0.82 + 0.09 : x) * w,
      y: (i ? 0.18 + Math.random() * 0.36 : y) * h,
      start: performance.now() + i * 400,
      color,
    });
  }
  if (!frame) frame = requestAnimationFrame(draw);
}
function draw(t) {
  const el = effects.value,
    ctx = el.getContext('2d');
  ctx.clearRect(0, 0, el.width, el.height);
  bursts = bursts.filter((b) => t - b.start < 1600);
  for (const b of bursts) {
    const age = (t - b.start) / 1600;
    if (age < 0) continue;
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 1 - age;
    for (let j = 0; j < 48; j++) {
      const a = (j * Math.PI) / 24,
        r =
          (calm ? 0.65 : 1 - (1 - age) ** 4) *
          Math.min(el.width * 0.17, 85) *
          (j % 2 ? 0.67 : 1);
      const dx = Math.cos(a) * r,
        dy = Math.sin(a) * r,
        fall = calm ? 0 : age * age * 50;
      ctx.beginPath();
      ctx.moveTo(b.x + dx * 0.86, b.y + dy * 0.86 + fall);
      ctx.lineTo(b.x + dx, b.y + dy + fall);
      ctx.stroke();
    }
  }
  frame = bursts.length ? requestAnimationFrame(draw) : 0;
}
function tick() {
  const actual = seconds();
  if (actual <= 10) preview.value = 0;
  const next = preview.value
    ? Math.max(0, Math.ceil((preview.value - Date.now()) / 1000))
    : actual;
  if (left.value > 0 && !next) {
    if (!calm) launch(0.35, 0.32, 8);
    revealAt = Date.now() + (calm ? 500 : 3500);
  }
  if (
    revealAt &&
    Date.now() >= revealAt &&
    !document.hidden &&
    !album.value.open
  )
    readLetter();
  left.value = next;
  if (preview.value && Date.now() > preview.value + 4800) {
    preview.value = 0;
    left.value = actual;
  }
}
function simulate() {
  revealAt = 0;
  preview.value = preview.value ? 0 : Date.now() + 10000;
  tick();
}
function move(delta) {
  const next = index.value + delta;
  if (next < 0 || next >= chapters.length) return;
  index.value = next;
  progress.value = 0;
  if (next === chapters.length - 1) playing.value = false;
}
const intro = ref();
const picker = ref();
const soundtrack = ref();
const soundError = ref('');
const muted = ref(false);
const trackUrl = ref('');
function stopMusic() {
  const audio = soundtrack.value;
  audio?.pause();
  audio?.removeAttribute('src');
  if (trackUrl.value) URL.revokeObjectURL(trackUrl.value);
  trackUrl.value = '';
  if (picker.value) picker.value.value = '';
}
function closeAlbum() {
  playing.value = false;
  stopMusic();
}
function playTrack() {
  const url = trackUrl.value;
  if (!url) return;
  soundtrack.value.play().catch(() => {
    if (url !== trackUrl.value || !playing.value) return;
    soundError.value = '音檔無法播放，已改為靜音觀看。';
    stopMusic();
  });
}
function open(file) {
  intro.value.close();
  stopMusic();
  soundError.value = '';
  muted.value = false;
  if (file) {
    trackUrl.value = URL.createObjectURL(file);
    soundtrack.value.src = trackUrl.value;
    soundtrack.value.volume = 0.2;
  }
  index.value = 0;
  progress.value = 0;
  album.value.showModal();
  playing.value = !calm;
  if (playing.value) playTrack();
}
function toggle() {
  if (index.value === chapters.length - 1) {
    index.value = 0;
    if (trackUrl.value) soundtrack.value.currentTime = 0;
    progress.value = 0;
  }
  playing.value = !playing.value;
  if (playing.value) playTrack();
}
watch(playing, (active) => {
  clearInterval(storyTimer);
  if (!active) { soundtrack.value?.pause(); return; }
  lastTime = performance.now();
  storyTimer = setInterval(() => {
    const now = performance.now();
    if (!document.hidden) progress.value += (now - lastTime) / 8500;
    lastTime = now;
    if (progress.value >= 1) move(1);
  }, 80);
});
const fullSize = ref(false);
function zoom() {
  fullSize.value = false;
  playing.value = false;
  viewer.value.showModal();
}
function swipe(e) {
  const dx = e.changedTouches[0].clientX - swipeX;
  if (Math.abs(dx) > 48) move(dx < 0 ? 1 : -1);
}
onMounted(() => {
  observer = new ResizeObserver(() => paintCity(city.value));
  observer.observe(city.value);
  timer = setInterval(tick, 250);
});
onUnmounted(() => {
  stopMusic();
  observer?.disconnect();
  clearInterval(timer);
  clearInterval(storyTimer);
  cancelAnimationFrame(frame);
});
</script>
<template>
  <section class="pear" aria-label="劍映梨花跨年">
    <canvas ref="city" aria-hidden="true"></canvas>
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
      <p>
        {{
          preview
            ? '倒數預演'
            : left
              ? '劍映梨花　·　迎向 2027'
              : '劍映梨花　·　2027'
        }}
      </p>
      <div v-if="left > 10" class="count">
        <div v-for="(v, i) in count" :key="i">
          {{ String(v).padStart(2, '0') }}<small>{{ '天時分秒'[i] }}</small>
        </div>
      </div>
      <div v-else class="greet">{{ left || '新年快樂' }}</div>
      <div class="actions">
        <button @click="intro.showModal()">回顧 2026　↗</button>
        <button v-if="!left" @click="readLetter">波波的信</button>
        <button v-else @click="launch(0.26, 0.31)">放煙火</button>
        <button v-if="preview || left > 10 || !left" @click="simulate">
          {{ preview ? '結束預演' : '預演倒數' }}
        </button>
      </div>
    </div>
  </section>
  <dialog
    ref="letter"
    class="letter"
    aria-labelledby="letter-title"
    @click.self="letter.close()"
  >
    <div class="paper">
      <button
        class="dismiss"
        aria-label="關閉信件"
        autofocus
        @click="letter.close()"
      >
        ✕
      </button>
      <div class="date">劍映梨花♛　·　2027.01.01</div>
      <h2 id="letter-title">給陪我走到今天的你們</h2>
      <p>嗨，我是波波。</p>
      <p>
        剛剛倒數的時候，我又想起 9 月 1
        日，劍映梨花成立的那一天。那時候的我，怎麼也想不到，幾個月後，我們會從庚組一路打到甲組，還一起擠進了十大幫會。
      </p>
      <p>
        如果能回去跟那天的自己說一句話，我想說的是「波波，會有一群很好的人陪你走下去。」
      </p>
      <h3>謝謝從創幫那天起，就陪著我的管理們</h3>
      <div class="names">
        <span v-for="name in managers" :key="name">{{ name }}</span>
      </div>
      <p>
        每次我又冒出一個想法，你們就陪著我，從「要不要試試看」一路忙到「好，大家可以來玩了」。有你們一起分擔，我才敢一直想下一次還能做些什麼。
      </p>
      <h3>謝謝每次改版都陪大家重新摸索的導師們</h3>
      <div class="names">
        <span v-for="name in mentors" :key="name">{{ name }}</span>
      </div>
      <p>
        每次更新，你們自己也有好多東西要研究，卻還願意花時間教幫眾、陪大家一場一場看回放、做復盤。謝謝你們，讓每個想進步的人，都有個可以開口問的人。
      </p>
      <h3>最後，謝謝現在的每一位幫眾，也謝謝曾經並肩征戰的隊友</h3>
      <p>
        我會記得我們打上甲組的那天，也會記得大家等著小豬衝線、盯著 BINGO
        最後一格的樣子。原來，跟你們一起等一個號碼開出來，也可以這麼開心。
      </p>
      <p>
        翻著以前的合照，我也看到一些現在比較少碰到的名字。想跟曾經一起打過幫戰的你們說，就算現在各自去了不同的地方，從庚組一路走到甲組的故事裡，一直都有你們的位置。
      </p>
      <p>
        也謝謝現在還在幫裡的大家。每次上線，看到熟悉的名字一個個亮起來，我都很慶幸，當初有創這個幫會。
      </p>
      <p>
        這三個月，謝謝你們陪著我。
      </p>
      <p class="blessing">
        祝大家新年快樂，平平安安。<br />2027，願我們在江湖裡、在生活裡，都過得好好的。
      </p>
      <div class="signature">波波　♡</div>
      <button class="finish" @click="letter.close()">收起這封信</button>
    </div>
  </dialog>
  <dialog ref="intro" class="sound-intro" aria-labelledby="sound-title">
    <button class="sound-dismiss" aria-label="取消觀看" @click="intro.close()">✕</button>
    <small>劍映梨花　·　2026</small>
    <h2 id="sound-title">開始前，先確認音量</h2>
    <p>戴耳機的朋友，請先調低裝置音量。你可以靜音觀看，也可以選一首自己的歌陪你回顧。</p>
    <button class="silent-start" autofocus @click="open()">靜音觀看</button>
    <button class="choose-track" @click="picker.click()">選擇本機音檔並觀看</button>
    <input ref="picker" type="file" hidden accept="audio/*" @change="picker.files[0] && open(picker.files[0])" />
    <small>音檔只在你的裝置播放，不會上傳。部分手機音量由系統控制。</small>
  </dialog>
  <dialog
    ref="album"
    aria-label="劍映梨花年度回顧"
    @close="closeAlbum"
    @keydown.left.prevent="move(-1)"
    @keydown.right.prevent="move(1)"
    @click.self="album.close()"
  >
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
                  (i < index ? 100 : i === index ? progress * 100 : 0) + '%',
              }"
            ></b
          ></i>
        </div>
        <div class="tools">
          <audio ref="soundtrack" :muted="muted" loop></audio>
          <span v-if="soundError" role="status">{{ soundError }}</span>
          <span v-else>劍映梨花♛　/　2026</span>
          <button v-if="trackUrl" @click="muted = !muted">{{ muted ? '開聲' : '靜音' }}</button
          ><button @click="toggle">
            {{
              index === lastIndex ? '重播' : playing ? '暫停' : '播放'
            }}</button
          ><button aria-label="關閉回顧" @click="album.close()">✕</button>
        </div>
      </header>
      <article :key="index">
        <div class="type">
          <span>{{ current.date }}</span>
          <h2>{{ current.title }}</h2>
          <p>{{ current.body }}</p>
        </div>
        <button
          v-if="current.src"
          class="photo"
          @click="zoom"
          aria-label="放大照片"
        >
          <img aria-hidden="true" class="wash" :src="current.src" alt="" />
          <span v-if="current.id === 2" class="race">🐖　💨　🏁</span>
          <img
            :src="current.src"
            :alt="current.title"
            :class="{ fragment: current.id === 2 }"
          /><small>放大 ↗</small>
        </button>
        <div v-else class="cover">
          <em>09<span>.</span>01</em><strong>劍映梨花</strong
          ><small>我們的第一年</small>
        </div>
      </article>
      <footer>
        <button :disabled="!index" @click="move(-1)">← 上一頁</button
        ><small>{{ index + 1 }} / {{ chapters.length }}</small
        ><button v-if="index < lastIndex" @click="move(1)">下一頁 →</button
        ><button v-else @click="album.close()">明年見 ✦</button>
      </footer>
    </div>
  </dialog>
  <dialog
    ref="viewer"
    class="zoom"
    aria-label="照片原圖"
    @click.self="viewer.close()"
  >
    <div class="zoomControls">
      <button @click="fullSize = !fullSize">
        {{ fullSize ? '符合螢幕' : '原始尺寸' }}</button
      ><button @click="viewer.close()">✕ 關閉</button>
    </div>
    <img
      v-if="current.src"
      :class="{ fullSize }"
      :src="current.src"
      :alt="current.title"
    />
  </dialog>
</template>
<style scoped>
dialog.sound-intro { width:min(92vw,420px);padding:30px 25px;border-radius:22px;border:1px solid #efce8f66;background:linear-gradient(145deg,#21395a,#101a2b);color:#fff9ec }
.sound-intro h2 {margin:12px 0;font-size:22px}
.sound-intro p,.sound-intro small {display:block;line-height:1.7;color:#d7e3f2}
.sound-intro small:first-of-type {color:#f6d395;letter-spacing:2px}
.sound-dismiss {position:absolute;right:10px;top:10px}
.sound-intro .silent-start,.sound-intro .choose-track {display:block;width:100%;border-radius:12px;padding:12px;margin:14px 0;border:1px solid #ecc88688}
.sound-intro .silent-start {background:#ffe2ac;color:#201b14;font-weight:700}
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
  background: #121e34;
  height: clamp(300px, 30vw, 420px);
  margin-bottom: 24px;
}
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
  padding-bottom: 5%;
  box-sizing: border-box;
  text-shadow: 0 2px 15px #081528;
}
.text p {
  font-size: 14px;
  letter-spacing: 0.22em;
  color: #ffdfae;
  margin: 0;
}
.count,
.greet {
  display: flex;
  font:
    normal clamp(48px, 5.6vw, 82px)/1.1 Georgia,
    serif;
  gap: clamp(25px, 3.4vw, 54px);
  text-align: center;
  margin: 16px 0 20px;
  font-variant-numeric: tabular-nums;
}
.count small {
  display: block;
  font: 13px sans-serif;
  margin-top: 6px;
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
  background: #111e3580;
  border: 1px solid #fdf3d84d;
}
.actions button:first-child {
  background: #ffe2b7;
  color: #252034;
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
.photo,
.cover {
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
.photo .fragment {
  max-height: 48%;
  max-width: 48%;
  transform: translateY(24%) rotate(-5deg);
  border: 6px solid white;
  box-shadow: 0 14px 34px #07102466;
}
.race {
  position: absolute;
  top: 14%;
  font-size: clamp(22px, 4vw, 36px);
}
.photo small {
  position: absolute;
  right: 8px;
  bottom: 8px;
  background: #091021ce;
  border-radius: 15px;
  padding: 5px 10px;
}
.cover {
  align-content: center;
  gap: 10px;
  background: repeating-radial-gradient(
    circle at 50% 50%,
    transparent 0 18px,
    #ffdeae28 19px,
    transparent 20px 30px
  );
}
.cover em {
  font: italic clamp(78px, 10vw, 138px) Georgia;
  color: var(--tint);
}
.cover strong {
  font-size: 28px;
  letter-spacing: 0.25em;
}
.cover small {
  letter-spacing: 0.4em;
}
footer {
  border-top: 1px solid #ffffff30;
  padding-top: 6px;
}
footer small {
  letter-spacing: 0.2em;
}
.zoom {
  width: 100vw;
  height: 100dvh;
  overflow: auto;
  text-align: center;
}
.zoom img.fullSize {
  max-width: none;
  max-height: none;
}
.zoomControls {
  position: sticky;
  top: 6px;
  left: 0;
  display: flex;
  justify-content: center;
  gap: 10px;
}
.zoom button {
  margin: 4px;
  background: #162038;
  border-radius: 24px;
}
.zoom img {
  display: block;
  margin: auto;
  max-width: 98vw;
  max-height: calc(100dvh - 60px);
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
    height: 320px;
  }
  .count {
    font-size: clamp(32px, 10vw, 52px);
    gap: 4vw;
  }
  .text {
    padding-bottom: 62px;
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
.letter {
  width: min(94vw, 640px);
  max-height: 90dvh;
  overflow: auto;
  border-radius: 20px;
  background: #142139;
  color: #f3f1eb;
  border: 1px solid #ffe0a840;
}
.paper {
  padding: clamp(20px, 5vw, 46px);
  background: radial-gradient(
    ellipse 85% 260px at 90% 0%,
    #51506b99,
    transparent
  );
  font-size: 16px;
  line-height: 1.92;
}
.dismiss {
  position: sticky;
  top: 10px;
  float: right;
  background: #152139;
  border-radius: 50%;
  line-height: 1;
  padding: 12px;
}
.letter .date {
  font-size: 12px;
  color: #f2d6a8;
  letter-spacing: 0.12em;
  padding-top: 5px;
}
.letter h2 {
  font:
    600 clamp(21px, 4.7vw, 30px)/1.5 'Songti TC',
    serif;
  margin: 20px 0;
}
.letter h3,
.letter .blessing {
  color: #ffe0a8;
  font-size: 17px;
  margin: 28px 0 12px;
  text-wrap: balance;
}
.letter p {
  margin: 14px 0;
  color: #eef0f6;
}
.names {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px 2px;
  background: #ffffff09;
  border-block: 1px solid #ffe1ad30;
  padding: 15px 0;
  text-align: center;
  font-size: 15px;
}
.names span {
  white-space: nowrap;
}
.signature {
  text-align: right;
  letter-spacing: 0.12em;
}
.finish {
  display: block;
  margin: 26px auto 0;
  border: 1px solid #ffe1ad55;
  border-radius: 30px;
  font-size: 14px;
  padding: 6px 20px;
}
@media (max-width: 480px) {
  .names {
    grid-template-columns: repeat(3, 1fr);
    font-size: 14px;
  }
  .paper {
    font-size: 15px;
  }
}
</style>
