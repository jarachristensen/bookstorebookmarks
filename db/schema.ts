import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { relations } from "drizzle-orm";

export interface BookstoreLocation {
  id: string;
  label: string; // "1st Location", "2nd Location", "3rd Location", "New Location / Branch", "Current Location", etc.
  streetAddress: string;
  city: string;
  stateProvince?: string;
  country?: string;
  yearsActive?: string; // e.g. "1950–1955"
  isMovedFrom?: boolean; // toggled true if bookstore moved from here to next address
  isCurrent?: boolean;
  notes?: string;
}

export interface CustomTimelineEvent {
  id: string;
  year: number;
  label: string; // e.g. "Grand Opening", "Awarded Best Bookstore in SF", "Relocated"
  description: string;
  mediaId?: string; // ID of linked archival media
  mediaUrl?: string; // Direct image URL if custom
  mediaCaption?: string;
  type?: "opening" | "relocation" | "closure" | "press" | "milestone";
}

export const bookstores = sqliteTable("bookstores", {
  id: text("id").primaryKey(), // slug like 'gotham-book-mart'
  name: text("name").notNull(),
  city: text("city").notNull(),
  stateProvince: text("state_province"),
  country: text("country").notNull(),
  streetAddress: text("street_address"),
  locations: text("locations"), // JSON stringified BookstoreLocation[]
  timelineEvents: text("timeline_events"), // JSON stringified CustomTimelineEvent[]
  isFlagship: integer("is_flagship", { mode: "boolean" }).default(false),
  flagshipId: text("flagship_id"), // parent flagship bookstore ID if this is a branch
  storeType: text("store_type").notNull().default("independent"), // 'independent' | 'chain' | 'online'
  formerNames: text("former_names"), // e.g. "Smith's Used Books (1982–1998)"
  predecessorId: text("predecessor_id"), // previous bookstore in this space/lineage
  chainName: text("chain_name"), // brand or chain group name (e.g. "Borders Book Shop")
  branchLabel: text("branch_label"), // e.g. "Ann Arbor Flagship", "Chestnut Hill Branch"
  yearOpened: integer("year_opened").notNull(),
  yearClosed: integer("year_closed"),
  isStillOperating: integer("is_still_operating", { mode: "boolean" }).notNull().default(false),
  founders: text("founders"),
  specialties: text("specialties"), // JSON stringified array: string[]
  historicalBlurb: text("historical_blurb").notNull(),
  notablePatronsTrivia: text("notable_patrons_trivia"), // JSON stringified array: string[]
  websiteUrl: text("website_url"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const bookmarks = sqliteTable("bookmarks", {
  id: text("id").primaryKey(), // slug like 'gotham-wise-men-fish-here'
  bookstoreId: text("bookstore_id")
    .notNull()
    .references(() => bookstores.id, { onDelete: "cascade" }),
  additionalBookstoreIds: text("additional_bookstore_ids"), // JSON stringified array of extra bookstore IDs linked to this single bookmark
  title: text("title").notNull(),
  accessionNo: text("accession_no").notNull().unique(),
  frontImageUrl: text("front_image_url").notNull(),
  backImageUrl: text("back_image_url"),
  yearProduced: integer("year_produced"),
  material: text("material").notNull(),
  dimensions: text("dimensions").notNull(),
  condition: text("condition").notNull(),
  acquisitionDate: text("acquisition_date"),
  acquisitionNotes: text("acquisition_notes"),
  isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
  isBooksellerTicket: integer("is_bookseller_ticket", { mode: "boolean" }).notNull().default(false),
  tradeQuantity: integer("trade_quantity").notNull().default(0),
  tradeCondition: text("trade_condition"),
  tradePhotos: text("trade_photos"), // JSON stringified array of extra duplicate photo URLs (Bazaar only)
  displayOrder: integer("display_order").notNull().default(0),
  accentColor: text("accent_color"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const archivalMedia = sqliteTable("archival_media", {
  id: text("id").primaryKey(),
  bookstoreId: text("bookstore_id")
    .notNull()
    .references(() => bookstores.id, { onDelete: "cascade" }),
  mediaType: text("media_type").notNull(), // 'photo' | 'newspaper' | 'ephemera'
  imageUrl: text("image_url").notNull(),
  caption: text("caption").notNull(),
  sourcePublication: text("source_publication"),
  publicationDate: text("publication_date"),
  transcriptionText: text("transcription_text"),
  isStorefront: integer("is_storefront", { mode: "boolean" }).notNull().default(false),
  mediaTag: text("media_tag"), // 'storefront' | 'interior' | 'exterior' | 'press' | 'ephemera'
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

// Relations
export const bookstoresRelations = relations(bookstores, ({ many }) => ({
  bookmarks: many(bookmarks),
  archivalMedia: many(archivalMedia),
}));

export const bookmarksRelations = relations(bookmarks, ({ one }) => ({
  bookstore: one(bookstores, {
    fields: [bookmarks.bookstoreId],
    references: [bookstores.id],
  }),
}));

export const archivalMediaRelations = relations(archivalMedia, ({ one }) => ({
  bookstore: one(bookstores, {
    fields: [archivalMedia.bookstoreId],
    references: [bookstores.id],
  }),
}));

export const pageContent = sqliteTable("page_content", {
  id: text("id").primaryKey(), // `${pageSlug}_${sectionKey}`
  pageSlug: text("page_slug").notNull(), // 'about' | 'partners' | 'contact'
  sectionKey: text("section_key").notNull(),
  contentMarkdown: text("content_markdown").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const tradeProposals = sqliteTable("trade_proposals", {
  id: text("id").primaryKey(),
  collectorName: text("collector_name").notNull(),
  collectorEmail: text("collector_email").notNull(),
  offeredItems: text("offered_items").notNull(),
  offeredImages: text("offered_images"), // JSON stringified array of image URLs
  requestedBookmarkIds: text("requested_bookmark_ids").notNull(), // JSON stringified array of bookmark IDs

  requestedBookmarksSnapshot: text("requested_bookmarks_snapshot").notNull(), // JSON stringified array of bookmark objects
  status: text("status").notNull().default("pending"), // 'pending' | 'accepted' | 'declined' | 'completed'
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const nonBookstoreBookmarks = sqliteTable("non_bookstore_bookmarks", {
  id: text("id").primaryKey(), // slug or nanoid
  title: text("title").notNull(),
  category: text("category").notNull().default("General Ephemera"), // Legacy single category
  tags: text("tags"), // JSON array of tag strings e.g. '["Libraries", "Vintage"]'
  frontImageUrl: text("front_image_url").notNull(),
  backImageUrl: text("back_image_url"),
  tradeQuantity: integer("trade_quantity").notNull().default(1),
  tradeCondition: text("trade_condition"),
  tradePhotos: text("trade_photos"), // JSON stringified array of extra duplicate photo URLs (Bazaar only)
  dimensions: text("dimensions").default("2\" × 7\""),
  material: text("material").default("Printed Cardstock"),
  condition: text("condition").default("Collectible"),
  notes: text("notes"),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const nonBookstoreTags = sqliteTable("non_bookstore_tags", {
  id: text("id").primaryKey(), // slug or nanoid
  name: text("name").notNull().unique(),
  color: text("color"),
  createdAt: text("created_at").notNull(),
});

export const contactMessages = sqliteTable("contact_messages", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  topic: text("topic").notNull().default("General Inquiry"),
  message: text("message").notNull(),
  isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const bookstoreNews = sqliteTable("bookstore_news", {
  id: text("id").primaryKey(),
  entryType: text("entry_type").notNull(), // 'birth' | 'obituary'
  bookstoreName: text("bookstore_name").notNull(),
  city: text("city").notNull(),
  stateProvince: text("state_province"),
  country: text("country").notNull().default("United States"),
  year: integer("year").notNull(),
  eventDate: text("event_date"), // e.g. "March 2026" or "Nov 15, 2026"
  yearsOperating: text("years_operating"), // e.g. "1978–2026 (48 years)"
  headline: text("headline"),
  summary: text("summary").notNull(),
  sourceName: text("source_name"),
  sourceUrl: text("source_url"),
  imageUrl: text("image_url"),
  bookstoreId: text("bookstore_id"), // optional link to an existing bookstore in the archive
  isHidden: integer("is_hidden", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type Bookstore = typeof bookstores.$inferSelect;
export type NewBookstore = typeof bookstores.$inferInsert;

export type Bookmark = typeof bookmarks.$inferSelect;
export type NewBookmark = typeof bookmarks.$inferInsert;

export type NonBookstoreBookmark = typeof nonBookstoreBookmarks.$inferSelect;
export type NewNonBookstoreBookmark = typeof nonBookstoreBookmarks.$inferInsert;

export type NonBookstoreTag = typeof nonBookstoreTags.$inferSelect;
export type NewNonBookstoreTag = typeof nonBookstoreTags.$inferInsert;

export type ArchivalMedia = typeof archivalMedia.$inferSelect;
export type NewArchivalMedia = typeof archivalMedia.$inferInsert;

export type PageContent = typeof pageContent.$inferSelect;
export type NewPageContent = typeof pageContent.$inferInsert;

export type TradeProposal = typeof tradeProposals.$inferSelect;
export type NewTradeProposal = typeof tradeProposals.$inferInsert;

export type ContactMessage = typeof contactMessages.$inferSelect;
export type NewContactMessage = typeof contactMessages.$inferInsert;

export type BookstoreNewsEntry = typeof bookstoreNews.$inferSelect;
export type NewBookstoreNewsEntry = typeof bookstoreNews.$inferInsert;


