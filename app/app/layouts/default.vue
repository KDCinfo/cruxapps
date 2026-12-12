<script setup lang="ts">
import { MAIN_ID } from '#shared/constants/site';
</script>

<template>
  <div class="layout">
    <!-- Every page shares the header and the footer; each page brings its own main content. -->
    <SkipLink />
    <div class="wrap">
      <SiteHeader />
    </div>
    <main
      :id="MAIN_ID"
      class="wrap"
      tabindex="-1"
    >
      <slot />
    </main>
    <div class="wrap">
      <SiteFooter />
    </div>
  </div>
</template>
