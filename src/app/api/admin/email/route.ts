import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendAdminBroadcast } from "@/lib/mailer";

export const maxDuration = 60;

async function isAdmin() {
  const session = await getServerSession(authOptions);
  return (session?.user as { role?: string } | undefined)?.role === "ADMIN";
}

export async function GET(req: NextRequest) {
  if (!await isAdmin()) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const search = new URL(req.url).searchParams.get("search")?.trim() || "";
  const where = {
    role: "USER" as const,
    ...(search ? {
      OR: [
        { name: { contains: search, mode: "insensitive" as const } },
        { email: { contains: search, mode: "insensitive" as const } },
      ],
    } : {}),
  };
  const [users, matchCount, totalCustomers] = await Promise.all([
    prisma.user.findMany({
      where,
      select: { id: true, name: true, email: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.user.count({ where }),
    prisma.user.count({ where: { role: "USER" } }),
  ]);

  return NextResponse.json({ users, matchCount, totalCustomers });
}

export async function POST(req: NextRequest) {
  if (!await isAdmin()) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = await req.json();
    const scope = body.scope;
    const subject = typeof body.subject === "string"
      ? body.subject.trim().replace(/[\r\n]+/g, " ")
      : "";
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (![
      "all",
      "selected",
    ].includes(scope)) return NextResponse.json({ error: "Choose all users or selected users" }, { status: 400 });
    if (!subject || subject.length > 150) {
      return NextResponse.json({ error: "Subject is required and must be 150 characters or fewer" }, { status: 400 });
    }
    if (!text || text.length > 10000) {
      return NextResponse.json({ error: "Message is required and must be 10,000 characters or fewer" }, { status: 400 });
    }
    if (scope === "all" && body.confirmAll !== true) {
      return NextResponse.json({ error: "Confirm before sending to all users" }, { status: 400 });
    }

    const selectedIds = Array.isArray(body.userIds)
      ? Array.from(new Set(body.userIds.filter((id: unknown): id is string => typeof id === "string")))
      : [];
    if (scope === "selected" && selectedIds.length === 0) {
      return NextResponse.json({ error: "Select at least one user" }, { status: 400 });
    }

    const users = await prisma.user.findMany({
      where: scope === "all" ? { role: "USER" } : { role: "USER", id: { in: selectedIds } },
      select: { email: true },
    });
    if (users.length === 0) return NextResponse.json({ error: "No customer recipients found" }, { status: 400 });

    const result = await sendAdminBroadcast({
      recipients: users.map((user: { email: string }) => user.email),
      subject,
      text,
    });
    const status = result.accepted.length === 0 ? 502 : result.rejected.length > 0 ? 207 : 200;
    return NextResponse.json({
      success: result.rejected.length === 0,
      recipientCount: users.length,
      acceptedCount: result.accepted.length,
      rejectedCount: result.rejected.length,
    }, { status });
  } catch (error) {
    console.error("Admin email send failed:", error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Could not send email",
    }, { status: 502 });
  }
}
