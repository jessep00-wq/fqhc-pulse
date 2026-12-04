import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { resolve } from "node:path";
const project = process.cwd();
const harness = resolve(project, "tests/specialist-harness");
export default defineConfig({
  root: harness, cacheDir: resolve(project, "node_modules/.vite-specialist-harness"),
  plugins: [react(), tailwind()],
  resolve: { dedupe: ["react", "react-dom"], alias: [
    { find: "@/integrations/supabase/client", replacement: resolve(harness, "client.ts") },
    { find: "@/contexts/OrgContext", replacement: resolve(harness, "org.ts") },
    { find: "@/lib/ai/specialists.functions", replacement: resolve(harness, "functions.ts") },
    { find: "@tanstack/react-start", replacement: resolve(harness, "start.ts") },
    { find: "@", replacement: resolve(project, "src") },
  ] },
  server: { host: "127.0.0.1", port: 8092, strictPort: true, fs: { allow: [project] } },
});