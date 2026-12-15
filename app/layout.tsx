import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/dm-sans";
import "@fontsource/caveat/500.css";
import "@fontsource/caveat/700.css";
import "flag-icons/css/flag-icons.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rango Mundi",
  description: "Um prato por dia. Adivinhe o país pela receita.",
};

export const viewport: Viewport = { themeColor: "#f7f0e1" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh font-body text-ink antialiased">{children}</body>
    </html>
  );
}
