import { defineConfig } from "vitest/config";
import type { ViteUserConfig } from "vitest/config";

// Vitest would otherwise read vite.config.ts, whose root is codebase/web/, and miss
// every test outside it. Tests live next to the code they check.
const config: ViteUserConfig = defineConfig({
  test: {
    include: ["codebase/src/**/*.test.ts", "codebase/web/**/*.test.ts", "codebase/demo/**/*.test.ts"],
  },
});

export default config;
