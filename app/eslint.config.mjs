// @ts-check
// ESLint for the Nuxt app: Nuxt's recommended rules plus the project's syntax rules (semicolons,
// trailing commas, 2-space indent; see nuxt.config.ts `eslint.config.stylistic`).
import withNuxt from './.nuxt/eslint.config.mjs';

export default withNuxt(
  {
    rules: {
      // Single-file components follow the 4-tag order: <script setup>, <template>, <script>, <style>.
      'vue/block-order': ['error', { order: ['script[setup]', 'template', 'script:not([setup])', 'style'] }],
      // Keep console output going through the shared logger (shared/utils/log.ts).
      'no-console': 'error',
      // Zod comes configured for the content security policy from shared/zod.ts.
      'no-restricted-imports': ['error', { paths: [{ message: 'Import z from shared/zod.ts, which sets Zod up for the CSP.', name: 'zod' }] }],
      // Single quotes, but copy like "it's" may use double quotes rather than an escaped apostrophe.
      '@stylistic/quotes': ['error', 'single', { allowTemplateLiterals: 'always', avoidEscape: true }],
    },
  },
  {
    // The logger, and the scripts run by hand from a terminal.
    files: ['shared/utils/log.ts', 'scripts/**/*.ts'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    files: ['shared/zod.ts'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
);
