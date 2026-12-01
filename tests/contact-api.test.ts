import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/contact/route";
import { db, initDb } from "@/db";
import { contactMessages } from "@/db/schema";
import { eq } from "drizzle-orm";
import * as discordModule from "@/lib/utils/discord";

describe("POST /api/contact", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await initDb();
  });

  it("rejects missing required fields with 400", async () => {
    const req = new NextRequest("http://localhost:3000/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "", email: "bad-email", message: "" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("silently accepts honeypot spam without saving or alerting Discord", async () => {
    const alertSpy = vi.spyOn(discordModule, "sendContactMessageDiscordAlert");

    const req = new NextRequest("http://localhost:3000/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Spam Bot",
        email: "bot@spam.example",
        message: "Buy cheap stuff",
        website: "http://spam.example",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("saves valid message to contact_messages and fires Discord alert", async () => {
    const alertSpy = vi
      .spyOn(discordModule, "sendContactMessageDiscordAlert")
      .mockResolvedValue({ sent: true });

    const req = new NextRequest("http://localhost:3000/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Maya Collector",
        email: "maya@example.com",
        topic: "Bookmark Donation",
        message: "Would love to donate three vintage Pacific Northwest bookmarks.",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.id).toBeDefined();

    try {
      const saved = await db
        .select()
        .from(contactMessages)
        .where(eq(contactMessages.id, data.id));
      expect(saved).toHaveLength(1);
      expect(saved[0].name).toBe("Maya Collector");
      expect(saved[0].topic).toBe("Bookmark Donation");
      expect(saved[0].isRead).toBe(false);

      expect(alertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          messageId: data.id,
          name: "Maya Collector",
          email: "maya@example.com",
          topic: "Bookmark Donation",
        })
      );
    } finally {
      await db.delete(contactMessages).where(eq(contactMessages.id, data.id));
    }
  });
});
