import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/press-start-2p";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rango Mundi",
  description: "Um prato por dia. Adivinhe o país pela receita.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh font-pixel text-cream">{children}</body>
    </html>
  );
}
