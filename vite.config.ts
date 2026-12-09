import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // The girls' tablets have a budget processor: keep the bundle lean.
    target: "es2020",
    cssMinify: true,
    chunkSizeWarningLimit: 300,
  },
});
