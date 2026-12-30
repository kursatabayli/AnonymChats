<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BrandMark from '../components/BrandMark.vue';
</script>

<template>
  <main class="not-found">
    <div class="card">
      <div class="mascot">
        <BrandMark variant="lobby" />
      </div>
      <h1>404</h1>
      <p>Nothing here. This page vanished without a trace.</p>
      <RouterLink to="/" class="back-btn">Back to Home →</RouterLink>
    </div>
  </main>
</template>

<style scoped>
.not-found {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.card {
  width: 100%;
  max-width: 400px;
  background: var(--ac-surface);
  border: 1px solid var(--ac-border);
  border-radius: var(--radius-xl);
  box-shadow: var(--ac-shadow-card);
  padding: 32px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.mascot {
  width: 80px;
  height: 80px;
  border-radius: 22px;
  background: var(--ac-accent-soft);
  border: 1px solid rgba(79, 70, 229, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
}

h1 {
  margin: 0;
  font-size: 2.4rem;
}

p {
  margin: 0 0 8px;
  color: var(--ac-ink-muted);
  font-weight: 500;
}

.back-btn {
  text-decoration: none;
  background: var(--ac-accent);
  color: #ffffff;
  font-family: var(--font-display);
  font-weight: 600;
  padding: 11px 22px;
  border-radius: var(--radius-pill);
}
</style>
