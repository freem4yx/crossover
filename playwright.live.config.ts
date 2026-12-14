import { defineConfig, devices } from '@playwright/test'

// Same smoke checks, but against the already published HTTPS site.
const channel = process.env.PW_CHANNEL ?? (process.env.CI ? undefined : 'chrome')

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 2,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: process.env.PUBLISHED_URL ?? 'https://freem4yx.github.io/crossover/',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(channel ? { channel } : {}),
      },
    },
  ],
})
