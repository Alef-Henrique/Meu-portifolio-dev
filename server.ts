import express from "express";
import path from "path";
import dotenv from "dotenv";
import {
  ContactConfigError,
  getClientIp,
  isHoneypotFilled,
  isRateLimited,
  sendContactEmail,
  validateContact,
} from "./api/_lib/contact.js";

dotenv.config();

const isProduction = process.env.NODE_ENV === "production";

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Em produção o app costuma ficar atrás de um proxy (Cloud Run, Render...):
  // confia no primeiro proxy para obter o IP real do visitante.
  if (isProduction) app.set("trust proxy", 1);

  app.use(express.json({ limit: "20kb" }));

  app.post("/api/contact", async (req, res) => {
    if (isHoneypotFilled(req.body)) {
      return res.json({ success: true });
    }

    const ip = isProduction
      ? req.ip || "unknown"
      : getClientIp(req.headers, req.socket.remoteAddress);
    if (isRateLimited(ip)) {
      return res.status(429).json({
        error: "Muitas mensagens em pouco tempo. Tente novamente em alguns minutos.",
      });
    }

    const result = validateContact(req.body);
    if (result.ok === false) {
      return res.status(400).json({ error: result.error });
    }

    try {
      await sendContactEmail(result.data);
      return res.json({ success: true });
    } catch (error) {
      if (error instanceof ContactConfigError) {
        console.error(error.message);
        return res.status(500).json({ error: "Serviço de e-mail indisponível." });
      }
      console.error("Erro ao enviar e-mail:", error instanceof Error ? error.message : error);
      return res.status(500).json({ error: "Erro ao enviar e-mail." });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
