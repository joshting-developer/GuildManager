<script>
// Kept across instances so switching modes or pages can't replay the last ending.
let lastEnding = null;
let lastWinterShow = null;
</script>

<script setup>
// 轉盤玩法。玩法元件共同介面見 modes.js。
import { inject, computed, onUnmounted, ref, watch } from 'vue';
import { WHEEL_ENDINGS, WHEEL_SPIN_MS, planWheel, sliceAt, wheelEase } from '../../domain/lottery-wheel.js';
import { selectWinterShow, winterShows } from '../../domain/winter-show.js';
import SleighShow from './SleighShow.vue';
import { wheelLine } from '../../domain/lottery-commentary.js';

const props = defineProps({ names: { type: Array, default: () => [] }, live: Boolean });
const emit = defineEmits(['say']);

// SVG geometry (viewBox units): the pointer hangs from the top, its tip just inside the rim.
const CX = 500,
  CY = 530,
  RADIUS = 430,
  TIP = 380,
  BASE_Y = 20;
const christmas = inject('christmas', null);
const winterColors = ['#215945', '#f4e8cb', '#942f36', '#d9ad61', '#174d41', '#fff5de', '#88323b', '#e4bd78'];
const COLORS = [
  '#bfdbfe',
  '#fde68a',
  '#bbf7d0',
  '#fecaca',
  '#ddd6fe',
  '#fbcfe8',
  '#a5f3fc',
  '#fed7aa',
];

function winterColor(index) {
  return index > 0 && index === props.names.length - 1 && index % winterColors.length === 0
    ? winterColors[2]
    : winterColors[index % winterColors.length];
}

const phase = ref('idle');
const flourish = ref('');
const deliveryAngle = ref(0);
const cues = {
  ready: '雪橇到站，聖誕老人來拉轉盤！',
  spin: '麋鹿起跑，金色緞帶拉起來！',
  slow: '聽！麋鹿的鈴聲越來越近了。',
  portal: '極光打開了一條通往北極的捷徑！',
  bowling: '雪人瞄準了……全倒！',
  slip: '湖面結冰，轉盤又滑了一段！',
  break: '金色指針飛走了，快送一支新的！',
  swap: '精靈把兩張禮物吊牌掛反了！',
  grow: '雪球越滾越大，占滿了轉盤！',
};
function announce(key, options) {
  if (!christmas?.value) return emit('say', wheelLine(key, options));
  phase.value = options?.winner && !cues[key] ? 'win'
    : ['ready', 'spin', 'slow', 'stop'].includes(key) ? key : 'twist';
  emit('say', cues[key] ?? `聖誕快遞抵達！恭喜 ${options.winner}！`);
}

const wheelGroup = ref(null),
  pointerPath = ref(null),
  pointerGroup = ref(null);
const landed = ref(-1),
  lost = ref(-1),
  winnerSlice = ref(-1),
  shaking = ref(false),
  zoom = ref(false),
  bubble = ref(''),
  swapped = ref(null),
  ghosts = ref([]),
  flying = ref([]),
  grow = ref(null);
let rotation = 0,
  frame = 0,
  timers = [],
  disposed = false;

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const point = (angle, radius) => {
  const rad = (angle * Math.PI) / 180;
  return [CX + radius * Math.sin(rad), CY - radius * Math.cos(rad)];
};

