import { and, count, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  dataCollections,
  dataRecords,
  dataSources,
  githubPublications,
  users,
  vaultFiles,
  vaultFolders,
  type PublishedFileEntry,
  type SchemaFieldDef,
} from './schema.ts';

function wrapDbError(message: string, error: unknown): Error {
  console.error(message, error);
  return new Error('Error al consultar la base de datos. Intenta de nuevo.', {
    cause: error,
  });
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName?: string;
  photoUrl?: string;
}) {
  try {
    const { uid, email, displayName = '', photoUrl = '' } = params;
    const [existing] = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        photoUrl: users.photoUrl,
        linkedAccount: users.linkedAccount,
        bio: users.bio,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing) {
      const nextDisplayName = existing.displayName || displayName;
      const nextPhotoUrl = existing.photoUrl || photoUrl;
      if (
        existing.email !== email ||
        existing.displayName !== nextDisplayName ||
        existing.photoUrl !== nextPhotoUrl
      ) {
        const [updated] = await db
          .update(users)
          .set({
            email,
            displayName: nextDisplayName,
            photoUrl: nextPhotoUrl,
          })
          .where(eq(users.id, existing.id))
          .returning({
            id: users.id,
            uid: users.uid,
            email: users.email,
            displayName: users.displayName,
            photoUrl: users.photoUrl,
            linkedAccount: users.linkedAccount,
            bio: users.bio,
            role: users.role,
            createdAt: users.createdAt,
          });
        return updated;
      }
      return existing;
    }

    const [existingCount] = await db.select({ total: count() }).from(users);
    const isFirstUser = Number(existingCount?.total ?? 0) === 0;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
        photoUrl,
        linkedAccount: 'msn@msn.com, scaner18@msndigital.com',
        role: isFirstUser ? 'admin' : 'member',
      })
      .returning({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        photoUrl: users.photoUrl,
        linkedAccount: users.linkedAccount,
        bio: users.bio,
        role: users.role,
        createdAt: users.createdAt,
      });

    return created;
  } catch (error) {
    throw wrapDbError('Database user upsert failed:', error);
  }
}

export async function updateUserProfile(
  userId: number,
  input: {
    displayName?: string;
    photoUrl?: string;
    linkedAccount?: string;
    bio?: string;
  },
) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        ...(input.displayName !== undefined
          ? { displayName: input.displayName }
          : {}),
        ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
        ...(input.linkedAccount !== undefined
          ? { linkedAccount: input.linkedAccount }
          : {}),
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
      })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        photoUrl: users.photoUrl,
        linkedAccount: users.linkedAccount,
        bio: users.bio,
        role: users.role,
        createdAt: users.createdAt,
      });

    return updated ?? null;
  } catch (error) {
    throw wrapDbError('Failed to update user profile:', error);
  }
}

export async function getWorkspaceSummary(userId: number) {
  try {
    const [colStats] = await db
      .select({ total: count() })
      .from(dataCollections)
      .where(eq(dataCollections.userId, userId));

    const [recStats] = await db
      .select({ total: count() })
      .from(dataRecords)
      .where(eq(dataRecords.userId, userId));

    const [srcStats] = await db
      .select({ total: count() })
      .from(dataSources)
      .where(eq(dataSources.userId, userId));

    const [activeRecStats] = await db
      .select({ total: count() })
      .from(dataRecords)
      .where(
        and(eq(dataRecords.userId, userId), eq(dataRecords.status, 'active')),
      );

    const [pubStats] = await db
      .select({ total: count() })
      .from(githubPublications)
      .where(eq(githubPublications.userId, userId));

    const [vaultStats] = await db
      .select({ total: count() })
      .from(vaultFolders)
      .where(eq(vaultFolders.userId, userId));

    return {
      collectionsCount: Number(colStats?.total ?? 0),
      recordsCount: Number(recStats?.total ?? 0),
      activeRecordsCount: Number(activeRecStats?.total ?? 0),
      sourcesCount: Number(srcStats?.total ?? 0),
      githubPublicationsCount: Number(pubStats?.total ?? 0),
      vaultFoldersCount: Number(vaultStats?.total ?? 0),
    };
  } catch (error) {
    throw wrapDbError('Failed to fetch workspace summary:', error);
  }
}

