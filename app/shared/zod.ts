// Zod, set up for this site's content security policy. Import `z` from here, never from 'zod' itself
// (ESLint enforces it), so this runs before any schema is built.
//
// Zod 4 speeds up object schemas by compiling them with `new Function`, and probes whether it may the
// moment an object schema is built. The strict CSP (no 'unsafe-eval') blocks that probe and the browser
// reports a violation even though Zod catches it. jitless skips the probe; the schemas here are small.
// (Inherited from the Orrery, where this bit first.)

import { z } from 'zod';

z.config({ jitless: true });

export { z };
