import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 1, // the specs share one in-memory fake Supabase, so they must not run in parallel
  use: {
    baseURL: 'http://localhost:3100', ...devices['Pixel 7'], locale: 'tl-PH',
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM, args: ['--no-sandbox'] } : {},
  },
  // E2E_BASE: run against a server that is already up (e.g. `next dev -p 3211` + a fake on E2E_API) instead of building one.
  webServer: process.env.E2E_BASE ? undefined : [
    // In-memory stand-in for Supabase (auth + the tables/functions the chat uses). See e2e/fake-supabase.mjs.
    { command: 'node e2e/fake-supabase.mjs', port: 54321, reuseExistingServer: !process.env.CI },
    {
      // NEXT_PUBLIC_* values are inlined at build time, so the e2e build must carry the placeholder env too.
      command: 'npx next build && npx next start -p 3100', port: 3100, timeout: 300_000, reuseExistingServer: !process.env.CI,
      env: { NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'e2e-placeholder-anon-key' },
    },
  ],
});
