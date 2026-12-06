import {
  pgTable,
  serial,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    type: text("type").notNull().default("xtream"), // xtream | m3u
    baseUrl: text("base_url").notNull().default(""),
    username: text("username").notNull().default(""),
    password: text("password").notNull().default(""),
    playlistUrl: text("playlist_url").notNull().default(""),
    xmltvUrl: text("xmltv_url").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    expiryDate: text("expiry_date").notNull().default(""),
    maxConnections: text("max_connections").notNull().default(""),
    info: jsonb("info").notNull().default({}),
    lastSync: timestamp("last_sync"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("subs_active_idx").on(t.isActive)]
);

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    subId: integer("sub_id").notNull(),
    kind: text("kind").notNull(), // live | radio | movie | series
    xtreamId: text("xtream_id").notNull().default(""),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("cat_uniq").on(t.subId, t.kind, t.xtreamId)]
);

export const channels = pgTable(
  "channels",
  {
    id: serial("id").primaryKey(),
    subId: integer("sub_id").notNull(),
    categoryId: integer("category_id"),
    kind: text("kind").notNull().default("live"), // live | radio
    xtreamId: text("xtream_id").notNull().default(""),
    name: text("name").notNull(),
    icon: text("icon").notNull().default(""),
    streamUrl: text("stream_url").notNull().default(""),
    quality: text("quality").notNull().default(""),
    epgId: text("epg_id").notNull().default(""),
    catchup: text("catchup").notNull().default(""),
    catchupSource: text("catchup_source").notNull().default(""),
    timeshift: text("timeshift").notNull().default(""),
    tvArchive: integer("tv_archive").notNull().default(0),
  },
  (t) => [
    index("chan_sub_kind_idx").on(t.subId, t.kind),
    index("chan_cat_idx").on(t.categoryId),
    index("chan_name_idx").on(t.name),
  ]
);

export const vodItems = pgTable(
  "vod_items",
  {
    id: serial("id").primaryKey(),
    subId: integer("sub_id").notNull(),
    categoryId: integer("category_id"),
    kind: text("kind").notNull(), // movie | series
    xtreamId: text("xtream_id").notNull().default(""),
    name: text("name").notNull(),
    poster: text("poster").notNull().default(""),
    backdrop: text("backdrop").notNull().default(""),
    rating: text("rating").notNull().default(""),
    year: text("year").notNull().default(""),
    genre: text("genre").notNull().default(""),
    country: text("country").notNull().default(""),
    plot: text("plot").notNull().default(""),
    container: text("container").notNull().default(""),
    addedAt: text("added_at").notNull().default(""),
    streamUrl: text("stream_url").notNull().default(""),
  },
  (t) => [
    index("vod_sub_kind_idx").on(t.subId, t.kind),
    index("vod_cat_idx").on(t.categoryId),
    index("vod_name_idx").on(t.name),
  ]
);

export const epgProgrammes = pgTable(
  "epg_programmes",
  {
    id: serial("id").primaryKey(),
    subId: integer("sub_id").notNull(),
    epgId: text("epg_id").notNull(),
    title: text("title").notNull().default(""),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default(""),
    start: bigint("start_ts", { mode: "number" }).notNull(),
    end: bigint("end_ts", { mode: "number" }).notNull(),
  },
  (t) => [index("epg_lookup_idx").on(t.subId, t.epgId, t.start)]
);

export const favorites = pgTable(
  "favorites",
  {
    id: serial("id").primaryKey(),
    itemType: text("item_type").notNull(), // channel | radio | movie | series
    itemId: integer("item_id").notNull(),
    listName: text("list_name").notNull().default("main"), // main | fav1 | fav2
    name: text("name").notNull().default(""),
    meta: jsonb("meta").notNull().default({}),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("fav_uniq").on(t.itemType, t.itemId, t.listName)]
);

export const history = pgTable(
  "history",
  {
    id: serial("id").primaryKey(),
    itemType: text("item_type").notNull(), // channel | radio | movie | episode
    itemId: integer("item_id").notNull(),
    subId: integer("sub_id").notNull().default(0),
    name: text("name").notNull().default(""),
    poster: text("poster").notNull().default(""),
    streamUrl: text("stream_url").notNull().default(""),
    positionSec: integer("position_sec").notNull().default(0),
    durationSec: integer("duration_sec").notNull().default(0),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("hist_uniq").on(t.itemType, t.itemId)]
);

export const appSettings = pgTable("app_settings", {
  id: serial("id").primaryKey(),
  lang: text("lang").notNull().default("ar"),
  theme: text("theme").notNull().default("gold"),
  simpleHome: boolean("simple_home").notNull().default(false),
  keyHelp: boolean("key_help").notNull().default(true),
  preferredQuality: text("preferred_quality").notNull().default("auto"),
  autoRetry: boolean("auto_retry").notNull().default(true),
  proxyMode: text("proxy_mode").notNull().default("auto"), // auto | always | direct
  subtitleLang: text("subtitle_lang").notNull().default(""),
  advancedMode: boolean("advanced_mode").notNull().default(false),
  introEnabled: boolean("intro_enabled").notNull().default(true),
  soundEnabled: boolean("sound_enabled").notNull().default(true),
});

export const downloads = pgTable(
  "downloads",
  {
    id: serial("id").primaryKey(),
    subId: integer("sub_id").notNull().default(0),
    vodId: integer("vod_id").notNull().default(0),
    name: text("name").notNull().default(""),
    poster: text("poster").notNull().default(""),
    url: text("url").notNull().default(""),
    status: text("status").notNull().default("queued"), // queued | downloading | done | error
    bytes: bigint("bytes", { mode: "number" }).notNull().default(0),
    totalBytes: bigint("total_bytes", { mode: "number" }).notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("dl_status_idx").on(t.status)]
);
