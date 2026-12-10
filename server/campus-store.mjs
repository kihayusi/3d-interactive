import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { ROOM_LAYOUTS, isModeledClassroom } from '../src/shared/room-layouts.js';
import { normalizeAiConfig } from './campus-ai-engine.mjs';
import { CampusStoreError } from './supabase.mjs';

function normalizeStore(store) {
  if (!store?.campusInfo || !Array.isArray(store.buildings) ||
      !Array.isArray(store.locations) || !Array.isArray(store.knowledgeBase)) {
    throw new CampusStoreError('Invalid campus store data.');
  }
  for (const loc of store.locations) {
    if (isModeledClassroom(loc.id) && !Object.hasOwn(ROOM_LAYOUTS, loc.roomLayout)) {
      loc.roomLayout = 'classroom';
    }
  }
  store.aiConfig = normalizeAiConfig(store.aiConfig);
  if (!Array.isArray(store.aiLogs)) store.aiLogs = [];
  if (!Array.isArray(store.auditLog)) store.auditLog = [];
  return store;
}

export function createCampusStore({ request, createInitialStore }) {
  async function readCampusRow() {
    const response = await request('campus_store?id=eq.1&select=revision,data');
    const [row] = await response.json();
    return row;
  }

  return async function openCampusStore() {
    let row = await readCampusRow();
    if (!row) {
      let store;
      try {
        store = JSON.parse(await readFile(new URL('../data/campus-store.json', import.meta.url), 'utf8'));
      } catch (error) {
        if (error.code !== 'ENOENT') throw new CampusStoreError('Could not import data/campus-store.json.');
        store = createInitialStore();
      }
      await request('campus_store?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates' },
        body: JSON.stringify({ id: 1, data: normalizeStore(store) }),
      });
      row = await readCampusRow();
      if (!row) throw new CampusStoreError('Supabase campus store could not be initialized.');
    }

    const store = normalizeStore(row.data);
    return {
      store,
      async saveStore() {
        // The revision check keeps concurrent requests from overwriting each other's changes.
        const response = await request(`campus_store?id=eq.1&revision=eq.${row.revision}&select=revision`, {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ revision: randomUUID(), data: store }),
        });
        const [updated] = await response.json();
        if (!updated) throw new CampusStoreError('Campus data changed during this request. Please try again.', 409);
      },
    };
  };
}