const slices = computed(() => {
  const count = props.names.length;
  if (!count) return [];
  const base = 360 / count;
  // Size labels to the slice's width at the label radius, so small rosters get big names.
  const fontSize = Math.max(14, Math.min(52, ((2 * Math.PI * RADIUS * 0.6) / count) * 0.8));
  const maxChars = Math.max(2, Math.floor((RADIUS * 0.72) / fontSize));
  // While a slice grows the others share what is left, in order, clockwise from its far edge.
  const others = grow.value && (360 - 2 * grow.value.half) / (count - 1);
  const span = (index) => {
    if (!grow.value) return [index * base, base];
    const { index: big, half } = grow.value;
    const middle = big * base + base / 2;
    if (index === big) return [middle - half, 2 * half];
    return [middle + half + (((index - big + count) % count) - 1) * others, others];
  };
  const shown = (index) => {
    const [a, b] = swapped.value || [];
    return props.names[index === a ? b : index === b ? a : index];
  };
  return props.names.map((name, index) => {
    const [start, size] = span(index);
    const end = start + size,
      middle = start + size / 2;
    const [x1, y1] = point(start, RADIUS),
      [x2, y2] = point(end, RADIUS);
    const path =
      count === 1
        ? `M${CX - RADIUS},${CY}a${RADIUS},${RADIUS} 0 1,0 ${RADIUS * 2},0a${RADIUS},${RADIUS} 0 1,0 ${-RADIUS * 2},0`
        : `M${CX},${CY}L${x1},${y1}A${RADIUS},${RADIUS} 0 ${size > 180 ? 1 : 0},1 ${x2},${y2}Z`;
    // Labels run along the radius; the left half is flipped so nothing reads upside down.
    const flip = middle > 180 ? 180 : 0;
    const [tx, ty] = point(middle, RADIUS * 0.6);
    return {
      name,
      path,
      // Avoid the last slice matching the first one it touches.
      color:
        COLORS[(index === count - 1 && index % COLORS.length === 0 ? 3 : index) % COLORS.length],
      label: shown(index).length > maxChars ? `${shown(index).slice(0, maxChars - 1)}…` : shown(index),
      textTransform: `rotate(${middle - 90 + flip} ${tx} ${ty})`,
      tx,
      ty,
      fontSize: Math.max(10, fontSize * Math.min(1.25, size / base)),
    };
  });
});

function setRotation(value) {
  rotation = value;
  wheelGroup.value?.setAttribute('transform', `rotate(${value} ${CX} ${CY})`);
}
function setPointer(tipAngle, tipRadius, bendAmount = 0) {
  const [tx, ty] = point(tipAngle, tipRadius);
  // The control point drops toward the centre as the pointer bends, giving a noodle curve.
  const controlY = BASE_Y + (TIP - BASE_Y) * 0.25 + bendAmount * 260;
  pointerPath.value?.setAttribute('d', `M${CX},${BASE_Y} Q${CX},${controlY} ${tx},${ty}`);
}
function setTilt(degrees) {
  setPointerGroup(`rotate(${degrees} ${CX} ${BASE_Y})`);
}
function setPointerGroup(transform, opacity = 1) {
  pointerGroup.value?.setAttribute('transform', transform);
  pointerGroup.value?.setAttribute('opacity', String(opacity));
}
function reset() {
  phase.value = 'idle';
  cancelAnimationFrame(frame);
  timers.forEach(clearTimeout);
  timers = [];
  landed.value = lost.value = winnerSlice.value = -1;
  shaking.value = zoom.value = false;
  bubble.value = '';
  swapped.value = grow.value = null;
  ghosts.value = [];
  flying.value = [];
  setRotation(0);
  setPointer(0, TIP);
  setTilt(0);
}
const wait = (ms) =>
  new Promise((resolve) => {
    const id = setTimeout(() => {
      timers = timers.filter((value) => value !== id);
      if (!disposed) resolve();
    }, ms);
    timers.push(id);
  });
function animate(duration, step) {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = (now) => {
      if (disposed) return;
      const progress = Math.min(1, (now - start) / duration);
      step(progress, now);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else resolve();
    };
    frame = requestAnimationFrame(tick);
  });
}
// Elastic overshoot so the stretching / bending pointer looks springy.
const springy = (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p) * Math.cos(p * Math.PI * 3));

