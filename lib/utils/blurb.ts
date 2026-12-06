/**
 * Strips legacy auto-prefilled placeholder headings and stub text
 * from bookstore `historicalBlurb` markdown so empty/default stories
 * stay clean and real stories don't show the generic boilerplate header.
 */
export function cleanHistoricalBlurb(raw?: string | null): string {
  if (!raw) return "";

  const cleaned = raw
    .replace(
      /^\s*#{0,6}\s*Bookstore Heritage\s*(?:&|&amp;|and)\s*Cultural Story\s*$/gim,
      ""
    )
    .replace(
      /^\s*Write your historical research blurb here\.{0,3}\s*$/gim,
      ""
    )
    .trim();

  return cleaned;
}