export async function listCollectionsForUser(userId: number) {
  try {
    const cols = await db
      .select()
      .from(dataCollections)
      .where(eq(dataCollections.userId, userId))
      .orderBy(desc(dataCollections.updatedAt));

    const counts = await db
      .select({
        collectionId: dataRecords.collectionId,
        total: count(),
      })
      .from(dataRecords)
      .where(eq(dataRecords.userId, userId))
      .groupBy(dataRecords.collectionId);

    const countMap = new Map<number, number>(
      counts.map((c) => [c.collectionId, Number(c.total)]),
    );

    return cols.map((col) => ({
      ...col,
      recordCount: countMap.get(col.id) ?? 0,
    }));
  } catch (error) {
    throw wrapDbError('Failed to list collections:', error);
  }
}

export async function createCollectionForUser(
  userId: number,
  input: {
    name: string;
    slug: string;
    category: string;
    description: string;
    sourceOrigin: string;
    schemaFields: SchemaFieldDef[];
  },
) {
  try {
    const [created] = await db
      .insert(dataCollections)
      .values({
        userId,
        name: input.name,
        slug: input.slug,
        category: input.category,
        description: input.description,
        sourceOrigin: input.sourceOrigin,
        schemaFields: input.schemaFields,
      })
      .returning();

    return { ...created, recordCount: 0 };
  } catch (error) {
    throw wrapDbError('Failed to create collection:', error);
  }
}

export async function updateCollectionForUser(
  userId: number,
  collectionId: number,
  input: {
    name?: string;
    category?: string;
    description?: string;
    sourceOrigin?: string;
    schemaFields?: SchemaFieldDef[];
  },
) {
  try {
    const [updated] = await db
      .update(dataCollections)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.sourceOrigin !== undefined
          ? { sourceOrigin: input.sourceOrigin }
          : {}),
        ...(input.schemaFields !== undefined
          ? { schemaFields: input.schemaFields }
          : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(dataCollections.id, collectionId),
          eq(dataCollections.userId, userId),
        ),
      )
      .returning();

    return updated ?? null;
  } catch (error) {
    throw wrapDbError('Failed to update collection:', error);
  }
}

export async function deleteCollectionForUser(
  userId: number,
  collectionId: number,
) {
  try {
    const deleted = await db
      .delete(dataCollections)
      .where(
        and(
          eq(dataCollections.id, collectionId),
          eq(dataCollections.userId, userId),
        ),
      )
      .returning({ id: dataCollections.id });

    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('Failed to delete collection:', error);
  }
}

export async function listRecordsForUser(
  userId: number,
  filters: {
    collectionId?: number;
    status?: string;
    search?: string;
    limit?: number;
  },
) {
  try {
    const conditions = [eq(dataRecords.userId, userId)];

    if (filters.collectionId !== undefined) {
      conditions.push(eq(dataRecords.collectionId, filters.collectionId));
    }
    if (filters.status && filters.status !== 'all') {
      conditions.push(eq(dataRecords.status, filters.status));
    }
    if (filters.search && filters.search.trim().length > 0) {
      const pattern = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(dataRecords.recordKey, pattern),
          ilike(dataRecords.sourceUrl, pattern),
        )!,
      );
    }

    const boundedLimit = Math.min(Math.max(filters.limit ?? 100, 1), 250);

    const rows = await db
      .select({
        id: dataRecords.id,
        collectionId: dataRecords.collectionId,
        collectionName: dataCollections.name,
        recordKey: dataRecords.recordKey,
        status: dataRecords.status,
        payload: dataRecords.payload,
        tags: dataRecords.tags,
        sourceUrl: dataRecords.sourceUrl,
        createdAt: dataRecords.createdAt,
        updatedAt: dataRecords.updatedAt,
      })
      .from(dataRecords)
      .innerJoin(
        dataCollections,
        eq(dataRecords.collectionId, dataCollections.id),
      )
      .where(and(...conditions))
      .orderBy(desc(dataRecords.updatedAt))
      .limit(boundedLimit);

    return rows;
  } catch (error) {
    throw wrapDbError('Failed to list records:', error);
  }
}

