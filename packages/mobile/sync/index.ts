import { getPendingSyncItems, clearSyncQueue, kvGet, kvSet } from '@/db';
import { api } from '@/utils/api';
import type { SyncPushRequest } from '@noda/shared';
import { useRolesStore } from '@/store/roles';
import { useWorkflowsStore } from '@/store/workflows';

let syncInterval: ReturnType<typeof setInterval> | null = null;

/** Simple connectivity check — try to reach the server. */
async function isOnline(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    await fetch(
      (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000') + '/../health',
      { method: 'HEAD', signal: controller.signal }
    );
    clearTimeout(timeout);
    return true;
  } catch {
    return false;
  }
}

/** Push pending local changes to the server. */
export async function pushChanges(): Promise<void> {
  const items = getPendingSyncItems();
  if (items.length === 0) return;

  const changes: SyncPushRequest['changes'] = items.map((item) => ({
    table: item.table_name,
    operation: item.operation as 'insert' | 'update' | 'delete',
    data: JSON.parse(item.data),
    localTimestamp: item.local_timestamp,
  }));

  try {
    await api('/sync/push', { method: 'POST', body: { changes } });
    const maxId = Math.max(...items.map((i) => i.id));
    clearSyncQueue(maxId);
  } catch {
    // Will retry next cycle
  }
}

/** Pull remote changes since last sync. */
export async function pullChanges(): Promise<void> {
  const lastSync = kvGet('last_sync') ?? '1970-01-01T00:00:00Z';

  try {
    const res = await api<{
      roles: unknown[];
      workflows: unknown[];
      serverTimestamp: string;
    }>(`/sync/pull?since=${encodeURIComponent(lastSync)}`);

    // Merge into local stores
    if (res.roles.length > 0) {
      useRolesStore.getState().fetchRemote();
    }
    if (res.workflows.length > 0) {
      useWorkflowsStore.getState().fetchRemote();
    }

    kvSet('last_sync', res.serverTimestamp);
  } catch {
    // Will retry next cycle
  }
}

/** Full sync cycle: push then pull. */
export async function syncNow(): Promise<void> {
  await pushChanges();
  await pullChanges();
}

/** Start background sync that runs when online. */
export function startBackgroundSync(intervalMs = 30_000) {
  if (syncInterval) return;

  syncInterval = setInterval(async () => {
    const online = await isOnline();
    if (online) {
      await syncNow();
    }
  }, intervalMs);

  // Also sync immediately
  isOnline().then((online) => {
    if (online) syncNow();
  });
}

export function stopBackgroundSync() {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
}
