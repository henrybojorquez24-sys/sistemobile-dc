export interface SchemaFieldDef {
  name: string;
  type: 'text' | 'number' | 'boolean' | 'date' | 'json';
  required?: boolean;
}

export interface CloudUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  linkedAccount?: string;
  bio?: string;
  role: string;
  createdAt: string;
}

export interface WorkspaceSummary {
  collectionsCount: number;
  recordsCount: number;
  activeRecordsCount: number;
  sourcesCount: number;
  githubPublicationsCount?: number;
  vaultFoldersCount?: number;
}

export interface DataCollection {
  id: number;
  userId: number;
  name: string;
  slug: string;
  category: string;
  description: string;
  sourceOrigin: string;
  schemaFields: SchemaFieldDef[];
  recordCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DataRecord {
  id: number;
  collectionId: number;
  collectionName?: string;
  recordKey: string;
  status: 'active' | 'archived' | 'pending' | 'error';
  payload: Record<string, unknown>;
  tags: string[];
  sourceUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface DataSource {
  id: number;
  userId: number;
  name: string;
  endpointUrl: string;
  sourceType: 'web_portal' | 'rest_api' | 'json_import' | 'csv_import';
  syncStatus: 'configured' | 'synced' | 'manual' | 'error';
  notes: string;
  lastSyncedAt: string | null;
  createdAt: string;
}

export interface PublishedFileEntry {
  path: string;
  sizeBytes: number;
  sha?: string;
}

export interface GitHubPublication {
  id: number;
  userId: number;
  collectionId: number | null;
  repoFullName: string;
  branch: string;
  folderPath: string;
  analysisTitle: string;
  publishMode: 'github_api' | 'cloud_bundle';
  remoteUrl: string;
  filesManifest: PublishedFileEntry[];
  backupFolderId: number | null;
  createdAt: string;
}

export interface VaultFolder {
  id: number;
  userId: number;
  name: string;
  folderPath: string;
  purpose: string;
  fileCount: number;
  createdAt: string;
}

export interface VaultFile {
  id: number;
  folderId: number;
  folderName?: string;
  folderPath?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  contentText: string;
  checksumSha256: string;
  sourceRepo: string;
  createdAt: string;
}

export type StudioModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-3.8-flash'
  | 'gemini-3.5-flash-lite';

export interface StudioAttachment {
  id: string;
  name: string;
  mimeType: string;
  source: 'upload' | 'google_drive' | 'camera';
  kind: 'image' | 'text';
  dataUrl?: string;
  textContent?: string;
  sizeBytes?: number;
}

export interface StudioBlueprintCollection {
  name: string;
  category: string;
  description: string;
  schemaFields: SchemaFieldDef[];
}

export interface StudioBlueprintRecord {
  collectionName: string;
  recordKey: string;
  status: 'active' | 'pending' | 'archived' | 'error';
  payload: Record<string, unknown>;
}

export interface StudioCodeArtifact {
  filePath: string;
  language: string;
  summary: string;
  code: string;
}

export interface StudioRebuildBlueprint {
  blueprintTitle: string;
  assistantReply: string;
  architectureSummary: string;
  collectionsToCreate: StudioBlueprintCollection[];
  sampleRecords: StudioBlueprintRecord[];
  codeArtifacts: StudioCodeArtifact[];
  nextSteps: string[];
}

export interface StudioChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  model?: StudioModelId;
  attachments?: StudioAttachment[];
  blueprint?: StudioRebuildBlueprint;
  appliedToCloud?: boolean;
  createdAt: string;
}