export async function createRecordForUser(
  userId: number,
  input: {
    collectionId: number;
    recordKey: string;
    status: string;
    payload: Record<string, unknown>;
    tags: string[];
    sourceUrl: string;
  },
) {
  try {
    const [col] = await db
      .select({ id: dataCollections.id })
      .from(dataCollections)
      .where(
        and(
          eq(dataCollections.id, input.collectionId),
          eq(dataCollections.userId, userId),
        ),
      );

    if (!col) {
      return null;
    }

    const [created] = await db
      .insert(dataRecords)
      .values({
        userId,
        collectionId: input.collectionId,
        recordKey: input.recordKey,
        status: input.status,
        payload: input.payload,
        tags: input.tags,
        sourceUrl: input.sourceUrl,
      })
      .returning();

    await db
      .update(dataCollections)
      .set({ updatedAt: new Date() })
      .where(eq(dataCollections.id, input.collectionId));

    return created;
  } catch (error) {
    throw wrapDbError('Failed to create record:', error);
  }
}

export async function bulkCreateRecordsForUser(
  userId: number,
  collectionId: number,
  items: Array<{
    recordKey: string;
    status: string;
    payload: Record<string, unknown>;
    tags: string[];
    sourceUrl: string;
  }>,
) {
  try {
    const [col] = await db
      .select({ id: dataCollections.id })
      .from(dataCollections)
      .where(
        and(
          eq(dataCollections.id, collectionId),
          eq(dataCollections.userId, userId),
        ),
      );

    if (!col) {
      return null;
    }

    const inserted = await db
      .insert(dataRecords)
      .values(
        items.map((item) => ({
          userId,
          collectionId,
          recordKey: item.recordKey,
          status: item.status,
          payload: item.payload,
          tags: item.tags,
          sourceUrl: item.sourceUrl,
        })),
      )
      .returning();

    await db
      .update(dataCollections)
      .set({ updatedAt: new Date() })
      .where(eq(dataCollections.id, collectionId));

    return inserted;
  } catch (error) {
    throw wrapDbError('Failed to bulk create records:', error);
  }
}

export async function updateRecordForUser(
  userId: number,
  recordId: number,
  input: {
    recordKey?: string;
    status?: string;
    payload?: Record<string, unknown>;
    tags?: string[];
    sourceUrl?: string;
  },
) {
  try {
    const [updated] = await db
      .update(dataRecords)
      .set({
        ...(input.recordKey !== undefined ? { recordKey: input.recordKey } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.payload !== undefined ? { payload: input.payload } : {}),
        ...(input.tags !== undefined ? { tags: input.tags } : {}),
        ...(input.sourceUrl !== undefined ? { sourceUrl: input.sourceUrl } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(dataRecords.id, recordId), eq(dataRecords.userId, userId)))
      .returning();

    return updated ?? null;
  } catch (error) {
    throw wrapDbError('Failed to update record:', error);
  }
}

export async function deleteRecordForUser(userId: number, recordId: number) {
  try {
    const deleted = await db
      .delete(dataRecords)
      .where(and(eq(dataRecords.id, recordId), eq(dataRecords.userId, userId)))
      .returning({ id: dataRecords.id });

    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('Failed to delete record:', error);
  }
}

export async function listSourcesForUser(userId: number) {
  try {
    return await db
      .select()
      .from(dataSources)
      .where(eq(dataSources.userId, userId))
      .orderBy(desc(dataSources.createdAt));
  } catch (error) {
    throw wrapDbError('Failed to list data sources:', error);
  }
}

export async function createSourceForUser(
  userId: number,
  input: {
    name: string;
    endpointUrl: string;
    sourceType: string;
    syncStatus: string;
    notes: string;
  },
) {
  try {
    const [created] = await db
      .insert(dataSources)
      .values({
        userId,
        name: input.name,
        endpointUrl: input.endpointUrl,
        sourceType: input.sourceType,
        syncStatus: input.syncStatus,
        notes: input.notes,
        lastSyncedAt: input.syncStatus === 'synced' ? new Date() : null,
      })
      .returning();

    return created;
  } catch (error) {
    throw wrapDbError('Failed to create data source:', error);
  }
}

export async function updateSourceForUser(
  userId: number,
  sourceId: number,
  input: {
    name?: string;
    syncStatus?: string;
    notes?: string;
    markSynced?: boolean;
  },
) {
  try {
    const [updated] = await db
      .update(dataSources)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.syncStatus !== undefined
          ? { syncStatus: input.syncStatus }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.markSynced ? { lastSyncedAt: new Date() } : {}),
      })
      .where(and(eq(dataSources.id, sourceId), eq(dataSources.userId, userId)))
      .returning();

    return updated ?? null;
  } catch (error) {
    throw wrapDbError('Failed to update data source:', error);
  }
}

