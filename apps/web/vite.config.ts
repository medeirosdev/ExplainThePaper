import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const api = `http://127.0.0.1:${process.env.ETP_PORT ?? 4317}`;

export default defineConfig({
  plugins: [react()],
  // caminhos relativos: o build funciona servido pelo backend ou dentro do app desktop
  base: "./",
  server: {
    port: 5173,
    // ETP_POLL=1 se o sistema estourar o limite de inotify (ENOSPC)
    watch: process.env.ETP_POLL ? { usePolling: true, interval: 300 } : undefined,
    proxy: { "/api": { target: api, changeOrigin: false } },
  },
  build: { outDir: "dist", chunkSizeWarningLimit: 4000 },
});
