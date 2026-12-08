import nodemailer from "nodemailer";
import type { VercelRequest, VercelResponse } from "@vercel/node";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  const { name, email, message } = req.body ?? {};

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof message !== "string" ||
    !name.trim() ||
    !email.trim() ||
    !message.trim()
  ) {
    return res.status(400).json({
      error: "Preencha todos os campos corretamente.",
    });
  }

  if (
    name.length > 100 ||
    email.length > 254 ||
    message.length > 5000 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return res.status(400).json({
      error: "Dados inválidos ou acima do limite permitido.",
    });
  }

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.error("Credenciais de e-mail não configuradas.");
    return res.status(500).json({
      error: "Serviço de e-mail indisponível.",
    });
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"Portfólio - ${name.trim()}" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      replyTo: email.trim(),
      subject: "Nova mensagem do site",
      text: `Nome: ${name.trim()}\nEmail: ${email.trim()}\nMensagem: ${message.trim()}`,
      html: `
        <h2>Nova mensagem</h2>
        <p><b>Nome:</b> ${escapeHtml(name.trim())}</p>
        <p><b>Email:</b> ${escapeHtml(email.trim())}</p>
        <p><b>Mensagem:</b></p>
        <p>${escapeHtml(message.trim()).replace(/\n/g, "<br>")}</p>
      `,
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Erro ao enviar e-mail:", error);
    return res.status(500).json({
      error: "Erro ao enviar email",
    });
  }
}