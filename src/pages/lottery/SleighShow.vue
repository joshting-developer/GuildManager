<script setup>
import WinterFinale from './WinterFinale.vue';
import SantaFigure from '../../components/SantaFigure.vue';

defineProps({ phase: String, ending: String, angle: Number });
</script>

<template>
  <g class="show" :class="[phase, ending]" aria-hidden="true" pointer-events="none">
    <defs>
      <g id="parcel">
        <rect x="-39" y="-25" width="78" height="65" rx="5" fill="#b33332" stroke="#ffdb8e" stroke-width="3"/>
        <rect x="-44" y="-31" width="88" height="18" rx="3" fill="#e45e46"/>
        <path d="M0-29V40" stroke="#ffda77" stroke-width="15"/>
        <path d="M0-28Q-40-34-25-51Q-12-61 0-28Q14-63 26-51Q39-34 0-28" fill="none" stroke="#ffda77" stroke-width="8"/>
      </g>
      <path id="spark" d="M0-16Q1-2 12 0Q1 2 0 16Q-1 2-12 0Q-1-2 0-16" fill="#ffe29a"/>
    </defs>
    <g v-if="phase === 'spin' || phase === 'slow'" class="orbit">
      <g v-for="n in 18" :key="n" :transform="`rotate(${20*n} 500 530)`">
        <use href="#spark" x="500" y="59"/>
        <circle cx="537" cy="55" r="3" fill="#fff8bd"/>
      </g>
    </g>
    <g class="sleigh">
      <g class="float">
        <g fill="#ffc85a">
          <use v-for="n in 7" :key="n" href="#spark" :transform="`translate(${-120-n*29} ${34+12*Math.sin(n)}) scale(${1-n*.1})`"/>
        </g>
        <path v-if="phase === 'ready' || phase === 'spin'" class="rope" d="M-70 52Q-61 147 33 157" stroke="#ffe398" stroke-width="6" fill="none"/>
        <path d="M20 17Q96 62 142-14" fill="none" stroke="#ebbe6a" stroke-width="5"/>
        <use href="#parcel" transform="translate(-75 -6) scale(.76) rotate(-12)"/>
        <SantaFigure class="rider" transform="translate(-7 -15) scale(1.36)" />
        <path d="M-110-14Q-56 30 44 11Q70 8 67-16Q94-9 72 28Q50 54-76 45Z" fill="#a6272d" stroke="#ffd97c" stroke-width="6"/>
        <path d="M-99 58H76Q103 56 94 35M-55 44V58M42 39V58" fill="none" stroke="#ffdc81" stroke-width="7" stroke-linecap="round"/>
        <use href="#spark" x="-12" y="30"/>
        <g transform="translate(167 0)" stroke-linecap="round">
          <g stroke="#975835" stroke-width="11" fill="none">
            <path class="hooves" d="M-25 6L-42 28L-65 33M24 4L52 17L71 7"/>
            <path class="hooves back" d="M-19 10L-20 32L-42 44M23 9L42 30L59 32"/>
          </g>
          <path fill="#b87540" d="M-39-12Q-64-35-60-10L-42 2C-39 31 26 32 42-3L55-44L33-53L17-16Q-19-32-39-12"/>
          <path d="M21-15Q35-11 45-3L57-43L31-47Z" fill="#fff0cf"/>
          <path d="M39-57L18-79L17-102M18-79L-1-87M43-57L48-84L65-99M48-82L42-100" fill="none" stroke="#e5af6c" stroke-width="7"/>
          <path fill="#cf8954" d="M34-64Q2-79 12-58L24-52Q19-19 69-31Q97-38 65-54Q57-77 34-64"/>
          <circle cx="49" cy="-54" r="5" fill="#2d2119"/>
          <circle cx="79" cy="-44" r="10" fill="#ff5e50" stroke="#ffc280" stroke-width="3"/>
          <path d="M26-32L50-23" stroke="#af3430" stroke-width="9"/>
          <circle cx="49" cy="-18" r="7" fill="#ffde78"/>
        </g>
      </g>
    </g>
    <WinterFinale v-if="phase === 'twist' && ['portal', 'bowling'].includes(ending)" :ending="ending" />
    <g v-else-if="phase === 'twist'" class="magic">
      <use v-for="n in 16" :key="n" href="#spark"
        :transform="`rotate(${n*22.5} 500 530) translate(500 73)`"/>
    </g>
    <g v-if="phase === 'win'" :transform="`rotate(${angle} 500 530)`">
      <g class="arrival">
        <use href="#parcel" transform="translate(500 152) scale(.85)"/>
        <use href="#spark" x="448" y="146"/><use href="#spark" x="555" y="128"/>
      </g>
    </g>
  </g>
</template>

<style scoped>
.sleigh {transform:translate(224px,-18px)}
.orbit,.magic {transform-origin:500px 530px}
.hooves {transform-origin:0 0}
.arrival {transform-origin:500px 152px}
@media (prefers-reduced-motion:no-preference) {
  .ready .sleigh {animation:enter 1.2s ease-out both}
  .spin .sleigh {animation:pull 4.4s ease-in-out both}
  .slow .sleigh {animation:glide 3.6s ease-in-out both}
  .twist .sleigh {animation:dance .65s alternate infinite}
  .win .sleigh {animation:cheer 1.35s both}
  .float {animation:float 1.8s ease-in-out infinite}
  .hooves {animation:gallop .38s ease-in-out infinite alternate}
  .hooves.back {animation-delay:-.38s}
  .orbit {animation:spin 2s linear infinite}
  .slow .orbit {animation-duration:5s}
  .magic {animation:spin 1.6s linear infinite reverse}
  .swap .magic,.grow .magic {animation:pulse .65s ease-out infinite alternate}
  .arrival {animation:deliver 1.15s both}
  .rope {animation:release .75s forwards}
  .ready .rope {animation:attach 1.2s both}
}
@keyframes enter {from{transform:translate(-440px,290px) rotate(-24deg)}}
@keyframes pull {
  0% {transform:translate(224px,-18px)}
  17% {transform:translate(570px,-33px) rotate(-5deg)}
  55% {transform:translate(750px,25px) rotate(6deg)}
  100% {transform:translate(710px,-14px)}
}
@keyframes glide {from{transform:translate(710px,-14px)}}
@keyframes gallop {to{transform:rotate(-19deg)}}
@keyframes float {50%{transform:translateY(-9px)}}
@keyframes attach {0%,65%{opacity:0}100%{opacity:1}}
@keyframes release {0%{opacity:1}100%{opacity:0}}
@keyframes dance {to{transform:translate(214px,20px) rotate(-6deg)}}
@keyframes cheer {50%{transform:translate(258px,-35px) rotate(8deg)}}
@keyframes spin {to{transform:rotate(360deg)}}
@keyframes pulse {to{transform:scale(1.12);opacity:.3}}
@keyframes deliver {
  0%{transform:translateY(-116px) scale(.1) rotate(-40deg);opacity:0}
  52%{transform:scale(1.32) rotate(8deg);opacity:1}
  76%{transform:scale(.84) rotate(-4deg)}
  100%{transform:scale(1)}
}
</style>
