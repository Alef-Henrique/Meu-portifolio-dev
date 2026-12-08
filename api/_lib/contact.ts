// Lógica compartilhada do formulário de contato.
// Usada pela função serverless da Vercel (api/contact.ts) e pelo servidor Express (server.ts).
// Arquivos em api/ com prefixo "_" não viram rotas na Vercel.
import nodemailer from "nodemailer";

export interface ContactInput {
  name: string;
  email: string;
  message: string;
}

export type ValidationResult =
  | { ok: true; data: ContactInput }
  | { ok: false; error: string };

const LIMITS = { name: 100, email: 254, message: 5000 } as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Nome do campo "isca" (honeypot): invisível para pessoas, robôs costumam preencher. */
export const HONEYPOT_FIELD = "website";

export function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (char) => entities[char]);
}

export function isHoneypotFilled(body: unknown): boolean {
  const value = (body as Record<string, unknown> | null | undefined)?.[HONEYPOT_FIELD];
  return typeof value === "string" && value.trim() !== "";
}

export function validateContact(body: unknown): ValidationResult {
  const { name, email, message } = (body ?? {}) as Record<string, unknown>;

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof message !== "string" ||
    !name.trim() ||
    !email.trim() ||
    !message.trim()
  ) {
    return { ok: false, error: "Preencha todos os campos corretamente." };
  }

  const data = { name: name.trim(), email: email.trim(), message: message.trim() };

  if (
    data.name.length > LIMITS.name ||
    data.email.length > LIMITS.email ||
    data.message.length > LIMITS.message ||
    !EMAIL_RE.test(data.email) ||
    /[\r\n]/.test(data.email)
  ) {
    return { ok: false, error: "Dados inválidos ou acima do limite permitido." };
  }

  return { ok: true, data };
}

// --- Rate limiting (memória do processo) ---
// No Express é global ao servidor. Na Vercel vale por instância da função:
// reduz abuso, mas não substitui uma solução distribuída (ex.: Upstash, Turnstile).
const WINDOW_MS = 10 * 60 * 1000; // 10 minutos
const MAX_REQUESTS = 5;
const hits = new Map<string, number[]>();

export function isRateLimited(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);

  if (recent.length >= MAX_REQUESTS) {
    hits.set(key, recent);
    return true;
  }

  recent.push(now);
  hits.set(key, recent);

  if (hits.size > 5000) {
    for (const [k, times] of hits) {
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }

  return false;
}

export function getClientIp(
  headers: Record<string, string | string[] | undefined>,
  fallback?: string
): string {
  const forwarded = headers["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return first?.split(",")[0]?.trim() || fallback || "unknown";
}

export class ContactConfigError extends Error {}

export async function sendContactEmail(data: ContactInput): Promise<void> {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    throw new ContactConfigError("Credenciais de e-mail não configuradas.");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  // Remove caracteres que poderiam quebrar o cabeçalho "From".
  const safeName = data.name.replace(/[\r\n"<>]/g, " ").trim();

  await transporter.sendMail({
    from: { name: `Portfólio - ${safeName}`, address: user },
    to: user,
    replyTo: data.email,
    subject: "Nova mensagem do site",
    text: `Nome: ${data.name}\nEmail: ${data.email}\nMensagem:\n${data.message}`,
    html: `
      <h2>Nova mensagem</h2>
      <p><b>Nome:</b> ${escapeHtml(data.name)}</p>
      <p><b>Email:</b> ${escapeHtml(data.email)}</p>
      <p><b>Mensagem:</b></p>
      <p>${escapeHtml(data.message).replace(/\n/g, "<br>")}</p>
    `,
  });
}
