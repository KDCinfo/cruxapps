<template>
  <div class="layout">
    <!-- Every page shares the header and the footer; each page brings its own main content. -->
    <a
      class="skip-link"
      href="#main"
    >Skip to content</a>
    <div class="wrap">
      <SiteHeader />
    </div>
    <main
      id="main"
      class="wrap"
    >
      <slot />
    </main>
    <div class="wrap">
      <SiteFooter />
    </div>
  </div>
</template>
