import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Tests sit next to the code they test.
    include: ["src/**/*.test.ts", "eval/**/*.test.ts"],
    testTimeout: 60_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // The CLI and the web server are tested end to end in a subprocess, which coverage cannot see.
      exclude: ["src/cli.ts", "src/web/**", "src/**/*.test.ts", "src/**/testing/**"],
      reporter: ["text", "json-summary"],
      reportsDirectory: "reports/coverage",
      thresholds: { lines: 80, functions: 80, branches: 75, statements: 80 },
    },
  },
});