export async function deleteSourceForUser(userId: number, sourceId: number) {
  try {
    const deleted = await db
      .delete(dataSources)
      .where(and(eq(dataSources.id, sourceId), eq(dataSources.userId, userId)))
      .returning({ id: dataSources.id });

    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('Failed to delete data source:', error);
  }
}

export async function bootstrapSistemobileWorkspace(userId: number) {
  try {
    const existingCols = await db
      .select({ id: dataCollections.id })
      .from(dataCollections)
      .where(eq(dataCollections.userId, userId))
      .limit(1);

    const existingSources = await db
      .select({ id: dataSources.id })
      .from(dataSources)
      .where(eq(dataSources.userId, userId))
      .limit(1);

    if (existingSources.length === 0) {
      await db.insert(dataSources).values({
        userId,
        name: 'Portal Principal Sistemobile',
        endpointUrl: 'https://sistemobile.ai.studio/',
        sourceType: 'web_portal',
        syncStatus: 'configured',
        notes:
          'Fuente principal vinculada al portal Sistemobile AI Studio para ingesta de esquemas, dispositivos y registros JSON/CSV.',
      });
    }

    if (existingCols.length === 0) {
      await db.insert(dataCollections).values([
        {
          userId,
          name: 'Dispositivos y Terminales',
          slug: 'dispositivos-terminales',
          category: 'Dispositivos',
          description:
            'Inventario operativo de unidades móviles, identificadores IMEI/UUID, firmware y asignaciones en campo.',
          sourceOrigin: 'https://sistemobile.ai.studio/',
          schemaFields: [
            { name: 'device_id', type: 'text', required: true },
            { name: 'modelo', type: 'text', required: true },
            { name: 'sistema_operativo', type: 'text', required: false },
            { name: 'bateria_pct', type: 'number', required: false },
            { name: 'en_linea', type: 'boolean', required: true },
          ],
        },
        {
          userId,
          name: 'Telemetría y Rutas',
          slug: 'telemetria-rutas',
          category: 'Telemetría',
          description:
            'Eventos de posicionamiento, velocidad, latencia de enlace y puntos de control registrados por la red móvil.',
          sourceOrigin: 'https://sistemobile.ai.studio/',
          schemaFields: [
            { name: 'unidad', type: 'text', required: true },
            { name: 'latitud', type: 'number', required: true },
            { name: 'longitud', type: 'number', required: true },
            { name: 'velocidad_kmh', type: 'number', required: false },
            { name: 'zona', type: 'text', required: false },
          ],
        },
        {
          userId,
          name: 'Módulos y Servicios',
          slug: 'modulos-servicios',
          category: 'Catálogo',
          description:
            'Estructura de módulos, APIs conectadas y configuraciones operativas de la plataforma Sistemobile.',
          sourceOrigin: 'https://sistemobile.ai.studio/',
          schemaFields: [
            { name: 'modulo', type: 'text', required: true },
            { name: 'responsable', type: 'text', required: false },
            { name: 'prioridad', type: 'text', required: false },
            { name: 'endpoint', type: 'text', required: false },
          ],
        },
      ]);
    }

    return await getWorkspaceSummary(userId);
  } catch (error) {
    throw wrapDbError('Failed to initialize Sistemobile workspace:', error);
  }
}

