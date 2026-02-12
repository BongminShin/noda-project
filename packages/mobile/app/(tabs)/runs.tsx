import { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, FontSize } from '@/constants/theme';
import { api } from '@/utils/api';
import { RunStatusBadge } from '@/components/RunStatusBadge';
import type { Run } from '@noda/shared';

export default function RunsScreen() {
  const router = useRouter();
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchRuns = async () => {
    setLoading(true);
    try {
      // Fetch all runs across workflows via a general endpoint
      // For now, we use a workaround — fetch from recent runs list
      const res = await api<{ data: Run[] }>('/workflows?pageSize=100');
      const workflows = res.data as Array<{ id: string }>;

      const allRuns: Run[] = [];
      // Fetch runs for each workflow (limited to first 5 workflows)
      for (const wf of workflows.slice(0, 5)) {
        try {
          const runRes = await api<{ data: Run[] }>(`/workflows/${wf.id}/runs?pageSize=10`);
          allRuns.push(...runRes.data);
        } catch {
          // skip
        }
      }

      allRuns.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
      setRuns(allRuns);
    } catch {
      // offline — show empty
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRuns();
  }, []);

  return (
    <View style={styles.container}>
      <FlatList
        data={runs}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={fetchRuns} tintColor={Colors.accent} />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push(`/run/${item.id}`)}
          >
            <View style={styles.cardHeader}>
              <RunStatusBadge status={item.status} />
              <Text style={styles.runId}>{item.id.slice(0, 8)}...</Text>
            </View>
            <Text style={styles.meta}>
              Workflow: {item.workflowId.slice(0, 8)}...
            </Text>
            <Text style={styles.meta}>
              {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
            </Text>
            {item.error && (
              <Text style={styles.error} numberOfLines={2}>
                {item.error}
              </Text>
            )}
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={Colors.accent} style={{ marginTop: 60 }} />
          ) : (
            <View style={styles.empty}>
              <Ionicons name="play-circle-outline" size={48} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No runs yet</Text>
            </View>
          )
        }
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: Spacing.xl, paddingBottom: 100 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  runId: { color: Colors.textMuted, fontSize: FontSize.sm, fontFamily: 'monospace' },
  meta: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 4 },
  error: { color: Colors.error, fontSize: FontSize.xs, marginTop: Spacing.sm },
  empty: { alignItems: 'center', marginTop: 60, gap: Spacing.sm },
  emptyText: { color: Colors.textSecondary, fontSize: FontSize.lg, fontWeight: '600' },
});
