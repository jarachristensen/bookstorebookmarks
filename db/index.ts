import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";
import fs from "fs";
import path from "path";

/**
 * Sanitizes and normalizes the Database URL to prevent LibsqlError URL_INVALID.
 */
function sanitizeDatabaseUrl(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== "string" || rawUrl.trim() === "") {
    return "file:data/archive.db";
  }

  // Remove surrounding quotes and whitespace
  let clean = rawUrl.trim().replace(/^["'`]|["'`]$/g, "");

  // Fix common copy-paste typos
  if (clean.startsWith("libsql://https://")) {
    clean = clean.replace("libsql://https://", "libsql://");
  } else if (clean.startsWith("libsql://http://")) {
    clean = clean.replace("libsql://http://", "libsql://");
  } else if (clean.startsWith("https://") && clean.includes("turso.io")) {
    clean = clean.replace("https://", "libsql://");
  } else if (!clean.startsWith("libsql://") && !clean.startsWith("file:") && !clean.startsWith("http://") && !clean.startsWith("https://")) {
    // If user provided just "bookmark-archive-name.turso.io"
    if (clean.includes("turso.io")) {
      clean = `libsql://${clean}`;
    } else {
      clean = `file:${clean}`;
    }
  }

  return clean;
}

function sanitizeAuthToken(rawToken?: string): string | undefined {
  if (!rawToken || typeof rawToken !== "string" || rawToken.trim() === "") {
    return undefined;
  }
  return rawToken.trim().replace(/^["'`]|["'`]$/g, "");
}

const dbUrl = sanitizeDatabaseUrl(process.env.DATABASE_URL);
const authToken = sanitizeAuthToken(process.env.DATABASE_AUTH_TOKEN);

// Ensure data directory exists if using local sqlite file
if (dbUrl.startsWith("file:")) {
  try {
    const filePath = dbUrl.replace("file:", "");
    const dir = path.dirname(path.resolve(process.cwd(), filePath));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch {
    // Ignore file system errors on read-only serverless environments
  }
}

export const client = createClient({
  url: dbUrl,
  authToken: authToken,
});

export const db = drizzle(client, { schema });

/**
 * Helper to initialize the database tables if they do not exist yet,
 * and apply non-destructive schema migrations.
 */
export async function initDb() {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS bookstores (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      state_province TEXT,
      country TEXT NOT NULL,
      street_address TEXT,
      locations TEXT,
      timeline_events TEXT,
      is_flagship INTEGER DEFAULT 0,
      flagship_id TEXT,
      store_type TEXT NOT NULL DEFAULT 'independent',
      former_names TEXT,
      predecessor_id TEXT,
      chain_name TEXT,
      branch_label TEXT,
      year_opened INTEGER NOT NULL,
      year_closed INTEGER,
      is_still_operating INTEGER NOT NULL DEFAULT 0,
      founders TEXT,
      specialties TEXT,
      historical_blurb TEXT NOT NULL,
      notable_patrons_trivia TEXT,
      website_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Migrate bookstores table if locations or timeline_events columns do not exist
  try {
    await client.execute(`ALTER TABLE bookstores ADD COLUMN locations TEXT;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookstores ADD COLUMN timeline_events TEXT;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookstores ADD COLUMN is_flagship INTEGER DEFAULT 0;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookstores ADD COLUMN flagship_id TEXT;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookstores ADD COLUMN chain_name TEXT;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookstores ADD COLUMN branch_label TEXT;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookstores ADD COLUMN store_type TEXT NOT NULL DEFAULT 'independent';`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookstores ADD COLUMN former_names TEXT;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookstores ADD COLUMN predecessor_id TEXT;`);
  } catch (_) {}

  await client.execute(`
    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      bookstore_id TEXT NOT NULL REFERENCES bookstores(id) ON DELETE CASCADE,
      additional_bookstore_ids TEXT,
      title TEXT NOT NULL,
      accession_no TEXT NOT NULL UNIQUE,
      front_image_url TEXT NOT NULL,
      back_image_url TEXT,
      year_produced INTEGER,
      material TEXT NOT NULL,
      dimensions TEXT NOT NULL,
      condition TEXT NOT NULL,
      acquisition_date TEXT,
      acquisition_notes TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_bookseller_ticket INTEGER NOT NULL DEFAULT 0,
      trade_quantity INTEGER NOT NULL DEFAULT 0,
      trade_condition TEXT,
      trade_photos TEXT,
      display_order INTEGER NOT NULL DEFAULT 0,
      accent_color TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Migrate bookmarks table if trade_quantity column does not exist
  try {
    await client.execute(`ALTER TABLE bookmarks ADD COLUMN trade_quantity INTEGER NOT NULL DEFAULT 0;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookmarks ADD COLUMN additional_bookstore_ids TEXT;`);
  } catch (_) {}

  // Migrate bookmarks table if is_bookseller_ticket column does not exist
  try {
    await client.execute(`ALTER TABLE bookmarks ADD COLUMN is_bookseller_ticket INTEGER NOT NULL DEFAULT 0;`);
  } catch (_) {}

  // Migrate bookmarks table for Bazaar-only duplicate condition & photos
  try {
    await client.execute(`ALTER TABLE bookmarks ADD COLUMN trade_condition TEXT;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE bookmarks ADD COLUMN trade_photos TEXT;`);
  } catch (_) {}

  await client.execute(`
    CREATE TABLE IF NOT EXISTS archival_media (
      id TEXT PRIMARY KEY,
      bookstore_id TEXT NOT NULL REFERENCES bookstores(id) ON DELETE CASCADE,
      media_type TEXT NOT NULL,
      image_url TEXT NOT NULL,
      caption TEXT NOT NULL,
      source_publication TEXT,
      publication_date TEXT,
      transcription_text TEXT,
      is_storefront INTEGER NOT NULL DEFAULT 0,
      media_tag TEXT,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  // Migrate archival_media table if is_storefront or media_tag columns do not exist
  try {
    await client.execute(`ALTER TABLE archival_media ADD COLUMN is_storefront INTEGER NOT NULL DEFAULT 0;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE archival_media ADD COLUMN media_tag TEXT;`);
  } catch (_) {}

  await client.execute(`
    CREATE TABLE IF NOT EXISTS page_content (
      id TEXT PRIMARY KEY,
      page_slug TEXT NOT NULL,
      section_key TEXT NOT NULL,
      content_markdown TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS trade_proposals (
      id TEXT PRIMARY KEY,
      collector_name TEXT NOT NULL,
      collector_email TEXT NOT NULL,
      offered_items TEXT NOT NULL,
      offered_images TEXT,
      requested_bookmark_ids TEXT NOT NULL,
      requested_bookmarks_snapshot TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Migrate trade_proposals table if offered_images column does not exist
  try {
    await client.execute(`ALTER TABLE trade_proposals ADD COLUMN offered_images TEXT;`);
  } catch (_) {}


  await client.execute(`
    CREATE TABLE IF NOT EXISTS non_bookstore_bookmarks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General Ephemera',
      tags TEXT,
      front_image_url TEXT NOT NULL,
      back_image_url TEXT,
      trade_quantity INTEGER NOT NULL DEFAULT 1,
      trade_condition TEXT,
      trade_photos TEXT,
      dimensions TEXT DEFAULT '2" × 7"',
      material TEXT DEFAULT 'Printed Cardstock',
      condition TEXT DEFAULT 'Collectible',
      notes TEXT,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  try {
    await client.execute(`ALTER TABLE non_bookstore_bookmarks ADD COLUMN tags TEXT;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE non_bookstore_bookmarks ADD COLUMN trade_condition TEXT;`);
  } catch (_) {}
  try {
    await client.execute(`ALTER TABLE non_bookstore_bookmarks ADD COLUMN trade_photos TEXT;`);
  } catch (_) {}

  await client.execute(`
    CREATE TABLE IF NOT EXISTS non_bookstore_tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      color TEXT,
      created_at TEXT NOT NULL
    );
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      topic TEXT NOT NULL DEFAULT 'General Inquiry',
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS bookstore_news (
      id TEXT PRIMARY KEY,
      entry_type TEXT NOT NULL,
      bookstore_name TEXT NOT NULL,
      city TEXT NOT NULL,
      state_province TEXT,
      country TEXT NOT NULL DEFAULT 'United States',
      year INTEGER NOT NULL,
      event_date TEXT,
      years_operating TEXT,
      headline TEXT,
      summary TEXT NOT NULL,
      source_name TEXT,
      source_url TEXT,
      image_url TEXT,
      bookstore_id TEXT,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  try {
    await client.execute(`ALTER TABLE bookstore_news ADD COLUMN is_hidden INTEGER NOT NULL DEFAULT 0;`);
  } catch (_) {}
}
