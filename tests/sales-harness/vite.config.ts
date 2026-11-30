import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { resolve } from "node:path";
const project = process.cwd();
const harness = resolve(project, "tests/sales-harness");
export default defineConfig({
  root: harness,
  cacheDir: resolve(project, "node_modules/.vite-sales-harness"),
  plugins: [react(), tailwind()],
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: [
      { find: "@/lib/governance/governance.functions", replacement: resolve(harness, "governanceFunctions.ts") },
      {
        find: "@/lib/workforce/workforce.functions",
        replacement: resolve(harness, "workforceFunctions.ts"),
      },
      {
        find: "@/integrations/supabase/client",
        replacement: resolve(harness, "client.ts"),
      },
      {
        find: "@/lib/sales/sales.functions",
        replacement: resolve(harness, "functions.ts"),
      },
      { find: "@/hooks/useUserRole", replacement: resolve(harness, "role.ts") },
      {
        find: "@tanstack/react-start",
        replacement: resolve(harness, "start.ts"),
      },
      {
        find: "@/components/ui/sonner",
        replacement: resolve(harness, "sonner.tsx"),
      },
      { find: "@", replacement: resolve(project, "src") },
    ],
  },
  server: {
    host: "127.0.0.1",
    port: 8091,
    strictPort: true,
    fs: { allow: [project] },
  },
});
