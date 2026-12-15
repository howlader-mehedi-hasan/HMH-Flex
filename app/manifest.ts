import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HMH Flex — Personal Media Server",
    short_name: "HMH Flex",
    description: "Private Netflix-style media streaming powered by Google Drive",
    start_url: "/",
    display: "standalone",
    background_color: "#141414",
    theme_color: "#e50914",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
