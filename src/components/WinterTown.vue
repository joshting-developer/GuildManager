<script setup>
import { ref } from 'vue';

const lit = ref(0);
const posts = [21, 43, 73];
function light(index) {
  if (lit.value === posts.length) return;
  lit.value = index === lit.value ? index + 1 : index === 0 ? 1 : 0;
}
</script>

<template>
  <div class="winter-town">
    <button v-for="(left, i) in posts" :key="left" type="button"
      :style="{left: left + '%'}" :aria-label="'小鎮路燈 ' + (i + 1)"
      :aria-pressed="i < lit" @click="light(i)">
      <span></span>
    </button>
    <img v-if="lit === posts.length" src="../winter/sleigh.png" alt="聖誕雪橇飛過小鎮"
      @animationend="lit = 0" @animationcancel="lit = 0" />
  </div>
</template>

<style scoped>
.winter-town {
  position:relative; overflow:hidden; width:100%; aspect-ratio:360/74;
  background:url('../winter/town.png') center bottom / 100% 100% no-repeat;
  image-rendering:pixelated; margin-top:8px;
}
.winter-town::before {
  content:''; position:absolute; inset:0; pointer-events:none;
  background:url('../winter/pine-snow.svg') center / 100% 100% no-repeat;
}
@media(prefers-reduced-motion:no-preference) {
  .winter-town::before {animation: frost 16s steps(16) both}
}
@keyframes frost {
  from {opacity:0}
  to {opacity:1}
}
button {appearance:none; background:transparent; border:0; padding:0;
  position:absolute; bottom:7%; transform:translateX(-50%); width:44px; height:max(44px,44%);
  display:flex; align-items:end; justify-content:center; cursor:pointer; touch-action:manipulation;
}
button:focus-visible {outline:2px solid #3474d5; outline-offset:-2px}
span {position:relative; display:block; height:72%; width:10%; background:#263048; border-bottom:4px solid #935333}
span::before,span::after {content:''; position:absolute; left:50%; transform:translateX(-50%)}
span::before {
  width:20px;height:10px;bottom:100%;background:#28344c;
  clip-path:polygon(40% 0,60% 0,60% 30%,80% 30%,80% 60%,100% 60%,100% 100%,0 100%,0 60%,20% 60%,20% 30%,40% 30%);
}
span::after {width:15px;height:17px;top:0;border:3px solid #263048;background:#708caa}
[aria-pressed=true] span::after {background:#fff9aa;border-color:#b76621;box-shadow:0 0 12px 6px #ffbe40}
img {position:absolute; width:20%; top:1%; pointer-events:none;animation:crossing 4s linear both}
@keyframes crossing {
  from {transform:translate(-100%,25%)}
  50% {transform:translate(200%,0)}
  to {transform:translate(500%,25%)}
}
@media(prefers-reduced-motion:reduce) {
  img {animation:rest 2s both}
  @keyframes rest {from,to {transform:translateX(200%)}}
}
</style>
