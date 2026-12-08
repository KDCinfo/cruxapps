// Switches debug logging on when runtimeConfig.public.debugLogging is set (on by default in dev; set
// NUXT_PUBLIC_DEBUG_LOGGING=true to turn it on elsewhere). Deliberately tiny: Nuxt waits for plugins.

import { setDebugLogging } from '#shared/utils/log';

export default defineNuxtPlugin(() => {
  setDebugLogging(useRuntimeConfig().public.debugLogging === true);
});
