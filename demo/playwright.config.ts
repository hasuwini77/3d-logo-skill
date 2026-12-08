import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  // WebGL is rasterised on the CPU (swiftshader), so every spec renders several
  // times slower than on a GPU and slower still when specs share cores. These
  // are budgets, not sleeps: each wait returns as soon as its condition holds.
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  // Each worker is a browser rasterising WebGL on the CPU; more than two starve
  // each other (and the page loads they wait on) on a small box.
  workers: 2,
  reporter: [['list']],
  use: {
    // The app is served under vite's base path, so specs navigate to './'.
    baseURL: 'http://localhost:4317/3d-logo-skill/',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4317/3d-logo-skill/',
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    {
      name: 'chromium-swiftshader',
      use: {
        launchOptions: {
          args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
      },
    },
  ],
})
