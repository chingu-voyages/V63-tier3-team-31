import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const rootDir = process.cwd();
const baseURL = "http://127.0.0.1:4173";
const backendURL = "http://127.0.0.1:3001";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "npm run test:e2e:server",
      cwd: path.join(rootDir, "server"),
      url: `${backendURL}/api/auth/me`,
      env: {
        DATABASE_URL: "",
        NODE_ENV: "test",
        PORT: "3001",
      },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command:
        "npm run dev -w client -- --host 127.0.0.1 --port 4173 --strictPort",
      cwd: rootDir,
      url: baseURL,
      env: { VITE_BACKEND_URL: backendURL },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
