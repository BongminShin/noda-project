import { create } from 'zustand';
import type { Role } from '@noda/shared';
import { getAllRows, upsertRow, deleteRow, getRow } from '@/db';
import { api } from '@/utils/api';

interface RolesState {
  roles: Role[];
  loading: boolean;

  loadLocal: () => void;
  fetchRemote: () => Promise<void>;
  getById: (id: string) => Role | null;
  save: (role: Role) => void;
  remove: (id: string) => void;
}

export const useRolesStore = create<RolesState>((set, get) => ({
  roles: [],
  loading: false,

  loadLocal: () => {
    const roles = getAllRows<Role>('roles');
    set({ roles });
  },

  fetchRemote: async () => {
    set({ loading: true });
    try {
      const res = await api<{ data: Role[] }>('/roles?pageSize=200');
      set({ roles: res.data, loading: false });
      // Persist to SQLite
      for (const role of res.data) {
        upsertRow('roles', role.id, role);
      }
    } catch {
      set({ loading: false });
    }
  },

  getById: (id) => {
    const local = get().roles.find((r) => r.id === id);
    if (local) return local;
    return getRow<Role>('roles', id);
  },

  save: (role) => {
    upsertRow('roles', role.id, role);
    set((s) => ({
      roles: s.roles.some((r) => r.id === role.id)
        ? s.roles.map((r) => (r.id === role.id ? role : r))
        : [...s.roles, role],
    }));
  },

  remove: (id) => {
    deleteRow('roles', id);
    set((s) => ({ roles: s.roles.filter((r) => r.id !== id) }));
  },
}));
