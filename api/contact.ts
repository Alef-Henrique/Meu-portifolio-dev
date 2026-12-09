import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  ContactConfigError,
  getClientIp,
  isHoneypotFilled,
  isRateLimited,
  sendContactEmail,
  validateContact,
} from "./_lib/contact.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }

  // Robô preencheu o campo isca: responde sucesso sem enviar nada.
  if (isHoneypotFilled(req.body)) {
    return res.status(200).json({ success: true });
  }

  const ip = getClientIp(req.headers, req.socket?.remoteAddress);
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
    return res.status(200).json({ success: true });
  } catch (error) {
    if (error instanceof ContactConfigError) {
      console.error(error.message);
      return res.status(500).json({ error: "Serviço de e-mail indisponível." });
    }
    console.error("Erro ao enviar e-mail:", error instanceof Error ? error.message : error);
    return res.status(500).json({ error: "Erro ao enviar e-mail." });
  }
}
