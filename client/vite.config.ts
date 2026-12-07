import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // GitHub Pages běží na /karak-2/ – cestu nastaví workflow přes BASE_PATH (krok 7.3)
  base: process.env.BASE_PATH ?? "/",
  plugins: [react()],
  build: {
    // knihovny zvlášť: mění se málokdy, prohlížeč je má v cache i po nové verzi hry (vylepšení 3)
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "three", test: /node_modules[\\/](three|@react-three|three-stdlib|troika|camera-controls|maath)/ },
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 10 },
            { name: "net", test: /node_modules[\\/](@colyseus)/ },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 1300, // three.js s R3F má ~1,25 MB (gzip 340 kB), menší už nebude
  },
  server: { port: 5173 },
});
