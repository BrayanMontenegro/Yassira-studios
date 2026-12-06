import { defineConfig } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VitePWA } from "vite-plugin-pwa";

const rootDirectory = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  envPrefix: ["VITE_", "EXPO_PUBLIC_"],
  resolve: {
    alias: {
      "@": path.join(rootDirectory, "src"),
    },
  },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.png", "pwa/apple-touch-icon.png"],
      manifest: {
        name: "Yassira Studio",
        short_name: "Yassira",
        description: "Administra las citas, clientes, servicios e inventario de Yassira Studio.",
        lang: "es",
        theme_color: "#fff9f5",
        background_color: "#fff9f5",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        icons: [
          {
            src: "/pwa/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/pwa/pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
});
