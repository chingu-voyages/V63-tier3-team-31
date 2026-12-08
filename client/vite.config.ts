import react from '@vitejs/plugin-react'
import { fileURLToPath } from "node:url";
import { defineConfig } from 'vitest/config'
import tailwindcss from '@tailwindcss/vite'
import { loadEnv } from 'vite';

const srcDir = fileURLToPath(new URL("./src", import.meta.url));

// https://vite.dev/config/
export default defineConfig(({ mode }) => {

  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [
      react(),
      tailwindcss()
    ],
    server: {
      proxy: {
        "/api": {
          target: env.VITE_BACKEND_URL,
          changeOrigin: true,
        },
      },
    },
    resolve: {
      alias: [{ find: "@", replacement: srcDir }]
    },

    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.ts"]
    }
  }
});
