<script setup>
// 波波署名用的像素笑臉 ( 'v' )，16 x 14 格。
</script>
<template>
  <svg class="pixel-smile" viewBox="0 0 16 14" shape-rendering="crispEdges" role="img" aria-label="笑臉">
    <path fill="#7fbf6a" d="M8 0h2v1h-2zM7 1h2v1h-2z" />
    <path fill="#4a2f3a" d="M4 2h8v1h-8zM2 3h2v1h-2zM12 3h2v1h-2zM1 4h1v1h-1zM14 4h1v1h-1zM1 5h1v1h-1zM14 5h1v1h-1zM0 6h1v1h-1zM4 6h2v1h-2zM10 6h2v1h-2zM15 6h1v1h-1zM0 7h1v1h-1zM4 7h2v1h-2zM10 7h2v1h-2zM15 7h1v1h-1zM0 8h1v1h-1zM6 8h1v1h-1zM9 8h1v1h-1zM15 8h1v1h-1zM0 9h1v1h-1zM7 9h2v1h-2zM15 9h1v1h-1zM1 10h1v1h-1zM14 10h1v1h-1zM1 11h1v1h-1zM14 11h1v1h-1zM2 12h2v1h-2zM12 12h2v1h-2zM4 13h8v1h-8z" />
    <path fill="#fff1c9" d="M4 3h8v1h-8zM2 4h1v1h-1zM5 4h9v1h-9zM2 5h1v1h-1zM4 5h10v1h-10zM1 6h3v1h-3zM6 6h4v1h-4zM12 6h2v1h-2zM1 7h3v1h-3zM6 7h4v1h-4zM12 7h2v1h-2zM1 8h1v1h-1zM4 8h2v1h-2zM7 8h2v1h-2zM10 8h2v1h-2zM1 9h1v1h-1zM4 9h3v1h-3zM9 9h3v1h-3zM2 10h11v1h-11zM2 11h9v1h-9z" />
    <path fill="#ffffff" d="M3 4h2v1h-2zM3 5h1v1h-1z" />
    <path fill="#f3cf8a" d="M14 6h1v1h-1zM14 7h1v1h-1zM14 8h1v1h-1zM14 9h1v1h-1zM13 10h1v1h-1zM11 11h3v1h-3zM4 12h8v1h-8z" />
    <path fill="#ff9bad" d="M2 8h2v1h-2zM12 8h2v1h-2zM2 9h2v1h-2zM12 9h2v1h-2z" />
  </svg>
</template>
<style scoped>
.pixel-smile {width:40px;height:35px;flex:none}
@media (prefers-reduced-motion:no-preference) {.pixel-smile {animation:hop 1.6s steps(2) infinite}}
@keyframes hop {50% {transform:translateY(-4px)}}
</style>
