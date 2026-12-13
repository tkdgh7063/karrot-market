import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname) },
  },
  test: {
    include: ["test/**/*.test.{ts,tsx}"],
    globalSetup: ["test/helpers/global-setup.ts"],
    env: {
      // SQLite file used only by tests (relative to prisma/schema.prisma)
      DATABASE_URL: "file:./test.db",
    },
    // all test files share one SQLite file, so run them one at a time
    fileParallelism: false,
    // SQLite file I/O is much slower on some machines (Windows: one
    // DB-heavy test took 9s), so the 5s default is too short
    testTimeout: 30_000,
  },
});
