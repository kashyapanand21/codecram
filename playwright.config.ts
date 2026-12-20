import { defineConfig } from '@playwright/test';

const PORT = 4173;
// Uses your installed Chrome, so there is no browser to download. Set PW_CHROME to use another binary.
const executablePath = process.env.PW_CHROME;

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: `http://localhost:${PORT}`,
    permissions: ['clipboard-read', 'clipboard-write'],
    ...(executablePath ? { launchOptions: { executablePath } } : { channel: 'chrome' }),
  },
  webServer: {
    command: 'npm run build && npm run start',
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}`,
    timeout: 180_000,
    reuseExistingServer: true,
  },
});
