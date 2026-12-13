import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config";

// measurement scripts: `npm run measure` (not part of `npm test`)
export default mergeConfig(
  base,
  defineConfig({
    test: {
      include: ["test/measure/**/*.measure.{ts,tsx}"],
      testTimeout: 10 * 60 * 1000,
      hookTimeout: 60 * 1000,
    },
  }),
);