/* ---------- Vault Passcode & Security Helpers ---------- */

export async function getVaultPasscodeHashForUser(
  userId: number,
): Promise<string> {
  try {
    const [row] = await db
      .select({ vaultPasscodeHash: users.vaultPasscodeHash })
      .from(users)
      .where(eq(users.id, userId));
    return row?.vaultPasscodeHash ?? '';
  } catch (error) {
    throw wrapDbError('Failed to fetch vault status:', error);
  }
}

export async function setVaultPasscodeHashOnceForUser(
  userId: number,
  passcodeHash: string,
): Promise<boolean> {
  try {
    const updated = await db
      .update(users)
      .set({ vaultPasscodeHash: passcodeHash })
      .where(and(eq(users.id, userId), eq(users.vaultPasscodeHash, '')))
      .returning({ id: users.id });
    return updated.length > 0;
  } catch (error) {
    throw wrapDbError('Failed to initialize vault passcode:', error);
  }
}

export async function updateVaultPasscodeHashForUser(
  userId: number,
  passcodeHash: string,
): Promise<void> {
  try {
    await db
      .update(users)
      .set({ vaultPasscodeHash: passcodeHash })
      .where(eq(users.id, userId));
  } catch (error) {
    throw wrapDbError('Failed to update vault passcode:', error);
  }
}

/* ---------- GitHub Publications + Automatic Step-2 Vault Backup ---------- */

export async function getExportPayloadForPublication(
  userId: number,
  collectionId?: number,
) {
  try {
    const collections = collectionId
      ? await db
          .select()
          .from(dataCollections)
          .where(
            and(
              eq(dataCollections.userId, userId),
              eq(dataCollections.id, collectionId),
            ),
          )
      : await db
          .select()
          .from(dataCollections)
          .where(eq(dataCollections.userId, userId));

    const records = collectionId
      ? await db
          .select()
          .from(dataRecords)
          .where(
            and(
              eq(dataRecords.userId, userId),
              eq(dataRecords.collectionId, collectionId),
            ),
          )
          .limit(500)
      : await db
          .select()
          .from(dataRecords)
          .where(eq(dataRecords.userId, userId))
          .limit(500);

    const sources = await db
      .select()
      .from(dataSources)
      .where(eq(dataSources.userId, userId));

    return { collections, records, sources };
  } catch (error) {
    throw wrapDbError('Failed to assemble export payload:', error);
  }
}

export async function createGitHubPublicationWithVaultBackup(
  userId: number,
  input: {
    collectionId: number | null;
    repoFullName: string;
    branch: string;
    folderPath: string;
    analysisTitle: string;
    publishMode: 'github_api' | 'cloud_bundle';
    remoteUrl: string;
    filesManifest: PublishedFileEntry[];
    vaultFolderName: string;
    vaultFolderPath: string;
    backupFiles: Array<{
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      contentText: string;
      checksumSha256: string;
    }>;
  },
) {
  try {
    return await db.transaction(async (tx) => {
      const [vaultFolder] = await tx
        .insert(vaultFolders)
        .values({
          userId,
          name: input.vaultFolderName,
          folderPath: input.vaultFolderPath,
          purpose: 'github_backup',
        })
        .returning();

      if (input.backupFiles.length > 0) {
        await tx.insert(vaultFiles).values(
          input.backupFiles.map((file) => ({
            userId,
            folderId: vaultFolder.id,
            fileName: file.fileName,
            mimeType: file.mimeType,
            sizeBytes: file.sizeBytes,
            contentText: file.contentText,
            checksumSha256: file.checksumSha256,
            sourceRepo: input.repoFullName,
          })),
        );
      }

      const [publication] = await tx
        .insert(githubPublications)
        .values({
          userId,
          collectionId: input.collectionId,
          repoFullName: input.repoFullName,
          branch: input.branch,
          folderPath: input.folderPath,
          analysisTitle: input.analysisTitle,
          publishMode: input.publishMode,
          remoteUrl: input.remoteUrl,
          filesManifest: input.filesManifest,
          backupFolderId: vaultFolder.id,
        })
        .returning();

      return { publication, vaultFolder };
    });
  } catch (error) {
    throw wrapDbError(
      'Failed to record GitHub publication and vault backup:',
      error,
    );
  }
}

