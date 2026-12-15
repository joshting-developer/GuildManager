<template>
<g class="body">
          <path fill="#a8312a" d="M-20 3Q-39 8-43 33l12 4 11-17Z"/>
          <path fill="#245642" d="M-43 28q-9 21 7 15l6-11Z"/>
          <path stroke="#fff9ea" stroke-width="8" stroke-linecap="round" d="M-45 30l13 5"/>
          <g class="mitten">
            <path fill="#a8312a" d="M18 6Q37 5 39-13l13 5Q47 20 21 22Z"/>
            <path fill="#245642" d="M40-12q-8-11-2-11l4 3q2-15 11-8t-2 21Z"/>
            <path stroke="#fff9ea" stroke-width="8" stroke-linecap="round" d="M38-12l14 5"/>
          </g>
    <path fill="#c43c30" d="M-18 0Q-32 21-32 43H32Q30 18 18 1Z"/>
    <path fill="#fff8ea" d="M-32 39H32v8H-32Z"/>
    <path stroke="#372d26" stroke-width="8" d="M-30 30Q0 35 30 30"/>
    <rect x="-6" y="28" rx="1" width="13" height="9" fill="none" stroke="#ffd571" stroke-width="3"/>
    <path fill="#fff6e4" stroke="#ced8cf" d="M-25-21Q-33-10-25 2Q-25 17-12 19Q3 34 19 17Q30 11 26-18Z"/>
    <ellipse cy="-14" rx="23" ry="17" fill="#ffd0a0"/>
    <path fill="#b7342d" d="M-26-24Q-23-58 1-56Q22-56 32-34L16-39L26-22Z"/>
    <circle cx="32" cy="-34" r="8" fill="#fffdf2"/>
    <path d="M-25-23Q0-31 25-23" fill="none" stroke="#fff9ed" stroke-width="11" stroke-linecap="round"/>
    <g fill="#313234"><circle cx="-10" cy="-13" r="2.8"/><circle cx="10" cy="-13" r="2.8"/></g>
    <path fill="#7a3327" d="M-7 0H7Q0 15-7 0"/>
    <path fill="#fffdf5" d="M0-6Q-10-10-20 2Q-6 6 0 0Q8 6 20 2Q10-10 0-6"/>
    <ellipse cy="-6" rx="6" ry="4" fill="#ed9163"/>
        </g>
</template>
<style scoped>
.mitten {transform-origin:20px 10px}
@media (prefers-reduced-motion:no-preference) {
  .mitten {animation:wave 4s 3.7s infinite}
  .rider .mitten {animation:wave 1.6s infinite}
}
@keyframes wave {
  0%,12%,24%,36%,100% {transform:rotate(0)}
  6%,18%,30% {transform:rotate(31deg)}
}
</style>
