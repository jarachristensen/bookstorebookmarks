import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  buildTradeProposalDiscordPayload,
  buildContactMessageDiscordPayload,
  sendTradeProposalDiscordAlert,
  sendContactMessageDiscordAlert,
  getTradesDiscordWebhookUrl,
  getContactDiscordWebhookUrl,
} from "@/lib/utils/discord";

describe("Discord Webhook Notifications", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    delete process.env.DISCORD_WEBHOOK_URL;
    delete process.env.DISCORD_TRADES_WEBHOOK_URL;
    delete process.env.DISCORD_CONTACT_WEBHOOK_URL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("builds a rich trade proposal payload with quantities and packing slip link", () => {
    const payload = buildTradeProposalDiscordPayload({
      proposalId: "trade-42",
      collectorName: "Alice Archivist",
      collectorEmail: "alice@example.com",
      offeredItems: "Two 1970s San Francisco bookshop bookmarks",
      offeredImages: ["https://example.com/offer1.jpg"],
      requestedItems: [
        {
          id: "bm-1",
          title: "City Lights Pocket Poets",
          bookstoreName: "City Lights Books",
          accessionNo: "BM-010",
          quantity: 2,
        },
        {
          id: "bm-2",
          title: "Powell's Portland",
          bookstoreName: "Powell's Books",
          quantity: 1,
        },
      ],
      appUrl: "https://bookstorebookmarks.com",
    });

    expect(payload.content).toContain("Alice Archivist");
    expect(payload.content).toContain("3 copies requested");
    expect(payload.embeds).toHaveLength(1);
    const embed = payload.embeds[0];
    expect(embed.url).toBe("https://bookstorebookmarks.com/admin/trades/trade-42/packing-slip");

    const requestedField = embed.fields.find((f) => f.name.includes("Requested Bookmarks"));
    expect(requestedField?.value).toContain("**×2**");
    expect(requestedField?.value).toContain("City Lights Pocket Poets");
    expect(requestedField?.value).toContain("×1 — Powell's Portland");

    const linksField = embed.fields.find((f) => f.name === "Quick Links");
    expect(linksField?.value).toContain("/admin/trades/trade-42/packing-slip");
  });

  it("builds a clean contact message payload", () => {
    const payload = buildContactMessageDiscordPayload({
      messageId: "msg-99",
      name: "Bob Reader",
      email: "bob@example.com",
      topic: "Bookmark Donation",
      message: "I have a stack of 1960s Boston bookstore bookmarks to donate!",
      appUrl: "https://bookstorebookmarks.com",
    });

    expect(payload.content).toContain("Bob Reader");
    expect(payload.content).toContain("Bookmark Donation");
    expect(payload.embeds[0].fields.some((f) => f.value.includes("1960s Boston"))).toBe(true);
  });

  it("routes channel-specific webhooks with fallback to DISCORD_WEBHOOK_URL", () => {
    process.env.DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/shared";
    expect(getTradesDiscordWebhookUrl()).toBe("https://discord.com/api/webhooks/shared");
    expect(getContactDiscordWebhookUrl()).toBe("https://discord.com/api/webhooks/shared");

    process.env.DISCORD_TRADES_WEBHOOK_URL = "https://discord.com/api/webhooks/trades";
    process.env.DISCORD_CONTACT_WEBHOOK_URL = "https://discord.com/api/webhooks/contact";
    expect(getTradesDiscordWebhookUrl()).toBe("https://discord.com/api/webhooks/trades");
    expect(getContactDiscordWebhookUrl()).toBe("https://discord.com/api/webhooks/contact");
  });

  it("skips gracefully when no webhook URL is configured", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const result = await sendTradeProposalDiscordAlert({
      proposalId: "trade-skip",
      collectorName: "Test",
      collectorEmail: "test@example.com",
      offeredItems: "Bookmarks",
      requestedItems: [{ id: "1", title: "Test BM", quantity: 1 }],
    });

    expect(result.sent).toBe(false);
    expect(result.skipped).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("dispatches POST request to Discord webhook and handles errors non-blockingly", async () => {
    process.env.DISCORD_CONTACT_WEBHOOK_URL = "https://discord.com/api/webhooks/contact-test";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response("Rate limited", { status: 429 }));

    const okResult = await sendContactMessageDiscordAlert({
      messageId: "msg-1",
      name: "Jane",
      email: "jane@example.com",
      message: "Hello!",
    });
    expect(okResult.sent).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://discord.com/api/webhooks/contact-test",
      expect.objectContaining({ method: "POST" })
    );

    const errResult = await sendContactMessageDiscordAlert({
      messageId: "msg-2",
      name: "Jane",
      email: "jane@example.com",
      message: "Hello again!",
    });
    expect(errResult.sent).toBe(false);
    expect(errResult.error).toContain("429");
  });
});
