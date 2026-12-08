// Switches the server's debug logging on when runtimeConfig.public.debugLogging is set, as app/plugins/logging.ts
// does for pages. Without this, an API route's logDebug() lines would appear only once the same isolate had
// rendered a page (that plugin runs during a render, and the logger's switch is per isolate).

import { setDebugLogging } from '../../shared/utils/log';

export default defineNitroPlugin(() => {
  setDebugLogging(useRuntimeConfig().public.debugLogging === true);
});
