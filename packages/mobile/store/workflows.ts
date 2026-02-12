import { create } from 'zustand';
import type { Workflow } from '@noda/shared';
import { getAllRows, upsertRow, deleteRow, getRow } from '@/db';
import { api } from '@/utils/api';

interface WorkflowsState {
  workflows: Workflow[];
  loading: boolean;

  loadLocal: () => void;
  fetchRemote: () => Promise<void>;
  getById: (id: string) => Workflow | null;
  save: (workflow: Workflow) => void;
  remove: (id: string) => void;
}

export const useWorkflowsStore = create<WorkflowsState>((set, get) => ({
  workflows: [],
  loading: false,

  loadLocal: () => {
    const workflows = getAllRows<Workflow>('workflows');
    set({ workflows });
  },

  fetchRemote: async () => {
    set({ loading: true });
    try {
      const res = await api<{ data: Workflow[] }>('/workflows?pageSize=200');
      set({ workflows: res.data, loading: false });
      for (const wf of res.data) {
        upsertRow('workflows', wf.id, wf);
      }
    } catch {
      set({ loading: false });
    }
  },

  getById: (id) => {
    const local = get().workflows.find((w) => w.id === id);
    if (local) return local;
    return getRow<Workflow>('workflows', id);
  },

  save: (workflow) => {
    upsertRow('workflows', workflow.id, workflow);
    set((s) => ({
      workflows: s.workflows.some((w) => w.id === workflow.id)
        ? s.workflows.map((w) => (w.id === workflow.id ? workflow : w))
        : [...s.workflows, workflow],
    }));
  },

  remove: (id) => {
    deleteRow('workflows', id);
    set((s) => ({ workflows: s.workflows.filter((w) => w.id !== id) }));
  },
}));