async function play(winnerIndex, ending) {
  reset();
  const count = props.names.length;
  const show = christmas?.value ? ending || selectWinterShow(count, lastWinterShow) : null;
  const winterShow = show === 'portal' || show === 'bowling' ? show : null;
  // The portal and bowling ball supply their own approach to the saved winner.
  const plan = planWheel(count, winnerIndex, Math.random, {
    ending: winterShow ? 'normal' : show || ending, avoid: lastEnding,
  });
  const approach = winterShow ? plan.rotation - (winterShow === 'portal' ? 540 : 450) : plan.stopRotation;
  flourish.value = show || plan.ending;
  deliveryAngle.value = plan.pointerAngle;
  if (!ending) {
    if (show) lastWinterShow = show;
    else lastEnding = plan.ending;
  }
  const fast = reduceMotion();
  const winner = props.names[winnerIndex],
    decoy = props.names[plan.decoy];
  // Hold still briefly after entering full screen so the eye can settle before it moves.
  announce('ready');
  await wait(fast ? 300 : 1200);
  announce('spin');
  let lastSlice = sliceAt(count, 0),
    tilt = 0,
    lastAngle = 0,
    saidSlow = false;
  await animate(fast ? 2500 : WHEEL_SPIN_MS, (progress) => {
    const angle = approach * wheelEase(progress);
    setRotation(angle);
    const speed = angle - lastAngle;
    lastAngle = angle;
    // Pegs flick the pointer each time a slice passes once the wheel is slow enough to see it.
    const current = sliceAt(count, angle);
    if (current !== lastSlice && speed < 9 && !fast)
      tilt = Math.min(18, 6 + 14 / Math.max(speed, 1));
    lastSlice = current;
    tilt *= 0.82;
    setTilt(tilt);
    if (!saidSlow && progress > 0.55) {
      saidSlow = true;
      announce('slow');
    }
    if (progress > 0.82 && !fast) zoom.value = true;
  });
  setTilt(0);
  if (!christmas?.value) {
    landed.value = plan.decoy;
    announce('stop', { decoy });
    await wait(fast ? 500 : 1100);
  }

  const reveal = (key) => {
    bubble.value = '';
    if (plan.decoy !== winnerIndex) lost.value = plan.ending === 'swap' ? winnerIndex : plan.decoy;
    landed.value = -1;
    winnerSlice.value = plan.winnerSlot;
    announce(key, { winner });
  };
  const jolt = (mark) => {
    if (!fast) {
      shaking.value = true;
      wait(500).then(() => (shaking.value = false));
    }
    if (mark && !christmas?.value) bubble.value = mark;
  };

  if (winterShow) {
    announce(winterShow);
    const portal = winterShow === 'portal';
    await animate(fast ? 200 : 3200, (progress) => {
      // Accelerate inside the portal, or just after the snowball hits the pins.
      const t = Math.max(0, Math.min(1, (progress - (portal ? .12 : .45)) / (portal ? .78 : .55)));
      const travel = portal ? t*t*(3-2*t) : 1-(1-t)**3;
      setRotation(approach + (plan.rotation - approach) * travel);
      setTilt(portal ? 0 : Math.sin(t * Math.PI * 10) * 26 * (1-t));
    });
    setRotation(plan.rotation);
    setTilt(0);
    reveal('winterWin');
  } else if (plan.ending === 'normal') {
    reveal('normal');
  } else if (plan.ending === 'fake') {
    // Every cue of a twist, then nothing changes: "!?" no longer gives the result away.
    jolt('!?');
    announce('fake');
    await animate(fast ? 300 : 1400, (p) => setTilt(Math.sin(p * Math.PI * 12) * 9 * (1 - p)));
    setTilt(0);
    await wait(fast ? 200 : 500);
    reveal('fakeWin');
  } else if (plan.ending === 'slip') {
    announce('slip', { winner, decoy });
    await wait(fast ? 200 : 600);
    let lastSlice = sliceAt(count, plan.stopRotation);
    await animate(fast ? 300 : 1100, (p) => {
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const angle = plan.stopRotation + (plan.rotation - plan.stopRotation) * eased;
      setRotation(angle);
      const current = sliceAt(count, angle);
      setTilt(current !== lastSlice ? 14 : 0);
      lastSlice = current;
    });
    setRotation(plan.rotation);
    setTilt(0);
    reveal('slipWin');
  } else if (plan.ending === 'break') {
    jolt('!?');
    announce('break', { winner, decoy });
    await wait(fast ? 200 : 500);
    // The old pointer drops off the top; a new one falls in over the winner, anywhere.
    await animate(fast ? 300 : 800, (p) =>
      setPointerGroup(
        `translate(${p * 70} ${p * p * 700}) rotate(${p * 95} ${CX} ${BASE_Y})`,
        1 - p,
      ),
    );
    setPointer(0, TIP);
    await wait(fast ? 100 : 400);
    await animate(fast ? 300 : 900, (p) => {
      const drop = (1 - springy(p)) * 320;
      setPointerGroup(
        `rotate(${plan.pointerAngle} ${CX} ${CY}) translate(0 ${-drop})`,
        Math.min(1, p * 2),
      );
    });
    setPointerGroup(`rotate(${plan.pointerAngle} ${CX} ${CY})`);
    reveal('breakWin');
  } else if (plan.ending === 'swap') {
    jolt('!?');
    announce('swap', { winner, decoy });
    await wait(fast ? 200 : 700);
    // Both names lift off and pass each other in a curve across the wheel.
    const spot = (index) => point(index * plan.slice + plan.slice / 2 + plan.rotation, RADIUS * 0.6);
    const [ax, ay] = spot(plan.decoy),
      [bx, by] = spot(winnerIndex);
    const length = Math.hypot(bx - ax, by - ay) || 1,
      size = Math.max(36, slices.value[0].fontSize);
    const labels = [slices.value[plan.decoy].label, slices.value[winnerIndex].label];
    flying.value = [plan.decoy, winnerIndex];
    await animate(fast ? 300 : 1400, (p) => {
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const lift = Math.sin(p * Math.PI) * 120;
      const nx = ((by - ay) / length) * lift,
        ny = ((ax - bx) / length) * lift;
      ghosts.value = [
        { label: labels[0], x: ax + (bx - ax) * e + nx, y: ay + (by - ay) * e + ny, size },
        { label: labels[1], x: bx + (ax - bx) * e - nx, y: by + (ay - by) * e - ny, size },
      ];
    });
    swapped.value = [plan.decoy, winnerIndex];
    ghosts.value = [];
    flying.value = [];
    reveal('swapWin');
  } else if (plan.ending === 'grow') {
    jolt('?!');
    announce('grow', { winner, decoy });
    await wait(fast ? 200 : 700);
    const from = plan.slice / 2;
    await animate(fast ? 300 : 1500, (p) => {
      const half = from + (plan.growHalf - from) * springy(p);
      grow.value = { index: winnerIndex, half: Math.min(175, half) };
    });
    grow.value = { index: winnerIndex, half: plan.growHalf };
    reveal('growWin');
  } else {
    jolt(plan.ending === 'extend' ? '!?' : '?!');
    announce(plan.ending, { winner, decoy });
    await wait(fast ? 300 : 700);
    if (plan.ending === 'extend') {
      // Stretch from the top, through the centre, to the slice on the far side.
      await animate(fast ? 300 : 1000, (p) => {
        const length = TIP + springy(p) * TIP * 2;
        // Past the centre the tip continues on the opposite side of the circle.
        setPointer(length > TIP * 2 ? 180 : 0, Math.abs(length - TIP * 2) || 1);
      });
      setPointer(180, TIP);
    } else {
      await animate(fast ? 300 : 1200, (p) => {
        const k = springy(p);
        setPointer(plan.pointerAngle * k, TIP, Math.min(1, Math.abs(k)));
      });
      setPointer(plan.pointerAngle, TIP, 1);
    }
    reveal(plan.ending === 'extend' ? 'extendWin' : 'bendWin');
  }
  await wait(fast ? 600 : 1400);
  zoom.value = false;
  return { ending: winterShow || plan.ending, decoy };
}

