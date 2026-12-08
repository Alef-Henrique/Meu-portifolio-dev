// Configuração central de SEO. Altere aqui e tudo é atualizado no build:
// meta tags do index.html, Open Graph, JSON-LD, robots.txt e sitemap.xml.
//
// A URL também pode vir da variável de ambiente SITE_URL (ex.: nas configurações da Vercel).
export const SITE = {
  url: (process.env.SITE_URL || "https://SEU-DOMINIO.com.br").replace(/\/$/, ""),
  name: "Alefe Henrique",
  title: "Alefe Henrique | Desenvolvedor Front-End React & TypeScript",
  description:
    "Portfólio de Alefe Henrique, desenvolvedor front-end especializado em React, TypeScript e Tailwind CSS. Sites e landing pages rápidos, responsivos e focados em conversão.",
  jobTitle: "Desenvolvedor Front-End",
  locale: "pt_BR",
  image: "/og-image.jpg",
  sameAs: [
    "https://github.com/Alef-Henrique",
    "https://www.linkedin.com/in/alefe-henrique",
  ],
} as const;

export const SITE_URL_PLACEHOLDER = "https://SEU-DOMINIO.com.br";
