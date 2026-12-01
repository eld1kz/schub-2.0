import type { MetadataRoute } from "next";

// What "Add to Home Screen" installs on Android: the name and the one-colour mark (public/icon-*.png)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Schub",
    short_name: "Schub",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [192, 512].map((size) => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png" })),
  };
}
