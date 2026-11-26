import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  // DB integration tests share the single generator row, so run files serially then.
  test: { include: ["**/*.test.ts"], exclude: ["node_modules/**", ".next/**"], fileParallelism: !process.env.RUN_DB_TESTS },
});