export async function listGitHubPublicationsForUser(userId: number) {
  try {
    return await db
      .select()
      .from(githubPublications)
      .where(eq(githubPublications.userId, userId))
      .orderBy(desc(githubPublications.createdAt))
      .limit(50);
  } catch (error) {
    throw wrapDbError('Failed to list GitHub publications:', error);
  }
}

export async function deleteGitHubPublicationForUser(
  userId: number,
  publicationId: number,
) {
  try {
    const deleted = await db
      .delete(githubPublications)
      .where(
        and(
          eq(githubPublications.id, publicationId),
          eq(githubPublications.userId, userId),
        ),
      )
      .returning({ id: githubPublications.id });
    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('Failed to delete GitHub publication:', error);
  }
}

/* ---------- Protected Vault Folders & Files ---------- */

export async function listVaultFoldersForUser(userId: number) {
  try {
    const folders = await db
      .select()
      .from(vaultFolders)
      .where(eq(vaultFolders.userId, userId))
      .orderBy(desc(vaultFolders.createdAt));

    const fileCounts = await db
      .select({
        folderId: vaultFiles.folderId,
        total: count(),
      })
      .from(vaultFiles)
      .where(eq(vaultFiles.userId, userId))
      .groupBy(vaultFiles.folderId);

    const countMap = new Map<number, number>(
      fileCounts.map((c) => [c.folderId, Number(c.total)]),
    );

    return folders.map((folder) => ({
      ...folder,
      fileCount: countMap.get(folder.id) ?? 0,
    }));
  } catch (error) {
    throw wrapDbError('Failed to list vault folders:', error);
  }
}

export async function createVaultFolderForUser(
  userId: number,
  input: { name: string; folderPath: string; purpose: string },
) {
  try {
    const [created] = await db
      .insert(vaultFolders)
      .values({
        userId,
        name: input.name,
        folderPath: input.folderPath,
        purpose: input.purpose,
      })
      .returning();
    return { ...created, fileCount: 0 };
  } catch (error) {
    throw wrapDbError('Failed to create vault folder:', error);
  }
}

export async function deleteVaultFolderForUser(
  userId: number,
  folderId: number,
) {
  try {
    const deleted = await db
      .delete(vaultFolders)
      .where(
        and(eq(vaultFolders.id, folderId), eq(vaultFolders.userId, userId)),
      )
      .returning({ id: vaultFolders.id });
    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('Failed to delete vault folder:', error);
  }
}

export async function listVaultFilesForFolder(
  userId: number,
  folderId?: number,
) {
  try {
    const conditions = [eq(vaultFiles.userId, userId)];
    if (folderId !== undefined) {
      conditions.push(eq(vaultFiles.folderId, folderId));
    }

    return await db
      .select({
        id: vaultFiles.id,
        folderId: vaultFiles.folderId,
        folderName: vaultFolders.name,
        folderPath: vaultFolders.folderPath,
        fileName: vaultFiles.fileName,
        mimeType: vaultFiles.mimeType,
        sizeBytes: vaultFiles.sizeBytes,
        contentText: vaultFiles.contentText,
        checksumSha256: vaultFiles.checksumSha256,
        sourceRepo: vaultFiles.sourceRepo,
        createdAt: vaultFiles.createdAt,
      })
      .from(vaultFiles)
      .innerJoin(vaultFolders, eq(vaultFiles.folderId, vaultFolders.id))
      .where(and(...conditions))
      .orderBy(desc(vaultFiles.createdAt))
      .limit(200);
  } catch (error) {
    throw wrapDbError('Failed to list vault files:', error);
  }
}

