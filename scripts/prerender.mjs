// Injeta o HTML renderizado do React em dist/index.html depois do build.
// Executado por "npm run build" após "vite build" e "vite build --ssr".
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const ssrDir = path.resolve("dist-ssr");
const htmlFile = path.resolve("dist/index.html");

const { render } = await import(pathToFileURL(path.join(ssrDir, "entry-server.js")).href);

const template = readFileSync(htmlFile, "utf8");
if (!template.includes("<!--app-html-->")) {
  throw new Error("Marcador <!--app-html--> não encontrado em dist/index.html");
}

const appHtml = render();
writeFileSync(htmlFile, template.replace("<!--app-html-->", appHtml));
rmSync(ssrDir, { recursive: true, force: true });

console.log(`Pré-renderização concluída: ${(appHtml.length / 1024).toFixed(1)} KB de HTML em dist/index.html`);
