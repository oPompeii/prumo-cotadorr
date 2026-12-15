import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Toda tela depende de quem está logado, então não há casca estática a ganhar aqui.
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // A CSP fica no proxy.ts, porque precisa de um nonce por requisição.
  headers: async () => [
    {
      source: "/:caminho*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
        },
      ],
    },
    {
      // O token está no endereço: não vaza por Referer nem entra em buscador.
      source: "/p/:token",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    },
  ],
};

export default nextConfig;
