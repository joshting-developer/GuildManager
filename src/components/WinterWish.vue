<script setup>
import { onMounted, ref } from 'vue';

const emit = defineEmits(['finish']);
const sky = ref(null);
onMounted(() => sky.value.showModal());
function finish() {
  sky.value.close();
  emit('finish');
}
</script>

<template>
  <dialog ref="sky" aria-label="劍映梨花♛聖誕祝福" @click="finish" @cancel.prevent="finish"
    @animationend.self="finish">
    <div class="stars" aria-hidden="true"></div>
    <div class="meteor early" aria-hidden="true"></div>
    <div class="meteor" aria-hidden="true"></div>
    <div class="meteor late" aria-hidden="true"></div>
    <div class="moon" aria-hidden="true"></div>
    <img class="flight" src="../winter/sleigh.png" alt="聖誕老人駕著麋鹿雪橇飛過夜空" />
    <div class="wish"><p>劍映梨花♛全體管理</p><strong>祝大家聖誕快樂</strong></div>
    <div class="valley" aria-hidden="true"></div>
    <button type="button" aria-label="關閉聖誕祝福" autofocus>×</button>
  </dialog>
</template>

<style scoped>
dialog {
  position:fixed; inset:0; width:100%; height:100%; max-width:none; max-height:none;
  margin:0; border:0; padding:0; overflow:hidden; color:#fff8df; cursor:pointer;
  background:radial-gradient(ellipse at 50% 110%,#7d91be 0%,transparent 52%),
    linear-gradient(#070e25,#112a49 48%,#365976 80%,#abcfe2);
  animation:night 15s linear both;
}
dialog::backdrop {background:#071326bb}
:global(html:has(dialog[aria-label="劍映梨花♛聖誕祝福"][open])) {overflow:hidden}
dialog > * {position:absolute}
.stars {
  inset:0; opacity:.75;
  background:radial-gradient(circle,#fff 1px,transparent 1.5px) 0 0/139px 103px,
    radial-gradient(circle,#b3dcff 1px,transparent 1.4px) 34px 18px/91px 157px,
    radial-gradient(circle,#ffecba 1px,transparent 2px) 11px 22px/223px 167px;
  animation:twinkle 3s ease-in-out alternate 5;
}
.meteor {
  left:70%; top:8%; width:16vw; height:2px; opacity:0;
  background:linear-gradient(90deg,#fff8d8,transparent);
  animation:shoot 1.5s 9s ease-out both;
}
.meteor.early {left:48%;top:5%;width:12vw;animation-delay:3.8s;animation-duration:1.25s}
.meteor.late {left:61%;top:13%;width:14vw;animation-delay:11.6s;animation-duration:1.4s}
.meteor::before {content:'✦';position:absolute;top:50%;transform:translateY(-50%)}
@keyframes shoot {
  0% {opacity:0;transform:rotate(-19deg)}
  22% {opacity:1}
  100% {opacity:0;transform:translate(-38vw,min(12vw,20vh)) rotate(-19deg)}
}
.moon {width:clamp(40px,7vmin,88px);aspect-ratio:1;right:19%;top:12%;
  border-radius:50%;box-shadow:inset -1.5vmin -1vmin #fff2c2;filter:drop-shadow(0 0 10px #ffe69588)}
.flight {width:clamp(115px,21vw,340px);top:18%;left:0;image-rendering:pixelated;
  animation:fly 9s 1s linear both}
.valley {inset:auto 0 0; height:min(35vh,25vw);background:url('../winter/town.png') center bottom/100% 100% no-repeat;
  image-rendering:pixelated;filter:brightness(.88) saturate(.85)}
.wish {top:46%;left:0;width:100%;transform:translateY(-50%); text-align:center;
  font:700 min(6vw,6.6vh)/1.4 "Songti TC","Noto Serif TC",serif;letter-spacing:.07em;
  text-shadow:0 3px 0 #102047,0 0 14px #121934;animation:words 2s 2.3s both}
.wish p {font-size:.72em;color:#ffdc86;margin:0 0 .28em}
.wish strong {font-weight:700}
button {top:env(safe-area-inset-top,0px);right:8px;width:44px;height:44px;color:white;
  font:24px system-ui; background:none;border:0;cursor:pointer}
button:focus-visible {outline:1px solid #fff9;outline-offset:-6px}
@keyframes night {0%,100%{opacity:0} 6%,91%{opacity:1}}
@keyframes words {from{opacity:0;transform:translateY(-42%)}}
@keyframes twinkle {to{opacity:.32}}
@keyframes fly {
  from{transform:translate(-100%,0)}
  50%{transform:translate(calc(50vw - 50%),-8vh)}
  to{transform:translate(101vw,0)}
}
@media(orientation:portrait) {
  .valley {height:min(32vw,23vh)}
  .wish {font-size:8.7vw}
  .flight {width:36vw}
}
@media(prefers-reduced-motion:reduce) {
  dialog {animation:still 15s}
  @keyframes still {from,to{opacity:1}}
  dialog > *, .meteor {animation:none}
  .flight {left:15%}
}
</style>
