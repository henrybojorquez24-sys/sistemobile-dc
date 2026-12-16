import { relations } from 'drizzle-orm';
import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface SchemaFieldDef {
  name: string;
  type: 'text' | 'number' | 'boolean' | 'date' | 'json';
  required?: boolean;
}

export interface PublishedFileEntry {
  path: string;
  sizeBytes: number;
  sha?: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  linkedAccount: text('linked_account').notNull().default(''),
  bio: text('bio').notNull().default(''),
  role: text('role').notNull().default('member'),
  vaultPasscodeHash: text('vault_passcode_hash').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const dataCollections = pgTable('data_collections', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  category: text('category').notNull().default('General'),
  description: text('description').notNull().default(''),
  sourceOrigin: text('source_origin')
    .notNull()
    .default('https://sistemobile.ai.studio/'),
  schemaFields: jsonb('schema_fields')
    .$type<SchemaFieldDef[]>()
    .notNull()
    .default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const dataRecords = pgTable('data_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  collectionId: integer('collection_id')
    .references(() => dataCollections.id, { onDelete: 'cascade' })
    .notNull(),
  recordKey: text('record_key').notNull(),
  status: text('status').notNull().default('active'),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  sourceUrl: text('source_url')
    .notNull()
    .default('https://sistemobile.ai.studio/'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const dataSources = pgTable('data_sources', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  endpointUrl: text('endpoint_url').notNull(),
  sourceType: text('source_type').notNull().default('web_portal'),
  syncStatus: text('sync_status').notNull().default('configured'),
  notes: text('notes').notNull().default(''),
  lastSyncedAt: timestamp('last_synced_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vaultFolders = pgTable('vault_folders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  folderPath: text('folder_path').notNull(),
  purpose: text('purpose').notNull().default('github_backup'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vaultFiles = pgTable('vault_files', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  folderId: integer('folder_id')
    .references(() => vaultFolders.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull().default('application/json'),
  sizeBytes: integer('size_bytes').notNull().default(0),
  contentText: text('content_text').notNull(),
  checksumSha256: text('checksum_sha256').notNull().default(''),
  sourceRepo: text('source_repo').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const githubPublications = pgTable('github_publications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  collectionId: integer('collection_id').references(() => dataCollections.id, {
    onDelete: 'set null',
  }),
  repoFullName: text('repo_full_name').notNull(),
  branch: text('branch').notNull().default('main'),
  folderPath: text('folder_path').notNull(),
  analysisTitle: text('analysis_title').notNull(),
  publishMode: text('publish_mode').notNull().default('cloud_bundle'),
  remoteUrl: text('remote_url').notNull().default(''),
  filesManifest: jsonb('files_manifest')
    .$type<PublishedFileEntry[]>()
    .notNull()
    .default([]),
  backupFolderId: integer('backup_folder_id').references(
    () => vaultFolders.id,
    { onDelete: 'set null' },
  ),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  collections: many(dataCollections),
  records: many(dataRecords),
  sources: many(dataSources),
  vaultFolders: many(vaultFolders),
  vaultFiles: many(vaultFiles),
  githubPublications: many(githubPublications),
}));

export const dataCollectionsRelations = relations(
  dataCollections,
  ({ one, many }) => ({
    owner: one(users, {
      fields: [dataCollections.userId],
      references: [users.id],
    }),
    records: many(dataRecords),
  }),
);

export const dataRecordsRelations = relations(dataRecords, ({ one }) => ({
  owner: one(users, {
    fields: [dataRecords.userId],
    references: [users.id],
  }),
  collection: one(dataCollections, {
    fields: [dataRecords.collectionId],
    references: [dataCollections.id],
  }),
}));

export const dataSourcesRelations = relations(dataSources, ({ one }) => ({
  owner: one(users, {
    fields: [dataSources.userId],
    references: [users.id],
  }),
}));

export const vaultFoldersRelations = relations(
  vaultFolders,
  ({ one, many }) => ({
    owner: one(users, {
      fields: [vaultFolders.userId],
      references: [users.id],
    }),
    files: many(vaultFiles),
  }),
);

export const vaultFilesRelations = relations(vaultFiles, ({ one }) => ({
  owner: one(users, {
    fields: [vaultFiles.userId],
    references: [users.id],
  }),
  folder: one(vaultFolders, {
    fields: [vaultFiles.folderId],
    references: [vaultFolders.id],
  }),
}));

export const githubPublicationsRelations = relations(
  githubPublications,
  ({ one }) => ({
    owner: one(users, {
      fields: [githubPublications.userId],
      references: [users.id],
    }),
    backupFolder: one(vaultFolders, {
      fields: [githubPublications.backupFolderId],
      references: [vaultFolders.id],
    }),
  }),
);
