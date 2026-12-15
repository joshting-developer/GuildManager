<script setup>
import { ref } from 'vue';

const stories = {
  gift: '禮物盒跳出橘貓，聖誕老人追著牠跑',
  rally: '聖誕老人騎麋鹿喊幫戰集合，才想起要確認星期幾',
};
const active = defineModel('active');
const scene = ref('');
let previous = '';
let knocks = 0;
let last = -Infinity;

function knock() {
  if (active.value) return;
  const now = performance.now();
  knocks = now - last < 750 ? knocks + 1 : 1;
  last = now;
  if (knocks < 3) return;
  knocks = 0;
  const choices = Object.keys(stories).filter(key => key !== previous);
  previous = choices[Math.floor(Math.random() * choices.length)];
  active.value = 'cabin';
  scene.value = previous;
}
function finish() {
  scene.value = '';
  active.value = '';
}
</script>

<template>
  <div class="cabin-scene">
    <span :key="scene" class="roof" :class="{ falling: scene }" aria-hidden="true"></span>
    <button type="button" aria-label="敲敲小屋" @click="knock"></button>
    <div v-if="scene" class="show" :class="scene" role="img" :aria-label="stories[scene]"
      @animationend.self="finish" @animationcancel.self="finish">
      <template v-if="scene === 'gift'">
        <i class="chaser"></i><i class="box"></i><i class="cat"></i>
      </template>
      <template v-else>
        <span class="beacon"></span><i class="rider"></i>
        <b class="call">幫戰集合！</b><b class="oops">今天星期幾？</b>
      </template>
    </div>
  </div>
</template>

<style scoped>
.cabin-scene {
  position:absolute; right:1%; bottom:0; width:min(34%,245px); aspect-ratio:94/52;
  background:url('../winter/cabin.png') center bottom / contain no-repeat;
  image-rendering:pixelated; pointer-events:none;
}
.roof {
  position:absolute; inset:0;
  background:url('../winter/roof-snow.svg') center / contain no-repeat;
}
.roof.falling {opacity:0}
@media(prefers-reduced-motion:no-preference) {
  .roof {animation: collect 12s steps(12) both}
  .roof.falling {animation: slide .85s ease-in both}
}
@keyframes collect {
  from {opacity:0; transform:translateY(5%)}
  to {opacity:1; transform:none}
}
@keyframes slide {
  0% {opacity:1}
  12% {transform:translateX(-1%)}
  24% {transform:translateX(1%)}
  35% {opacity:1;transform:none}
  100% {opacity:0;transform:translateY(40%)}
}
button {
  appearance:none; background:transparent; border:0; padding:0; position:absolute;
  inset:15% 14% 6% 44%; pointer-events:auto; cursor:pointer; touch-action:manipulation;
}
button:focus-visible {outline:2px solid currentColor}
.show {
  --duration: 3.6s;
  position:absolute; inset:0 0 0 -70%; overflow:hidden;
  animation: curtain var(--duration) linear both;
}
.show > * {position:absolute; animation-duration:var(--duration); animation-fill-mode:both}
i {
  width:26%; aspect-ratio:1; bottom:3%; left:61%;
  background:url('../winter/stories.png') no-repeat var(--frame,0%) center / 800% 100%;
}
@keyframes curtain {0%,100% {opacity:0} 6%,92% {opacity:1}}
.chaser {animation-name:chase}
.box {--frame:14.2857%; width:20%; left:48%; animation-name:pop}
.cat {--frame:28.5714%; width:22%; left:47%; animation-name:escape}
@keyframes chase {
  0% {transform:translateX(35%) scale(.4)}
  20%,42% {transform:none}
  49% {transform:translate(30%,-28%) rotate(18deg)}
  56% {transform:translateX(25%)}
  68% {transform:translate(-40%,-16%)}
  77% {transform:translateX(-100%)}
  86% {transform:translate(-190%,-16%)}
  100% {transform:translateX(-300%)}
}
@keyframes pop {
  0% {transform:translate(70%,-20%) scale(.3)}
  20%,30% {transform:none}
  33%,39% {transform:rotate(-14deg)}
  36%,42% {transform:rotate(14deg)}
  50%,100% {transform:scale(1.3,.15);opacity:0}
}
@keyframes escape {
  0%,42% {transform:scale(0)}
  53% {transform:translate(-10%,-57%)}
  63% {transform:translateX(-55%)}
  71% {transform:translate(-130%,-30%)}
  82%,100% {transform:translateX(-300%)}
}
.rally {--duration:4.8s}
.beacon {top:14%; left:76%; width:6%; aspect-ratio:1; background:#ff4545; box-shadow:0 0 9px 3px red; animation-name:signal}
@keyframes signal {0%,14%,30%,100% {opacity:0} 8%,22% {opacity:1}}
.rider {--frame:42.8571%; width:28%; left:32%; animation-name:ride}
@keyframes ride {
  0%,10% {transform:translateX(95%) scale(-.35,.35)}
  25% {transform:translate(60%,-5%) scaleX(-1)}
  42% {transform:translateX(-15%) scaleX(-1)}
  49% {transform:translateX(-23%) scaleX(-1) rotate(-10deg)}
  55%,83% {transform:none}
  100% {transform:translateX(96%) scale(.45)}
}
b {
  font:800 clamp(16px, 2vw, 21px)/1.3 system-ui; color:#101c30;
  background:white; border:2px solid #162338; padding:3px 8px; top:1%; left:1%;
  border-radius:6px; box-shadow:0 2px 0 #162338; white-space:nowrap;
}
.call {animation-name:call}
.oops {animation-name:oops}
@keyframes call {0%,13%,47%,100% {opacity:0} 17%,44% {opacity:1}}
@keyframes oops {0%,52%,91%,100% {opacity:0} 56%,87% {opacity:1}}
@media(max-width:960px) {
  .cabin-scene {width:min(31%,160px);bottom:auto;top:14px}
}
@media(max-width:680px) {
  .show {left:-40%}
  b {font-size:14px; padding:1px 4px}
  .beacon {left:71%}
}
@media(max-width:520px) {
  .cabin-scene {width:min(32%,106px);top:28px}
  button {
    inset:50% auto auto 65%;
    width:max(44px,42%);
    height:max(44px,79%);
    transform:translate(-50%,-50%);
  }
  .show {top:-14%}
  .rally {top:-17px}
  .beacon {top:calc(14% + 8px)}
  b {font-size:clamp(12px,3.5vw,14px);padding:0 2px}
}
@media(prefers-reduced-motion:reduce) {
  .show {--duration:2s}
  .show > * {animation:none}
  .box,.call,.beacon {display:none}
}
</style>
