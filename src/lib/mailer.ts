import nodemailer from "nodemailer";

type MailMessage = {
  to: string;
  subject: string;
  text: string;
};

export type AdminBroadcastResult = {
  accepted: string[];
  rejected: string[];
};

function createTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  const missing = [
    !host && "SMTP_HOST",
    !user && "SMTP_USER",
    !pass && "SMTP_PASS",
  ].filter(Boolean);
  if (missing.length || !Number.isInteger(port) || port < 1 || port > 65535) {
    console.warn("Email notification skipped: invalid SMTP configuration", {
      missing,
      invalidPort: !Number.isInteger(port) || port < 1 || port > 65535,
    });
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

async function sendMail(message: MailMessage) {
  const from = process.env.SMTP_FROM;
  const transport = createTransport();
  if (!from || !transport) {
    if (!from) console.warn("Email notification skipped: SMTP_FROM is not configured");
    return;
  }

  try {
    await transport.sendMail({
      from: `${process.env.SMTP_FROM_NAME || "AcctMarket"} <${from}>`,
      ...message,
    });
  } catch (error) {
    const details = error && typeof error === "object"
      ? error as { code?: unknown; responseCode?: unknown; command?: unknown; message?: unknown }
      : null;
    console.error("Email notification could not be delivered", {
      code: typeof details?.code === "string" ? details.code : undefined,
      responseCode: typeof details?.responseCode === "number" ? details.responseCode : undefined,
      command: typeof details?.command === "string" ? details.command : undefined,
      message: typeof details?.message === "string" ? details.message.slice(0, 300) : "Unknown SMTP error",
    });
  }
}

export async function sendAdminBroadcast(input: {
  recipients: string[];
  subject: string;
  text: string;
}): Promise<AdminBroadcastResult> {
  const from = process.env.SMTP_FROM;
  const transport = createTransport();
  if (!from || !transport) throw new Error("Email sending is not configured");
  if (input.recipients.length === 0) throw new Error("No recipients selected");

  try {
    const result = await transport.sendMail({
      from: `${process.env.SMTP_FROM_NAME || "AcctMarket"} <${from}>`,
      to: "undisclosed-recipients:;",
      bcc: input.recipients,
      subject: input.subject,
      text: input.text,
    });
    return {
      accepted: result.accepted.map(String),
      rejected: result.rejected.map(String),
    };
  } catch (error) {
    const details = error && typeof error === "object"
      ? error as { code?: unknown; responseCode?: unknown; command?: unknown; message?: unknown }
      : null;
    console.error("Admin broadcast email failed", {
      code: typeof details?.code === "string" ? details.code : undefined,
      responseCode: typeof details?.responseCode === "number" ? details.responseCode : undefined,
      command: typeof details?.command === "string" ? details.command : undefined,
      message: typeof details?.message === "string" ? details.message.slice(0, 300) : "Unknown SMTP error",
    });
    throw new Error("Brevo could not accept the email. Check server logs and Brevo transactional logs.");
  }
}

export async function notifyAdminOfSignup(input: {
  name: string;
  email: string;
  createdAt: Date;
}) {
  const to = process.env.MANUAL_TRANSFER_ALERT_EMAIL;
  if (!to) {
    console.warn("Signup alert skipped: MANUAL_TRANSFER_ALERT_EMAIL is not configured");
    return;
  }

  await sendMail({
    to,
    subject: "New user signup",
    text: [
      "A new user has created an account.",
      "",
      `Name: ${input.name}`,
      `Email: ${input.email}`,
      `Signed up: ${input.createdAt.toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}`,
    ].join("\n"),
  });
}

export async function notifyAdminOfFunding(input: {
  amount: number;
  senderName: string;
  customerName: string | null;
  customerEmail: string;
  reference: string;
  createdAt: Date;
}) {
  const to = process.env.MANUAL_TRANSFER_ALERT_EMAIL;
  if (!to) {
    console.warn("Funding alert skipped: MANUAL_TRANSFER_ALERT_EMAIL is not configured");
    return;
  }

  await sendMail({
    to,
    subject: `Manual transfer awaiting review: ₦${input.amount.toLocaleString("en-NG")}`,
    text: [
      "A customer says they sent a wallet-funding transfer. Confirm it in your bank account before approving.",
      "",
      `Amount: ₦${input.amount.toLocaleString("en-NG")}`,
      `Sender account name: ${input.senderName}`,
      `Customer: ${input.customerName || "Customer"}`,
      `Customer email: ${input.customerEmail}`,
      `Reference: ${input.reference}`,
      `Submitted: ${input.createdAt.toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}`,
      "",
      "Review this request in the admin Funding page.",
    ].join("\n"),
  });
}

export async function notifyCustomerOfFundingDecision(input: {
  email: string;
  name: string | null;
  amount: number;
  reference: string | null;
  decision: "approved" | "declined";
}) {
  const approved = input.decision === "approved";
  await sendMail({
    to: input.email,
    subject: approved ? "Your wallet funding was approved" : "Your wallet funding was declined",
    text: [
      `Hello ${input.name || "there"},`,
      "",
      approved
        ? `Your wallet funding request for ₦${input.amount.toLocaleString("en-NG")} has been approved and your wallet has been credited.`
        : `Your wallet funding request for ₦${input.amount.toLocaleString("en-NG")} was declined. Please contact support if you believe this is a mistake.`,
      input.reference ? `Reference: ${input.reference}` : "",
      "",
      "AcctMarket",
    ].filter(Boolean).join("\n"),
  });
}