export async function createVaultFileForUser(
  userId: number,
  input: {
    folderId: number;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    contentText: string;
    checksumSha256: string;
    sourceRepo: string;
  },
) {
  try {
    const [folder] = await db
      .select({ id: vaultFolders.id })
      .from(vaultFolders)
      .where(
        and(
          eq(vaultFolders.id, input.folderId),
          eq(vaultFolders.userId, userId),
        ),
      );
    if (!folder) return null;

    const [created] = await db
      .insert(vaultFiles)
      .values({
        userId,
        folderId: input.folderId,
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        contentText: input.contentText,
        checksumSha256: input.checksumSha256,
        sourceRepo: input.sourceRepo,
      })
      .returning();

    return created;
  } catch (error) {
    throw wrapDbError('Failed to create vault file:', error);
  }
}

export async function deleteVaultFileForUser(userId: number, fileId: number) {
  try {
    const deleted = await db
      .delete(vaultFiles)
      .where(and(eq(vaultFiles.id, fileId), eq(vaultFiles.userId, userId)))
      .returning({ id: vaultFiles.id });
    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('Failed to delete vault file:', error);
  }
}

export async function ensureCollectionAndCreateRecord(
  userId: number,
  input: {
    collectionSlug: string;
    collectionName: string;
    category: string;
    description: string;
    sourceOrigin: string;
    schemaFields: SchemaFieldDef[];
    recordKey: string;
    status: string;
    payload: Record<string, unknown>;
    tags: string[];
    sourceUrl: string;
  },
) {
  try {
    let [collection] = await db
      .select()
      .from(dataCollections)
      .where(
        and(
          eq(dataCollections.userId, userId),
          eq(dataCollections.slug, input.collectionSlug),
        ),
      )
      .limit(1);

    if (!collection) {
      [collection] = await db
        .insert(dataCollections)
        .values({
          userId,
          name: input.collectionName,
          slug: input.collectionSlug,
          category: input.category,
          description: input.description,
          sourceOrigin: input.sourceOrigin,
          schemaFields: input.schemaFields,
        })
        .returning();
    }

    const [created] = await db
      .insert(dataRecords)
      .values({
        userId,
        collectionId: collection.id,
        recordKey: input.recordKey,
        status: input.status,
        payload: input.payload,
        tags: input.tags,
        sourceUrl: input.sourceUrl,
      })
      .returning();

    await db
      .update(dataCollections)
      .set({ updatedAt: new Date() })
      .where(eq(dataCollections.id, collection.id));

    return { collection, record: created };
  } catch (error) {
    throw wrapDbError('Failed to save module analysis record:', error);
  }
}

