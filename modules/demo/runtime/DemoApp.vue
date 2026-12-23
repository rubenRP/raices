<script setup lang="ts">
import App from '~/app.vue'
import type { DemoStatus } from './plugin'

/** The app under a strip that says it is a demo and leads back to the landing page. */
const { t, locale } = useI18n()
const status = useState<DemoStatus>('demo-status')
const selfHostUrl = computed(() => (locale.value === 'es' ? '../es/#instalar' : '../#self-host'))
</script>

<template>
  <div class="demo">
    <div class="strip">
      <p role="status">
        <strong>{{ t('demo.title') }}</strong> {{ t(`demo.${status}`) }}
      </p>
      <a :href="selfHostUrl">{{ t('demo.hostYourOwn') }}</a>
    </div>
    <div class="screen">
      <App />
    </div>
  </div>
</template>

<!-- Plain CSS: Tailwind only looks for classes in app/. -->
<style scoped>
.demo {
  display: flex;
  flex-direction: column;
  height: 100dvh;
}

.strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.125rem 1rem;
  padding: 0.375rem 1rem;
  background: var(--ui-primary);
  color: var(--ui-text-inverted);
  font-size: 0.875rem;
  line-height: 1.25rem;
  text-align: center;
}

.strip strong,
.strip a {
  font-weight: 600;
}

.strip a {
  text-decoration: underline;
  text-underline-offset: 2px;
}

/* The transform makes the dashboard, which is fixed, fill this box instead of the window. */
.screen {
  position: relative;
  flex: 1;
  min-height: 0;
  transform: translateZ(0);
}

/* The panels ask for the height of the window, which would push their foot out of the box. */
.screen :deep(.min-h-svh) {
  min-height: 100%;
}

@media print {
  .demo {
    display: block;
    height: auto;
  }

  .strip {
    display: none;
  }

  .screen {
    transform: none;
  }
}
</style>