watch(
  () => props.names.join('\n'),
  () => reset(),
);
onUnmounted(() => {
  disposed = true;
  cancelAnimationFrame(frame);
  timers.forEach(clearTimeout);
});
defineExpose({ play });

// 本機預覽：只在 vite dev 顯示，不呼叫後端、不消耗獎品。
const PREVIEW_LABELS = {
  portal: '極光傳送門', bowling: '雪人保齡球',
  normal: '正常', fake: '虛驚一場', extend: '指針變長', bend: '指針彎曲',
  slip: '轉盤滑動', break: '指針斷掉', swap: '格子交換', grow: '格子放大',
};
const previewEndings = computed(() => {
  if (!import.meta.env.DEV) return [];
  return christmas?.value ? winterShows.map(key => ({ key })) : WHEEL_ENDINGS;
});
const previewing = ref(false);
async function preview(key) {
  if (previewing.value || !props.names.length) return;
  previewing.value = true;
  await play(Math.floor(Math.random() * props.names.length), key);
  previewing.value = false;
}
</script>

<template>
  <div v-if="previewEndings.length && names.length && !live" class="wheel-preview">
    <button
      v-for="item in previewEndings"
      :key="item.key"
      type="button"
      :disabled="previewing"
      @click="preview(item.key)"
    >
      {{ PREVIEW_LABELS[item.key] }}
    </button>
  </div>
  <div class="wheel-wrap" :class="{ 'wheel-live': live, 'wheel-shake': shaking }">
    <p v-if="!names.length" class="wheel-empty">尚無參加人員</p>
    <svg
      v-else
      class="wheel-svg"
      :class="{ 'wheel-zoom': zoom }"
      :viewBox="christmas ? '-60 -185 1120 1210' : '0 0 1000 1000'"
      role="img"
      :aria-label="`抽獎轉盤，共 ${names.length} 人`"
    >
      <defs>
        <linearGradient id="wheel-gold" x1="0" x2=".3" y2="1">
          <stop stop-color="#fff5c5"/><stop offset=".22" stop-color="#eeb654"/>
          <stop offset=".48" stop-color="#a96524"/><stop offset=".76" stop-color="#ffe6a1"/>
          <stop offset="1" stop-color="#b67829"/>
        </linearGradient>
        <radialGradient id="wheel-face">
          <stop stop-color="#351606" stop-opacity=".27"/>
          <stop offset=".44" stop-color="#ffe6a4" stop-opacity=".04"/>
          <stop offset=".88" stop-color="#fff9e5" stop-opacity=".08"/>
          <stop offset="1" stop-color="#482809" stop-opacity=".30"/>
        </radialGradient>
        <radialGradient id="bulb-glow">
          <stop stop-color="#fffde5"/><stop offset=".36" stop-color="#ffe08c"/>
          <stop offset="1" stop-color="#ffb346" stop-opacity="0"/>
        </radialGradient>
        <marker
          id="wheel-arrow"
          viewBox="0 0 10 10"
          refX="6"
          refY="5"
          markerWidth="4"
          markerHeight="4"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 z" :fill="christmas ? '#ffd472' : '#b91c1c'" />
        </marker>
        <filter id="wheel-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g :class="{ 'through-portal': phase === 'twist' && flourish === 'portal' }">
      <circle :cx="CX" :cy="CY" :r="RADIUS + 14" fill="#1e293b" />
      <g v-if="christmas" aria-hidden="true" pointer-events="none">
        <circle cx="500" cy="542" r="468" fill="#512c16"/>
        <circle cx="500" cy="530" r="468" fill="url(#wheel-gold)"/>
        <circle cx="500" cy="530" r="456" fill="#10352e" stroke="#592e12" stroke-width="3"/>
        <circle cx="500" cy="530" r="430" fill="#ffe0a4" stroke="url(#wheel-gold)" stroke-width="9"/>
        <g v-for="i in 48" :key="i" :transform="`rotate(${i * 7.5} 500 530)`">
          <circle cx="500" cy="85" r="17" fill="url(#bulb-glow)" class="lamp" :style="{animationDelay: -i*.12+'s'}"/>
          <circle cx="500" cy="85" r="5" fill="#fffbce"/>
          <path d="M526 83l4-5 4 5-4 5Z" fill="#dfb467"/>
        </g>
      </g>
      <g ref="wheelGroup">
        <g
          v-for="(slice, index) in slices"
          :key="`${slice.name}-${index}`"
          :class="{
            'slice-landed': index === landed,
            'slice-lost': index === lost,
            'slice-winner': index === winnerSlice,
          }"
        >
          <path
            :d="slice.path"
            :fill="index === lost ? '#cbd5e1' : christmas ? winterColor(index) : slice.color"
            :stroke="christmas ? '#eac478' : '#fff'"
            stroke-width="2"
            :filter="index === winnerSlice ? 'url(#wheel-glow)' : undefined"
          />
          <text
            :x="slice.tx"
            :y="slice.ty"
            :transform="slice.textTransform"
            :font-size="slice.fontSize"
            text-anchor="middle"
            dominant-baseline="central"
            class="slice-label"
            :style="christmas && index !== lost ? { fill: index % 2 ? '#162d26' : '#fff6de' } : null"
            :opacity="flying.includes(index) ? 0 : 1"
          >
            {{ slice.label }}
          </text>
        </g>
      </g>
      <g v-if="christmas" pointer-events="none" aria-hidden="true">
        <circle cx="500" cy="530" r="429" fill="url(#wheel-face)"/>
        <circle cx="500" cy="538" r="66" fill="#402415" opacity=".65"/>
        <circle cx="500" cy="530" r="65" fill="url(#wheel-gold)"/>
        <circle cx="500" cy="530" r="54" fill="#124235" stroke="#754817" stroke-width="3"/>
        <path :transform="`translate(${CX} ${CY})`" d="M0 -40L10 -13L39 -12L16 6L24 33L0 17L-24 33L-16 6L-39 -12L-10 -13Z" fill="#ffdf85"/>
      </g>
      <circle v-else :cx="CX" :cy="CY" r="46" fill="#fff" stroke="#1e293b" stroke-width="8" />
      <g ref="pointerGroup">
        <path
          ref="pointerPath"
          :d="`M${CX},${BASE_Y} Q${CX},${BASE_Y + (TIP - BASE_Y) * 0.25} ${CX},${CY - TIP}`"
          class="wheel-pointer"
          marker-end="url(#wheel-arrow)"
        />
        <circle :cx="CX" :cy="BASE_Y" r="16" :fill="christmas ? '#ffd472' : '#b91c1c'" />
      </g>
      <text
        v-for="ghost in ghosts"
        :key="ghost.label"
        :x="ghost.x"
        :y="ghost.y"
        :font-size="ghost.size"
        text-anchor="middle"
        dominant-baseline="central"
        class="slice-ghost"
      >
        {{ ghost.label }}
      </text>
      </g>
      <SleighShow v-if="christmas" :phase="phase" :ending="flourish" :angle="deliveryAngle"/>
      <text v-if="bubble" :x="CX + 70" y="70" class="wheel-bubble">{{ bubble }}</text>
    </svg>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .through-portal {transform-origin:500px 530px;animation:warp 3.2s ease-in-out both}
  .lamp {animation:twinkle 1.44s ease-in-out infinite alternate}
}
@keyframes warp {
  0%,12%,100% {transform:translate(0,0) scale(1)}
  42% {transform:translate(-310px,-70px) scale(.03);opacity:0}
  56% {transform:translate(310px,70px) scale(.03);opacity:0}
  84% {transform:scale(1.04);opacity:1}
}
@keyframes twinkle {0%,25%{opacity:.12} 70%,100%{opacity:1}}

