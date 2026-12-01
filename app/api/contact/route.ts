import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getAllContactMessages } from "@/lib/db/queries";
import { createContactMessage } from "@/lib/db/mutations";
import { sendContactMessageDiscordAlert } from "@/lib/utils/discord";

export const dynamic = "force-dynamic";

/**
 * GET /api/contact
 * Retrieve all contact messages (Curator session required).
 */
export async function GET() {
  const isAuth = await getAdminSession();
  if (!isAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const messages = await getAllContactMessages();
    return NextResponse.json(messages);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/contact
 * Public endpoint for visitors to message the curator (stored in DB + sent to Discord webhook).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, topic, message, website } = body;

    // Silent honeypot check for automated spam bots
    if (typeof website === "string" && website.trim().length > 0) {
      return NextResponse.json({ success: true, id: "accepted" }, { status: 201 });
    }

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
    }

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ error: "Please enter a message." }, { status: 400 });
    }

    const id = await createContactMessage({
      name,
      email,
      topic: typeof topic === "string" ? topic : "General Inquiry",
      message,
    });

    // Notify Discord (non-blocking)
    try {
      const origin = req.headers?.get("origin") || req.nextUrl?.origin || undefined;
      await sendContactMessageDiscordAlert({
        messageId: id,
        name: name.trim(),
        email: email.trim(),
        topic: typeof topic === "string" && topic.trim() ? topic.trim() : "General Inquiry",
        message: message.trim(),
        appUrl: origin && origin !== "null" ? origin : undefined,
      });
    } catch (discordErr) {
      console.error("Non-blocking Discord contact alert error:", discordErr);
    }

    return NextResponse.json({ success: true, id }, { status: 201 });
  } catch (err: any) {
    console.error("Contact message submission error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to send message." },
      { status: 500 }
    );
  }
}
