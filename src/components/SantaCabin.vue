<script setup>
import SantaFigure from './SantaFigure.vue';
import { ref } from 'vue';

const replay = ref(0);
</script>

<template>
  <div class="cabin-scene">
    <svg :key="replay" viewBox="0 0 620 160" aria-hidden="true">
      <g class="door">
        <rect x="444" y="112" width="17" height="29" rx="2" fill="#603925" stroke="#d59e56" />
        <circle cx="457" cy="126" r="2" fill="#ffda76" />
      </g>
      <g class="walker" stroke-linejoin="round">
        <ellipse cy="56" rx="46" ry="4" fill="#769c9d" opacity=".45"/>
        <path class="boot left" fill="#202e37" d="M-21 39h17v17h-25q-3-8 8-9Z"/>
        <path class="boot right" fill="#202e37" d="M4 39h17v8q12 1 9 9H4Z"/>
        <SantaFigure />
  <g transform="translate(-60 31)">
    <rect width="27" height="24" fill="#27604e" rx="2"/>
    <path stroke="#f7cb71" stroke-width="5" d="M14 0V24M-1 5H28"/>
    <path d="M14 0Q-3-9 7-10Q13-10 14 0Q22-16 25-8Q26-3 14 0" fill="none" stroke="#e5b55c" stroke-width="3"/>
  </g>
      </g>
    </svg>
    <button type="button" title="敲敲門，請聖誕老人出來" aria-label="重播聖誕老人出門" @click="replay++"></button>
  </div>
</template>

<style scoped>
.cabin-scene {
  position:absolute;
  right:0;
  bottom:0;
  height:100%;
  aspect-ratio:620/160;
  pointer-events:none;
}
svg {display:block;width:100%;height:100%}
button {
  appearance:none;
  background:transparent;
  border:0;
  padding:0;
  position:absolute;
  left:66%;
  top:45%;
  width:20%;
  height:55%;
  min-height:32px;
  border-radius:12px;
  pointer-events:auto;
  cursor:pointer;
}
button:focus-visible {outline:3px solid #d4a842}
.walker {transform:translate(305px,99px) scale(.98)}
.door {transform-origin:444px 125px; transform:scaleX(-.72)}
@media (max-width:960px) {
  .cabin-scene {height:65px;top:25px;right:-24px}
}
@media (max-width:600px) {
  .cabin-scene {height:auto;width:58%;right:0;bottom:auto}
}
@media (prefers-reduced-motion:no-preference) {
  .door {animation:open-door .7s .15s both}
  .walker {animation:walk-out 3.2s .5s both}
  .boot {animation:step .64s .5s 5}
  .right {animation-delay:.82s}
  .body {animation:bob .32s .5s 10}
}
@keyframes open-door {from{transform:scaleX(1)} to{transform:scaleX(-.72)}}
@keyframes walk-out {
  0% {transform:translate(453px,127px) scale(.16);opacity:0}
  12% {transform:translate(452px,127px) scale(.23);opacity:1}
  33% {transform:translate(427px,124px) scale(.42)}
  65% {transform:translate(370px,112px) scale(.7)}
  100% {transform:translate(305px,99px) scale(.98)}
}
@keyframes step {
  0%,100% {transform:translate(0,0)}
  25% {transform:translate(-8px,-9px)}
  50% {transform:translate(-12px,0)}
  85% {transform:translate(6px,0)}
}
@keyframes bob {50% {transform:translateY(-4px)}}
</style>
