import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "HMH Flex", description: "Personal media server" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("hmh_theme")==="light")document.documentElement.classList.add("light")}catch{};if("serviceWorker"in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}))}`,
          }}
        />
      </head>
      <body className="pb-20 md:pb-0">{children}</body>
    </html>
  );
}
