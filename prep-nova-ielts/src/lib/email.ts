export class EmailConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailConfigurationError";
  }
}

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export async function sendEmail(message: EmailMessage) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new EmailConfigurationError(
      "Email is not configured. Add RESEND_API_KEY and EMAIL_FROM.",
    );
  }

  const replyTo = process.env.SUPPORT_EMAIL?.trim();
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html ?? textToHtml(message.text),
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Email delivery failed (${response.status}): ${detail.slice(0, 300)}`,
    );
  }
}

export async function sendPasswordResetEmail(input: {
  email: string;
  resetUrl: string;
  name?: string | null;
}) {
  await sendEmail({
    to: input.email,
    subject: "Reset your PrepNova IELTS password",
    text: [
      `Hello${input.name ? ` ${input.name}` : ""},`,
      "",
      "Use this secure link to reset your password. It expires in one hour:",
      input.resetUrl,
      "",
      "If you did not request this, you can ignore this email.",
    ].join("\n"),
  });
}

export async function sendVerificationEmail(input: {
  email: string;
  verifyUrl: string;
  name?: string | null;
}) {
  await sendEmail({
    to: input.email,
    subject: "Confirm your PrepNova IELTS email",
    text: [
      `Hello${input.name ? ` ${input.name}` : ""},`,
      "",
      "Welcome to PrepNova IELTS. Confirm your email address to activate your account.",
      "This link expires in 24 hours:",
      input.verifyUrl,
      "",
      "If you did not create an account, you can ignore this email.",
    ].join("\n"),
  });
}

export async function sendWelcomeEmail(input: {
  email: string;
  name?: string | null;
  appUrl: string;
}) {
  await sendEmail({
    to: input.email,
    subject: "Your PrepNova IELTS account is ready",
    text: [
      `Hello${input.name ? ` ${input.name}` : ""},`,
      "",
      "Your email is confirmed and your account is active.",
      "Start with the diagnostic test to get a personalised study plan:",
      `${input.appUrl}/tests/diagnostic`,
      "",
      "Good luck with your IELTS preparation!",
    ].join("\n"),
  });
}

function textToHtml(text: string) {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const linked = escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" style="color:#2563eb">$1</a>',
  );
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0f172a">${linked
    .split("\n")
    .join("<br>")}</div>`;
}
