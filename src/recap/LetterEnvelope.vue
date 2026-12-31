<script setup>
import lining from './letter/lining.webp';
</script>
<template>
  <span class="cover">
  <svg class="back" viewBox="0 0 300 200" aria-hidden="true">
  <rect width="300" height="200" rx="3" fill="url(#e-night)"/>
  <g fill="#e8c873" opacity=".8">
  <path d="M60 13Q60 16 63 16Q60 16 60 19Q60 16 57 16Q60 16 60 13Z"/>
  <path d="M92 35.5Q92 40 96.5 40Q92 40 92 44.5Q92 40 87.5 40Q92 40 92 35.5Z"/>
  <path d="M128 17Q128 20 131 20Q128 20 128 23Q128 20 125 20Q128 20 128 17Z"/>
  <path d="M150 60Q150 66 156 66Q150 66 150 72Q150 66 144 66Q150 66 150 60Z"/>
  <path d="M182 25.5Q182 30 186.5 30Q182 30 182 34.5Q182 30 177.5 30Q182 30 182 25.5Z"/>
  <path d="M214 45Q214 48 217 48Q214 48 214 51Q214 48 211 48Q214 48 214 45Z"/>
  <path d="M236 14Q236 18 240 18Q236 18 236 22Q236 18 232 18Q236 18 236 14Z"/>
  <path d="M118 61Q118 64 121 64Q118 64 118 67Q118 64 115 64Q118 64 118 61Z"/>
  <path d="M178 77Q178 80 181 80Q178 80 178 83Q178 80 175 80Q178 80 178 77Z"/>
  <path d="M150 95Q150 98 153 98Q150 98 150 101Q150 98 147 98Q150 98 150 95Z"/>
  <path d="M34 7.5Q34 10 36.5 10Q34 10 34 12.5Q34 10 31.5 10Q34 10 34 7.5Z"/>
  <path d="M266 5.5Q266 8 268.5 8Q266 8 266 10.5Q266 8 263.5 8Q266 8 266 5.5Z"/>
  <circle cx="76" cy="26" r=".9"/>
  <circle cx="108" cy="30" r=".9"/>
  <circle cx="140" cy="44" r=".9"/>
  <circle cx="166" cy="52" r=".9"/>
  <circle cx="196" cy="62" r=".9"/>
  <circle cx="204" cy="18" r=".9"/>
  <circle cx="228" cy="34" r=".9"/>
  <circle cx="100" cy="56" r=".9"/>
  <circle cx="132" cy="84" r=".9"/>
  <circle cx="168" cy="96" r=".9"/>
  <circle cx="250" cy="22" r=".9"/>
  <circle cx="48" cy="24" r=".9"/>
  <circle cx="152" cy="8" r=".9"/>
  </g>
  </svg>
  <span class="sheet"><i></i>
  </span>
  <svg class="pocket" viewBox="0 0 300 200" aria-hidden="true">
  <path fill="url(#e-side)" d="M0 1L150 112L300 1V196Q300 200 296 200H4Q0 200 0 196Z"/>
  <path d="M0 200V197C44 158 96 118 132 98Q150 88 168 98C204 118 256 158 300 197V200Z" fill="#5b4425" opacity=".42" filter="url(#e-soft)" transform="translate(0 -2)" clip-path="inset(0 round 4px)"/>
  <path fill="url(#e-low)" d="M0 196V194C44 156 96 116 132 97Q150 87 168 97C204 116 256 156 300 194V196Q300 200 296 200H4Q0 200 0 196Z"/>
  <path fill="none" stroke="#fff" stroke-opacity=".85" d="M1 194C44 156 96 116.500 132 97.500Q150 87.500 168 97.500C204 116.500 256 156 299 194"/>
  <rect width="300" height="200" rx="4" fill="url(#e-grain)"/>
  </svg>
  <svg class="shade" viewBox="0 0 300 200" aria-hidden="true">
  <path d="M0 0H300C262 42 208 92 170 113Q150 123 130 113C92 92 38 42 0 0Z" fill="#4f3a1c" opacity=".55" filter="url(#e-soft)" transform="translate(0 5)"/>
  </svg>
  <span class="flap">
  <svg viewBox="0 0 300 130" aria-hidden="true">
  <path d="M0 0H300C262 42 208 92 170 113Q150 123 130 113C92 92 38 42 0 0Z" fill="url(#e-flap)"/>
  <path d="M0 0H300C262 42 208 92 170 113Q150 123 130 113C92 92 38 42 0 0Z" fill="url(#e-grain)"/>
  <path d="M1.5 .8C39 42 93 91 130.500 112Q150 122 169.500 112C207 91 261 42 298.5 .8" fill="none" stroke="#fff" stroke-width="1.200"/>
  <path d="M14 5H286C250 44 204 85 167 106Q150 115 133 106C96 85 50 44 14 5Z" fill="none" stroke="url(#e-gold)" stroke-width="1.500"/>
  <path d="M27 10H273C240 45 199 79 164 99Q150 106 136 99C101 79 60 45 27 10Z" fill="none" stroke="url(#e-gold)" stroke-width=".6"/>
  </svg>
  <svg class="in" viewBox="0 0 300 130" aria-hidden="true">
  <path d="M0 0H300C262 42 208 92 170 113Q150 123 130 113C92 92 38 42 0 0Z" fill="#fbf5e9"/>
  <g clip-path="url(#e-fi)">
  <image :href="lining" x="10" y="-8" width="280" height="130" preserveAspectRatio="xMidYMid slice" transform="matrix(1 0 0 -1 0 114)"/>
  </g>
  <path d="M14 5H286C250 44 204 85 167 106Q150 115 133 106C96 85 50 44 14 5Z" fill="none" stroke="url(#e-gold)" stroke-width="1.5"/>
  </svg>
  </span>
  <svg class="ribbon" viewBox="0 0 300 26" preserveAspectRatio="none" aria-hidden="true">
  <rect y="1" width="300" height="24" fill="url(#e-rib)"/>
  <path d="M0 3.500H300M0 22.500H300" stroke="#f0c987" stroke-width=".8" opacity=".85"/>
  </svg>
  <svg class="seal" viewBox="-42 -42 84 84" aria-hidden="true">
  <path d="M-2-36C9-39 17-34 23-29C31-26 36-18 35-8C39 1 37 12 31 20C27 30 17 33 9 35C-1 40-12 37-19 31C-29 28-35 19-35 9C-40-1-37-13-30-20C-25-30-13-33-2-36Z" fill="url(#e-wax)" filter="url(#e-emb)"/>
  <circle r="25.500" fill="url(#e-dish)"/>
  <path d="M-18-18A25.500 25.500 0 0 1 18-18" fill="none" stroke="#6f4c14" stroke-width="1.600" opacity=".7"/>
  <path d="M-18 18A25.500 25.500 0 0 0 18 18" fill="none" stroke="#fff0bd" stroke-width="1.200" opacity=".7"/>
  <text x=".7" y="6.500" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-weight="700" font-size="17" letter-spacing="-.3" fill="#fff3c8">2027</text>
  <text y="5.700" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-weight="700" font-size="17" letter-spacing="-.3" fill="#6f490c">2027</text>
  <path d="M-9-12H9M-9 12H9" stroke="#76500f" stroke-width="1"/>
  </svg>
  </span>
</template>
