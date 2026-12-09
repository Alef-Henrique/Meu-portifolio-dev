import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { SITE, SITE_URL_PLACEHOLDER } from './site.config'

const escapeAttr = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

// Preenche os placeholders de SEO do index.html e gera robots.txt e sitemap.xml no build.
function seo(): Plugin {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: SITE.name,
    jobTitle: SITE.jobTitle,
    url: `${SITE.url}/`,
    image: `${SITE.url}${SITE.image}`,
    sameAs: SITE.sameAs,
    knowsAbout: ['React', 'TypeScript', 'Tailwind CSS', 'Next.js', 'Front-End', 'UI/UX'],
  }

  const values: Record<string, string> = {
    __SITE_URL__: SITE.url,
    __SITE_NAME__: escapeAttr(SITE.name),
    __SITE_TITLE__: escapeAttr(SITE.title),
    __SITE_DESCRIPTION__: escapeAttr(SITE.description),
    __SITE_LOCALE__: SITE.locale,
    __SITE_IMAGE__: `${SITE.url}${SITE.image}`,
    __SITE_JSON_LD__: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
  }

  let isSsrBuild = false

  return {
    name: 'portfolio-seo',
    configResolved(config) {
      isSsrBuild = Boolean(config.build.ssr)
    },
    transformIndexHtml(html) {
      return html.replace(/__SITE_[A-Z_]+__/g, (key) => values[key] ?? key)
    },
    generateBundle() {
      if (isSsrBuild) return
      if (SITE.url === SITE_URL_PLACEHOLDER) {
        this.warn('SEO: defina o domínio real em site.config.ts ou na variável SITE_URL.')
      }
      const today = new Date().toISOString().slice(0, 10)
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source:
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          `  <url>\n    <loc>${SITE.url}/</loc>\n    <lastmod>${today}</lastmod>\n  </url>\n` +
          `</urlset>\n`,
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), seo()],
})
