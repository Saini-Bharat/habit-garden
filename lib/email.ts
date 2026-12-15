import { Resend } from "resend";

export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not set");
  const from = process.env.EMAIL_FROM || "Habit Garden <onboarding@resend.dev>";
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({ from, to: input.to, subject: input.subject, html: input.html });
  if (error) throw new Error(`Email send failed: ${error.message}`);
}
