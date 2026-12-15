import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--fonte-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Prumo Proteção Veicular", template: "%s | Prumo" },
  description: "Cotações e propostas da Prumo Proteção Veicular.",
};

export const viewport: Viewport = { themeColor: "#0f1a38" };

// O nonce da CSP muda a cada requisição, então nenhuma página pode ser estática.
export const dynamic = "force-dynamic";

export default function LayoutRaiz({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
