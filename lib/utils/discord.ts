export interface DiscordTradeItem {
  id: string;
  title: string;
  bookstoreName?: string;
  category?: string;
  accessionNo?: string;
  frontImageUrl?: string;
  quantity?: number;
}

export interface DiscordTradeProposalNotification {
  proposalId: string;
  collectorName: string;
  collectorEmail: string;
  offeredItems: string;
  offeredImages?: string[];
  requestedItems: DiscordTradeItem[];
  appUrl?: string;
}

export interface DiscordContactMessageNotification {
  messageId: string;
  name: string;
  email: string;
  topic?: string;
  message: string;
  appUrl?: string;
}

function truncateText(text: string, maxLen: number): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

export function resolveBaseAppUrl(explicitUrl?: string): string {
  if (explicitUrl && explicitUrl.trim()) {
    return explicitUrl.trim().replace(/\/+$/, "");
  }
  if (process.env.NEXT_PUBLIC_APP_URL && process.env.NEXT_PUBLIC_APP_URL.trim()) {
    return process.env.NEXT_PUBLIC_APP_URL.trim().replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }
  return "http://localhost:3000";
}

export function getTradesDiscordWebhookUrl(): string | undefined {
  const specific = process.env.DISCORD_TRADES_WEBHOOK_URL?.trim();
  if (specific) return specific;
  const fallback = process.env.DISCORD_WEBHOOK_URL?.trim();
  return fallback || undefined;
}

export function getContactDiscordWebhookUrl(): string | undefined {
  const specific = process.env.DISCORD_CONTACT_WEBHOOK_URL?.trim();
  if (specific) return specific;
  const fallback = process.env.DISCORD_WEBHOOK_URL?.trim();
  return fallback || undefined;
}

export function buildTradeProposalDiscordPayload(
  input: DiscordTradeProposalNotification
) {
  const baseUrl = resolveBaseAppUrl(input.appUrl);
  const packingSlipUrl = `${baseUrl}/admin/trades/${encodeURIComponent(input.proposalId)}/packing-slip`;
  const adminUrl = `${baseUrl}/admin`;

  const totalCopies = input.requestedItems.reduce(
    (sum, item) => sum + Math.max(1, Number(item.quantity) || 1),
    0
  );

  const checklistLines = input.requestedItems.map((item) => {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const source = item.bookstoreName || item.category || "";
    const acc = item.accessionNo ? ` [${item.accessionNo}]` : "";
    const qtyLabel = qty > 1 ? `**×${qty}**` : `×1`;
    return `☐ ${qtyLabel} — ${item.title}${source ? ` (${source})` : ""}${acc}`;
  });

  const checklistValue = truncateText(
    checklistLines.length > 0 ? checklistLines.join("\n") : "No items listed",
    1020
  );

  const offeredValue = truncateText(input.offeredItems || "No description provided", 1020);
  const photoCount = input.offeredImages?.length || 0;
  const firstAbsolutePhoto = input.offeredImages?.find((u) => /^https?:\/\//i.test(u));

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [
    { name: "Collector", value: truncateText(input.collectorName, 256), inline: true },
    { name: "Email", value: truncateText(input.collectorEmail, 256), inline: true },
    {
      name: `Requested Bookmarks (${totalCopies} ${totalCopies === 1 ? "copy" : "copies"})`,
      value: checklistValue,
      inline: false,
    },
    {
      name: photoCount > 0 ? `Offered in Exchange (+${photoCount} photo${photoCount === 1 ? "" : "s"})` : "Offered in Exchange",
      value: offeredValue,
      inline: false,
    },
    {
      name: "Quick Links",
      value: `[🖨️ Open Printable Packing Slip](${packingSlipUrl})  •  [🗂️ Review in Curator's Cabinet](${adminUrl})`,
      inline: false,
    },
  ];

  return {
    username: "Bookmark Archive Curator Bot",
    content: `📬 **New Trade Proposal** from **${input.collectorName}** (${totalCopies} ${totalCopies === 1 ? "copy" : "copies"} requested)`,
    embeds: [
      {
        title: `Trade Proposal #${input.proposalId}`,
        url: packingSlipUrl,
        color: 0x2563eb, // Risograph Cobalt Blue
        fields,
        ...(firstAbsolutePhoto ? { thumbnail: { url: firstAbsolutePhoto } } : {}),
        footer: {
          text: "The Bookstore Bookmark Archive · Packing Slip Ready",
        },
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

export function buildContactMessageDiscordPayload(
  input: DiscordContactMessageNotification
) {
  const baseUrl = resolveBaseAppUrl(input.appUrl);
  const adminUrl = `${baseUrl}/admin`;
  const topicLabel = input.topic?.trim() || "General Inquiry";

  return {
    username: "Bookmark Archive Contact Bot",
    content: `✉️ **New Website Message** from **${input.name}** (${topicLabel})`,
    embeds: [
      {
        title: topicLabel,
        color: 0xf43f7a, // Risograph Rose Pink
        fields: [
          { name: "From", value: truncateText(input.name, 256), inline: true },
          { name: "Reply Email", value: truncateText(input.email, 256), inline: true },
          { name: "Message", value: truncateText(input.message, 1020), inline: false },
          {
            name: "Curator's Cabinet",
            value: `[🗂️ View in Messages Inbox](${adminUrl})`,
            inline: false,
          },
        ],
        footer: {
          text: `The Bookstore Bookmark Archive · Ref ${input.messageId}`,
        },
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

async function postToDiscordWebhook(
  webhookUrl: string | undefined,
  payload: unknown
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  if (!webhookUrl) {
    return { sent: false, skipped: true };
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      console.error(`Discord webhook failed (${res.status}):`, errText);
      return { sent: false, error: `HTTP ${res.status}: ${errText}` };
    }

    return { sent: true };
  } catch (err: any) {
    console.error("Discord webhook network error:", err);
    return { sent: false, error: err?.message || "Network error" };
  }
}

export async function sendTradeProposalDiscordAlert(
  input: DiscordTradeProposalNotification
) {
  const webhookUrl = getTradesDiscordWebhookUrl();
  const payload = buildTradeProposalDiscordPayload(input);
  return postToDiscordWebhook(webhookUrl, payload);
}

export async function sendContactMessageDiscordAlert(
  input: DiscordContactMessageNotification
) {
  const webhookUrl = getContactDiscordWebhookUrl();
  const payload = buildContactMessageDiscordPayload(input);
  return postToDiscordWebhook(webhookUrl, payload);
}
