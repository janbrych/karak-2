import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // GitHub Pages běží na /karak-2/ – cestu nastaví workflow přes BASE_PATH (krok 7.3)
  base: process.env.BASE_PATH ?? "/",
  plugins: [react()],
  server: { port: 5173 },
});
