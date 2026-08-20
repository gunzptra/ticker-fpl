import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    rollupOptions: {
      output: {
        // recharts is the bulk of the bundle and only the Compare tab needs it,
        // so give it its own chunk that can be cached independently.
        manualChunks: { charts: ["recharts"], react: ["react", "react-dom"] },
      },
    },
  },
});
