// Otimiza as mídias de public/assets: converte imagens para WebP no tamanho de exibição,
// gera favicons e imagem de compartilhamento (Open Graph) e recomprime o vídeo de fundo.
//
// Uso: npm run optimize:media
// Para otimizar uma imagem nova, coloque o original em public/assets, adicione uma entrada
// em IMAGES e rode o script. Os originais NÃO são apagados; remova-os depois de conferir.
//
// Vídeo: o ffmpeg NÃO é dependência do projeto (evita baixar ~70 MB a cada npm install
// e no build da Vercel). Ele só é necessário para recomprimir vídeos e é procurado em:
//   1. variável de ambiente FFMPEG_PATH (caminho do executável);
//   2. comando "ffmpeg" no PATH  (Windows: winget install Gyan.FFmpeg);
//   3. pacote "ffmpeg-static", se instalado só localmente: npm install --no-save ffmpeg-static
// Sem ffmpeg, as imagens são otimizadas normalmente e o vídeo é pulado com um aviso.
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

async function findFfmpeg() {
  if (process.env.FFMPEG_PATH && existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    // não está no PATH
  }
  try {
    const { default: staticPath } = await import("ffmpeg-static");
    if (staticPath && existsSync(staticPath)) return staticPath;
  } catch {
    // pacote não instalado
  }
  return null;
}

const ASSETS = "public/assets";
const PUBLIC = "public";

// [arquivo de origem, largura máxima, qualidade]
const IMAGES = [
  // Capas dos projetos (card com ~400px; 2x para telas retina)
  ["sax-site.png", 960, 80],
  ["rj-seguranca.png", 960, 80],
  ["capa-advogado.png", 960, 80],
  ["site-corretor.png", 960, 80],
  ["Inibgold-site.png", 960, 80],
  ["capa-descomplica.png", 960, 80],
  // Prints de performance (abrem ampliados no modal)
  ["performance-Rj.jpeg", 1200, 82],
  ["performance-descomp.png", 1200, 82],
  ["performance-imoveis.png", 1200, 82],
  // Avatares (exibidos com 40px)
  ["foto-fernanda.jpeg", 120, 80],
  ["foto-gustavo.jpeg", 120, 80],
  ["foto-rafa.jpeg", 120, 80],
];

const kb = (file) => `${(statSync(file).size / 1024).toFixed(0)} KB`;

async function optimizeImages() {
  for (const [file, width, quality] of IMAGES) {
    const src = path.join(ASSETS, file);
    if (!existsSync(src)) continue;
    const out = path.join(ASSETS, file.replace(/\.(png|jpe?g)$/i, ".webp"));
    const isAvatar = width <= 120;
    const pipeline = sharp(src).rotate();
    if (isAvatar) {
      pipeline.resize(width, width, { fit: "cover", position: "attention" });
    } else {
      pipeline.resize({ width, withoutEnlargement: true });
    }
    await pipeline.webp({ quality, effort: 6 }).toFile(out);
    console.log(`${file} (${kb(src)}) -> ${path.basename(out)} (${kb(out)})`);
  }
}

async function optimizeLogo() {
  // Original da logo (fora de public/, não é publicado)
  const src = "assets-src/logo.png";
  if (!existsSync(src)) return;
  const trimmed = await sharp(src).trim().toBuffer();

  // Logo do header/footer: exibida com 36px de altura -> 108px cobre telas 3x
  const logo = path.join(ASSETS, "logo.webp");
  await sharp(trimmed).resize({ height: 108 }).webp({ quality: 90, effort: 6 }).toFile(logo);
  console.log(`assets-src/logo.png (${kb(src)}) -> logo.webp (${kb(logo)})`);

  // Favicons
  const icon = (size) =>
    sharp(trimmed).resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } });
  await icon(48).png().toFile(path.join(PUBLIC, "favicon-48.png"));
  await icon(192).png().toFile(path.join(PUBLIC, "icon-192.png"));
  await icon(512).png().toFile(path.join(PUBLIC, "icon-512.png"));
  await sharp(trimmed)
    .resize(140, 140, { fit: "contain", background: "#0a0a0a" })
    .extend({ top: 20, bottom: 20, left: 20, right: 20, background: "#0a0a0a" })
    .flatten({ background: "#0a0a0a" })
    .png()
    .toFile(path.join(PUBLIC, "apple-touch-icon.png"));
  console.log("favicons gerados em public/");

  // Imagem de compartilhamento (LinkedIn, WhatsApp, X): 1200x630
  const logoOg = await sharp(trimmed).resize({ height: 310 }).png().toBuffer();
  const { width: logoOgWidth = 0 } = await sharp(logoOg).metadata();
  const text = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="g" cx="85%" cy="15%" r="70%">
          <stop offset="0" stop-color="#3b82f6" stop-opacity="0.25"/>
          <stop offset="1" stop-color="#0a0a0a" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1200" height="630" fill="#0a0a0a"/>
      <rect width="1200" height="630" fill="url(#g)"/>
      <text x="80" y="270" font-family="Arial, Helvetica, sans-serif" font-size="76" font-weight="800" fill="#ffffff">Alefe Henrique</text>
      <text x="80" y="350" font-family="Arial, Helvetica, sans-serif" font-size="44" font-weight="700" fill="#3b82f6">Desenvolvedor Front-End</text>
      <text x="80" y="420" font-family="Arial, Helvetica, sans-serif" font-size="28" fill="#a1a1aa">React · TypeScript · Tailwind CSS</text>
    </svg>`);
  const og = path.join(PUBLIC, "og-image.jpg");
  await sharp(text)
    .composite([{ input: logoOg, left: 1200 - 70 - logoOgWidth, top: 160 }])
    .jpeg({ quality: 85, mozjpeg: true })
    .toFile(og);
  console.log(`og-image.jpg (${kb(og)})`);
}

async function optimizeVideo() {
  const src = path.join(ASSETS, "video-programin.mp4");
  if (!existsSync(src)) return;
  const out = path.join(ASSETS, "video-bg.mp4");
  const poster = path.join(ASSETS, "video-bg-poster.webp");

  const ffmpegPath = await findFfmpeg();
  if (!ffmpegPath) {
    console.warn(
      "Vídeo pulado: ffmpeg não encontrado. Defina FFMPEG_PATH, instale o ffmpeg no PATH " +
        "ou rode: npm install --no-save ffmpeg-static"
    );
    return;
  }

  // O vídeo fica sob um overlay preto de 80%: 720p, sem áudio e compressão alta bastam.
  execFileSync(ffmpegPath, [
    "-y", "-loglevel", "error", "-i", src,
    "-vf", "scale=1280:-2,fps=24",
    "-c:v", "libx264", "-preset", "slow", "-crf", "30", "-profile:v", "high",
    "-pix_fmt", "yuv420p", "-an", "-map_metadata", "-1", "-dn",
    "-movflags", "+faststart",
    out,
  ]);
  console.log(`video-programin.mp4 (${kb(src)}) -> video-bg.mp4 (${kb(out)})`);

  const frame = path.join(ASSETS, "_poster-frame.png");
  execFileSync(ffmpegPath, ["-y", "-loglevel", "error", "-i", out, "-frames:v", "1", frame]);
  return sharp(frame)
    .resize({ width: 1280 })
    .webp({ quality: 60 })
    .toFile(poster)
    .then(async () => {
      const { rmSync } = await import("node:fs");
      rmSync(frame);
      console.log(`video-bg-poster.webp (${kb(poster)})`);
    });
}

await optimizeImages();
await optimizeLogo();
await optimizeVideo();