export async function importAttachedArtifactsForUser(
  userId: number,
  input: {
    hddSpec: Record<string, unknown>;
    arterypaySpec: Record<string, unknown>;
    metaAiUrl: string;
    manifest: Array<{
      id: string;
      originalName: string;
      publicPath: string;
      category: string;
      format: string;
      description: string;
    }>;
  },
) {
  try {
    return await db.transaction(async (tx) => {
      let createdCollections = 0;
      let createdRecords = 0;

      // Ensure Hardware Collection
      let [hwCol] = await tx
        .select()
        .from(dataCollections)
        .where(
          and(
            eq(dataCollections.userId, userId),
            eq(dataCollections.slug, 'arquitectura-hardware-hdd'),
          ),
        )
        .limit(1);

      if (!hwCol) {
        [hwCol] = await tx
          .insert(dataCollections)
          .values({
            userId,
            name: 'Arquitectura Hardware & PCB',
            slug: 'arquitectura-hardware-hdd',
            category: 'Hardware',
            description:
              'Especificaciones físicas, lógicas y puntos de inspección óptica importadas desde hdd_x5f_arquitectura.json.',
            sourceOrigin: 'https://sistemobile.ai.studio/',
            schemaFields: [
              { name: 'componente', type: 'text', required: true },
              { name: 'id_imagen', type: 'text', required: false },
              { name: 'arquitectura_fisica', type: 'json', required: true },
              { name: 'arquitectura_logica', type: 'json', required: true },
              { name: 'puntos_clave_foto', type: 'json', required: false },
            ],
          })
          .returning();
        createdCollections++;
      }

      const [existingHddRec] = await tx
        .select({ id: dataRecords.id })
        .from(dataRecords)
        .where(
          and(
            eq(dataRecords.userId, userId),
            eq(dataRecords.collectionId, hwCol.id),
            eq(dataRecords.recordKey, 'HDD-2.5-SATA-PCB'),
          ),
        )
        .limit(1);

      if (!existingHddRec) {
        await tx.insert(dataRecords).values({
          userId,
          collectionId: hwCol.id,
          recordKey: 'HDD-2.5-SATA-PCB',
          status: 'active',
          payload: input.hddSpec,
          tags: ['hardware', 'pcb', 'sata-iii', 'hdd'],
          sourceUrl: 'https://sistemobile.ai.studio/',
        });
        createdRecords++;
      }

      // Ensure Solaris / Arterypay / Studio Modules Collection
      let [solarisCol] = await tx
        .select()
        .from(dataCollections)
        .where(
          and(
            eq(dataCollections.userId, userId),
            eq(dataCollections.slug, 'modulos-solaris-arterypay'),
          ),
        )
        .limit(1);

      if (!solarisCol) {
        [solarisCol] = await tx
          .insert(dataCollections)
          .values({
            userId,
            name: 'Módulos Solaris, Arterypay & Studio',
            slug: 'modulos-solaris-arterypay',
            category: 'Arquitectura UI',
            description:
              'Documentos de diseño Arterypay UI, módulos HTML integrados (Photo Studio y Solaris 1.618 Pro) y referencias externas.',
            sourceOrigin: input.metaAiUrl,
            schemaFields: [
              { name: 'modulo', type: 'text', required: true },
              { name: 'categoria', type: 'text', required: true },
              { name: 'ruta_archivo', type: 'text', required: false },
              { name: 'detalle', type: 'json', required: false },
            ],
          })
          .returning();
        createdCollections++;
      }

      const moduleItems: Array<{
        recordKey: string;
        tags: string[];
        sourceUrl: string;
        payload: Record<string, unknown>;
      }> = [
        {
          recordKey: 'SPEC-ARTERYPAY-SOLARIS',
          tags: ['arterypay', 'solaris', 'ux', 'wcag'],
          sourceUrl: input.metaAiUrl,
          payload: input.arterypaySpec,
        },
        ...input.manifest.map((item) => ({
          recordKey: `FILE-${item.id.toUpperCase()}`,
          tags: ['archivo-integrado', item.format.toLowerCase()],
          sourceUrl:
            item.id === 'meta-ai-reference'
              ? input.metaAiUrl
              : 'https://sistemobile.ai.studio/',
          payload: item,
        })),
      ];

      for (const mod of moduleItems) {
        const [exists] = await tx
          .select({ id: dataRecords.id })
          .from(dataRecords)
          .where(
            and(
              eq(dataRecords.userId, userId),
              eq(dataRecords.collectionId, solarisCol.id),
              eq(dataRecords.recordKey, mod.recordKey),
            ),
          )
          .limit(1);

        if (!exists) {
          await tx.insert(dataRecords).values({
            userId,
            collectionId: solarisCol.id,
            recordKey: mod.recordKey,
            status: 'active',
            payload: mod.payload,
            tags: mod.tags,
            sourceUrl: mod.sourceUrl,
          });
          createdRecords++;
        }
      }

      // Ensure Meta AI External Source exists
      const [existingMetaSrc] = await tx
        .select({ id: dataSources.id })
        .from(dataSources)
        .where(
          and(
            eq(dataSources.userId, userId),
            eq(dataSources.endpointUrl, input.metaAiUrl),
          ),
        )
        .limit(1);

      if (!existingMetaSrc) {
        await tx.insert(dataSources).values({
          userId,
          name: 'Referencia Meta AI — Arterypay & Solaris',
          endpointUrl: input.metaAiUrl,
          sourceType: 'web_portal',
          syncStatus: 'synced',
          notes:
            'Enlace compartido de Meta AI integrado desde Copied text 1779671106 junto al análisis Scanner-Script.',
          lastSyncedAt: new Date(),
        });
      }

      return { createdCollections, createdRecords };
    });
  } catch (error) {
    throw wrapDbError('Failed to import attached artifacts:', error);
  }
}
