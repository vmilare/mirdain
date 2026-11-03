import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { UserConfig } from "vite";

// Vite serves the web app during development (`npm run web`) and builds it
// for production (`npm run web:build`). The app lives in codebase/web/; requests to
// /api are passed to the Express server (`npm run api`) on port 3001, so the
// browser only ever talks to one address.
const config: UserConfig = defineConfig({
  root: "codebase/web",
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:3001" },
  },
  build: {
    outDir: "../../dist/web",
    emptyOutDir: true,
  },
});

export default config;
