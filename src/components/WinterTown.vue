<script setup>
import { ref } from 'vue';

import WinterWish from './WinterWish.vue';

const active = defineModel('active');
const lit = ref(0);
const golden = ref(false);
function start(name) {
  if (active.value) return;
  lit.value = 0;
  golden.value = name === 'gifts' && Math.random() < .05;
  active.value = name;
}
function finish() {
  lit.value = 0;
  active.value = '';
}
const posts = [21, 43, 73];
function light(index) {
  if (active.value) return;
  lit.value = index === lit.value ? index + 1 : index === 0 ? 1 : 0;
  if (lit.value === posts.length) active.value = 'sleigh';
}
</script>

<template>
  <div class="winter-town" :class="{ celebrating: active === 'gifts' }">
    <button type="button" class="moon" aria-label="月亮" @click="start('moon')">☾</button>
    <button type="button" class="star" aria-label="聖誕樹星星" @click="start('gifts')"></button>
    <WinterWish v-if="active === 'moon'" @finish="finish" />
    <div v-if="active === 'gifts'" class="gifts" role="img" aria-label="禮物從聖誕樹上掉落"
      @animationend.self="finish" @animationcancel.self="finish">
      <i v-for="n in 4" :key="n" :class="{ golden: golden && n === 1 }">
        <svg viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true">
          <path fill="#372039" d="M3 6V1h6v2h2V1h6v5h3v6h-1v8H1v-8H0V6Z"/>
          <path fill="var(--paper)" d="M2 11h16v8H2zM1 7h18v4H1z"/>
          <path fill="#340e35" opacity=".35" d="M2 11h16v2H2zM2 18h16v1H2z"/>
          <path fill="var(--tie)" d="M4 2h4v2H6v1h3v1H5V5H4zM16 2h-4v2h2v1h-3v1h4V5h1zM8 4h4v15H8z"/>
          <path fill="#fff8df" d="M4 14h1v3H4zM3 15h3v1H3zM15 14h1v3h-1zM14 15h3v1h-3zM1 7h18v1H1z" opacity=".85"/>
        </svg>
      </i>
    </div>
    <button v-for="(left, i) in posts" :key="left" type="button"
      :style="{left: left + '%'}" :aria-label="'小鎮路燈 ' + (i + 1)"
      :aria-pressed="i < lit" @click="light(i)">
      <span></span>
    </button>
    <div v-if="lit === posts.length" class="track"><img src="../winter/sleigh.png" alt="聖誕雪橇飛過小鎮"
      @animationend="finish" @animationcancel="finish" /></div>
  </div>
</template>

<style scoped>
.winter-town {
  position:relative; overflow:visible; width:100%; aspect-ratio:360/74;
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
.track {position:absolute; inset:0; overflow:hidden; pointer-events:none}
button.moon,button.star {align-items:center; bottom:auto; height:44px; z-index:1}
button.moon {left:58%;top:14%;transform:translate(-50%,-50%);font:700 clamp(24px,3vw,40px)/1 serif;
  color:#fff3bd;text-shadow:0 1px 3px #534a34,0 0 9px #ffc759}
button.star {left:81.7%;top:10%;transform:translate(-50%,-50%);width:max(44px,5%)}
button.star::before {content:'✦';color:#fff9ce;font-size:clamp(14px,2vw,28px);text-shadow:0 0 6px #ffcb40}
.celebrating .star::before {animation:flash .5s ease 2}
.gifts {position:absolute; inset:0; pointer-events:none; container-type:inline-size; animation:burst 3.6s both}
.gifts i {
  position:absolute; left:78%; bottom:12%; width:clamp(13px,3.6cqw,42px);
  --paper:#ce2040; --tie:#ffd45a; --dx:2.4cqw; --dy:-9cqw; --delay:.1s;
  animation:drop 1.1s var(--delay) both;
}
.gifts svg {display:block;width:100%}
.gifts i:nth-child(2) {
  left:86%; bottom:14%; --dx:-2.7cqw; --dy:-7cqw; --delay:.4s;
  --paper:#087452; --tie:#fff1bf;
}
.gifts i:nth-child(3) {
  left:82%; bottom:5%; --dx:-.4cqw; --dy:-12cqw; --delay:.75s;
  --paper:#f7ce79; --tie:#c52238;
}
.gifts i:nth-child(4) {
  left:90%; bottom:8%; --dx:-5cqw; --dy:-6cqw; --delay:1s;
  --paper:#a91536; --tie:#fff3db;
}
.gifts i.golden {--paper:#efa316;--tie:#fff8ae;filter:drop-shadow(0 0 4px gold)}
@keyframes flash {50%{transform:scale(1.7);opacity:.65}}
@keyframes burst {0%,100%{opacity:0} 10%,85%{opacity:1}}
@keyframes drop {
  0% {transform:translate(calc(-50% + var(--dx)),var(--dy)) scale(0)}
  18% {transform:translate(calc(-50% + var(--dx)),var(--dy)) rotate(-12deg);animation-timing-function:ease-in}
  68%,100% {transform:translateX(-50%)}
  82% {transform:translate(-50%,-1cqw) rotate(7deg)}
}
@media(max-width:600px) {
  .winter-town {margin-top:18px}
  .gifts i {width:4.6cqw;left:78%}
  .gifts i:nth-child(2) {left:88%}
  .gifts i:nth-child(3) {left:83%}
  .gifts i:nth-child(4) {display:none}
  button.star,button.moon {top:0;transform:translate(-50%,-32%)}
}
img {position:absolute; width:20%; top:1%; pointer-events:none;animation:crossing 4s linear both}
@keyframes crossing {
  from {transform:translate(-100%,25%)}
  50% {transform:translate(200%,0)}
  to {transform:translate(500%,25%)}
}
@media(prefers-reduced-motion:reduce) {
  .gifts i {animation:none;transform:translateX(-50%)}
  .celebrating .star::before {animation:none}
  img {animation:rest 2s both}
  @keyframes rest {from,to {transform:translateX(200%)}}
}
</style>
