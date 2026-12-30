<script setup lang="ts">
defineProps<{
  variant: 'icon' | 'lobby';
  size?: number;
}>();
</script>

<template>
  <svg
    v-if="variant === 'icon'"
    viewBox="0 0 40 40"
    :width="size ?? 32"
    :height="size ?? 32"
    fill="none"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="36" height="36" rx="10" fill="#4F46E5" />
    <path
      d="M9 14.5C9 11.46 11.46 9 14.5 9H25.5C28.54 9 31 11.46 31 14.5V23C31 26.04 28.54 28.5 25.5 28.5H17L11.5 32.2V28.1C9.98 27 9 25.13 9 23V14.5Z"
      fill="#FFFFFF"
    />
    <rect x="12.5" y="15.5" width="6.5" height="4.5" rx="1.6" fill="#0F172A" />
    <rect x="21" y="15.5" width="6.5" height="4.5" rx="1.6" fill="#0F172A" />
    <path d="M19 17.5H21" stroke="#0F172A" stroke-width="1.5" />
    <circle cx="30" cy="30" r="6.2" fill="#10B981" stroke="#FFFFFF" stroke-width="1.8" />
    <rect x="27.7" y="29.4" width="4.6" height="3.5" rx="1" fill="#FFFFFF" />
    <path d="M28.6 29.4V28.3C28.6 27.5 29.2 26.9 30 26.9C30.8 26.9 31.4 27.5 31.4 28.3V29.4" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round" />
  </svg>

  <svg v-else viewBox="0 0 80 80" :width="size ?? 54" :height="size ?? 54" fill="none" aria-hidden="true">
    <path
      d="M12 24C12 16.27 18.27 10 26 10H54C61.73 10 68 16.27 68 24V48C68 55.73 61.73 62 54 62H33L18 72V61.2C14.3 58.3 12 53.5 12 48V24Z"
      fill="#FFFFFF"
      stroke="#0F172A"
      stroke-width="3"
      stroke-linejoin="round"
    />
    <rect x="22" y="28" width="15" height="10" rx="3.5" fill="#0F172A" />
    <rect x="43" y="28" width="15" height="10" rx="3.5" fill="#0F172A" />
    <path d="M37 32.5H43" stroke="#0F172A" stroke-width="3" stroke-linecap="round" />
    <path d="M25.5 31H29" stroke="#818CF8" stroke-width="2" stroke-linecap="round" />
    <path d="M46.5 31H50" stroke="#818CF8" stroke-width="2" stroke-linecap="round" />
    <path d="M34 47.5C36.8 50 43.2 50 46 47.5" stroke="#0F172A" stroke-width="2.8" stroke-linecap="round" />
  </svg>
</template>