.wheel-preview {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-bottom: 12px;
}
.wheel-preview button {
  padding: 6px 12px;
  border: 1px solid var(--color-border, #cbd5e1);
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
}
.wheel-preview button:disabled {
  opacity: 0.5;
  cursor: wait;
}
.wheel-wrap {
  display: flex;
  justify-content: center;
}
.wheel-empty {
  padding: 24px 0;
  color: var(--color-text-muted);
}
.wheel-svg {
  width: min(100%, 560px);
  height: auto;
  overflow: visible;
  transition: transform 0.9s ease;
}
.wheel-live .wheel-svg {
  width: min(100%, calc(100vh - 210px));
}
.wheel-zoom {
  transform: scale(1.06);
}
.slice-label {
  fill: #0f172a;
  font-weight: 700;
  pointer-events: none;
}
.slice-landed path {
  stroke: #1d4ed8;
  stroke-width: 8;
}
.slice-winner path {
  stroke: #f59e0b;
  stroke-width: 10;
  animation: wheel-pulse 0.8s ease-in-out infinite alternate;
}
.slice-lost .slice-label {
  fill: #64748b;
}
.wheel-pointer {
  fill: none;
  stroke: #b91c1c;
  stroke-width: 18;
  stroke-linecap: round;
}
.slice-ghost {
  fill: #0f172a;
  font-weight: 800;
  stroke: #fff;
  stroke-width: 10;
  paint-order: stroke;
  pointer-events: none;
}
.wheel-bubble {
  transform-box: fill-box;
  transform-origin: center;
  fill: #b91c1c;
  font-size: 90px;
  font-weight: 800;
  animation: wheel-pop 0.4s ease-out both;
}
.wheel-shake {
  animation: wheel-shake 0.5s ease-in-out;
}
@keyframes wheel-pulse {
  from {
    opacity: 1;
  }
  to {
    opacity: 0.75;
  }
}
@keyframes wheel-pop {
  from {
    transform: scale(0.2);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}
@keyframes wheel-shake {
  0%,
  100% {
    transform: translate(0, 0);
  }
  20% {
    transform: translate(-12px, 4px);
  }
  40% {
    transform: translate(10px, -6px);
  }
  60% {
    transform: translate(-8px, 6px);
  }
  80% {
    transform: translate(6px, -2px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .wheel-svg,
  .slice-winner path,
  .wheel-bubble {
    transition: none;
    animation: none;
  }
}
</style>
