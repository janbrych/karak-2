import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["shared/src/**/*.test.ts", "server/src/**/*.test.ts", "tools/**/*.test.ts", "client/src/**/*.test.ts"],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      include: ["shared/src/**/*.ts"],
      exclude: ["**/*.test.ts", "shared/src/test/**"],
      reporter: ["text-summary", "text", "html"],
    },
  },
});
