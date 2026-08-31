<script setup>
import { RouterLink, RouterView, useRoute } from 'vue-router'
const route = useRoute()
const links = [
  { to: '/', label: '☕ สั่งเครื่องดื่ม' },
  { to: '/pos', label: '💳 หน้าขาย' },
  { to: '/orders', label: '📋 คิวออเดอร์' },
  { to: '/admin/menu', label: '⚙️ จัดการเมนู' },
]
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <header class="sticky top-0 z-30 bg-brand-700 text-white shadow-md">
      <div class="mx-auto max-w-7xl px-4 h-14 flex items-center gap-1 overflow-x-auto">
        <span class="font-bold text-lg mr-4 whitespace-nowrap">Bean &amp; Brew</span>
        <RouterLink v-for="l in links" :key="l.to" :to="l.to"
          class="px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition"
          :class="route.path === l.to ? 'bg-white/20 font-semibold' : 'hover:bg-white/10'">
          {{ l.label }}
        </RouterLink>
      </div>
    </header>
    <main class="flex-1"><RouterView /></main>
  </div>
</template>
