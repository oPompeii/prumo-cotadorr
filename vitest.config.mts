import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["testes/**/*.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    // Traz o .env.local para o teste de integração.
    env: loadEnv("", process.cwd(), ["NEXT_PUBLIC_SUPABASE_", "SUPABASE_"]),
  },
});
