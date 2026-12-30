<script setup lang="ts">
import { RouterView } from 'vue-router';
</script>

<template>
  <div class="app-layout">
    <RouterView />
  </div>
</template>

<style scoped>
.app-layout {
  min-height: 100dvh;
  width: 100%;
  display: flex;
  flex-direction: column;
}
</style>
