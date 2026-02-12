import { create } from 'zustand';
import type { Run } from '@noda/shared';
import { api } from '@/utils/api';
import { POLL_INTERVAL_MS } from '@/constants/api';

interface RunsState {
  runs: Run[];
  activeRun: Run | null;
  loading: boolean;
  polling: boolean;

  fetchRuns: (workflowId: string) => Promise<void>;
  startRun: (workflowId: string, inputs?: Record<string, unknown>) => Promise<string>;
  pollRun: (runId: string) => void;
  stopPolling: () => void;
  cancelRun: (runId: string) => Promise<void>;
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

export const useRunsStore = create<RunsState>((set) => ({
  runs: [],
  activeRun: null,
  loading: false,
  polling: false,

  fetchRuns: async (workflowId) => {
    set({ loading: true });
    try {
      const res = await api<{ data: Run[] }>(`/workflows/${workflowId}/runs?pageSize=50`);
      set({ runs: res.data, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  startRun: async (workflowId, inputs = {}) => {
    const res = await api<{ runId: string }>(`/workflows/${workflowId}/runs`, {
      method: 'POST',
      body: { inputs },
    });
    return res.runId;
  },

  pollRun: (runId) => {
    set({ polling: true });
    const tick = async () => {
      try {
        const run = await api<Run>(`/runs/${runId}`);
        set({ activeRun: run });
        if (run.status === 'completed' || run.status === 'failed' || run.status === 'cancelled') {
          if (pollTimer) clearInterval(pollTimer);
          set({ polling: false });
        }
      } catch {
        // keep polling
      }
    };
    tick();
    pollTimer = setInterval(tick, POLL_INTERVAL_MS);
  },

  stopPolling: () => {
    if (pollTimer) clearInterval(pollTimer);
    set({ polling: false });
  },

  cancelRun: async (runId) => {
    await api(`/runs/${runId}/cancel`, { method: 'POST' });
    set((s) => ({
      activeRun: s.activeRun ? { ...s.activeRun, status: 'cancelled' } : null,
    }));
  },
}));
