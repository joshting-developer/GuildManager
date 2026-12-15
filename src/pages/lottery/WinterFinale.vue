<script setup>
defineProps({ ending: String });
</script>

<template>
  <g v-if="ending === 'portal'">
    <defs>
      <linearGradient id="aurora-ring" x2="1" y2="1">
        <stop stop-color="#6afbd5"/><stop offset=".44" stop-color="#98cdff"/>
        <stop offset="1" stop-color="#d693ff"/>
      </linearGradient>
      <radialGradient id="aurora-depth">
        <stop stop-color="#060829"/><stop offset=".8" stop-color="#174466"/>
        <stop offset="1" stop-color="#42ffc8" stop-opacity=".35"/>
      </radialGradient>
    </defs>
    <g v-for="(x,i) in [190,810]" :key="x" :transform="`translate(${x} ${460+i*140})`">
      <g class="portal-ring" :style="{animationDelay:i*.6+'s'}">
        <circle r="209" fill="url(#aurora-depth)" stroke="url(#aurora-ring)" stroke-width="16"/>
        <g class="whorl">
          <g v-for="n in 12" :key="n" :transform="`rotate(${30*n})`">
            <path d="M0-193Q128-112 20-45" stroke="url(#aurora-ring)" stroke-width="7" fill="none" opacity=".78"/>
            <use href="#spark" y="-232"/>
          </g>
        </g>
      </g>
    </g>
    <g class="star-flight">
      <path d="M-185 0Q-30-42 0 0Q-30 42-185 0" fill="#a1fff3" opacity=".72"/>
      <use href="#spark" transform="scale(4)"/>
    </g>
  </g>
  <g v-else>
    <path class="ice" d="M0 572Q480 619 1030 527" stroke="#b1eaff" stroke-width="115" opacity=".52" fill="none"/>
    <g v-for="(x,i) in [735,815,895]" :key="x" :transform="`translate(${x} ${546-i*9})`">
      <g class="pin" :style="{animationDelay:(1.43+i*.08)+'s', '--turn':(180+i*90)+'deg', '--lift':(-360+i*92)+'px'}">
        <path d="M-25 30Q-42 3-15-54C-4-74-30-90-18-110Q0-130 18-110C30-90 4-74 15-54Q42 3 25 30Z" fill="#fff9df" stroke="#f5cb77" stroke-width="5"/>
        <path d="M-15-65H15M-16-81H16" stroke="#b02c32" stroke-width="10"/>
      </g>
    </g>
    <g class="snowball">
      <g class="roll">
        <circle r="99" fill="#f5fcff" stroke="#bedcf0" stroke-width="9"/>
        <circle cx="-31" cy="-16" r="10" fill="#172e3a"/><circle cx="31" cy="-16" r="10" fill="#172e3a"/>
        <path d="M-8-4L75 8L-8 19Z" fill="#eb8a27"/>
        <path d="M-38 30Q0 65 38 30" fill="none" stroke="#172e3a" stroke-width="10" stroke-linecap="round" stroke-dasharray="1 18"/>
        <path d="M-80-72H80M-50-80V-155H50V-80Z" stroke="#152a36" stroke-width="18" fill="#152a36"/>
        <path d="M-58-95H58" stroke="#b32b36" stroke-width="20"/>
        <path d="M-65 75Q0 110 65 75L104 109" fill="none" stroke="#bd3340" stroke-width="26" stroke-linecap="round"/>
      </g>
    </g>
    <g transform="translate(735 500)">
      <g class="strike">
        <use v-for="n in 16" :key="n" href="#spark" :transform="`rotate(${22.5*n}) translate(0 -110) scale(1.7)`"/>
      </g>
    </g>
  </g>
</template>

<style scoped>
@media (prefers-reduced-motion:no-preference) {
  .portal-ring {animation:gate 2.45s both}
  .whorl {animation:swirl 1.4s linear infinite}
  .star-flight {animation:cross 3.2s both}
  .ice {animation:ice 3s both}
  .pin {animation:knock 1.2s ease-out forwards}
  .roll {animation:swirl 1.27s linear infinite}
  .snowball {animation:bowl 2.6s linear both}
  .strike {animation:burst .8s 1.42s both}
}
@keyframes gate {
  0%,100% {transform:scale(0);opacity:0}
  30%,68% {transform:scale(1);opacity:1}
}
@keyframes swirl {to{transform:rotate(360deg)}}
@keyframes cross {
  0%,39% {transform:translate(190px,460px) scale(0)}
  49% {transform:translate(500px,240px) scale(1.3)}
  60%,100% {transform:translate(810px,600px) scale(0)}
}
@keyframes bowl {
  0% {transform:translate(-175px,460px)}
  45% {transform:translate(480px,498px)}
  55% {transform:translate(635px,470px)}
  73% {transform:translate(850px,228px)}
  100% {transform:translate(1350px,655px)}
}
@keyframes knock {
  60% {transform:translate(165px,var(--lift)) rotate(var(--turn))}
  100% {transform:translate(540px,200px) rotate(460deg);opacity:0}
}
@keyframes ice {0%,100%{opacity:0}20%,60%{opacity:.6}}
@keyframes burst {0%{transform:scale(0)}100%{transform:scale(2.4);opacity:0}}
</style>
