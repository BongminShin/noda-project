import { useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, FontSize } from '@/constants/theme';
import { useWorkflowsStore } from '@/store/workflows';

export default function WorkflowsScreen() {
  const router = useRouter();
  const workflows = useWorkflowsStore((s) => s.workflows);
  const loading = useWorkflowsStore((s) => s.loading);
  const loadLocal = useWorkflowsStore((s) => s.loadLocal);
  const fetchRemote = useWorkflowsStore((s) => s.fetchRemote);

  useEffect(() => {
    loadLocal();
    fetchRemote();
  }, []);

  const userWorkflows = workflows.filter((w) => !w.isTemplate);
  const templateWorkflows = workflows.filter((w) => w.isTemplate);

  return (
    <View style={styles.container}>
      <FlatList
        data={[
          { type: 'header' as const, data: null },
          ...userWorkflows.map((w) => ({ type: 'workflow' as const, data: w })),
          ...(templateWorkflows.length > 0
            ? [{ type: 'templateHeader' as const, data: null }]
            : []),
          ...templateWorkflows.map((w) => ({ type: 'template' as const, data: w })),
        ]}
        keyExtractor={(item, i) =>
          item.type === 'workflow' || item.type === 'template'
            ? item.data!.id
            : `header-${i}`
        }
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={fetchRemote} tintColor={Colors.accent} />
        }
        renderItem={({ item }) => {
          if (item.type === 'header') {
            return (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>My Workflows</Text>
                <TouchableOpacity
                  style={styles.addBtn}
                  onPress={() => router.push('/workflow/new')}
                >
                  <Ionicons name="add" size={20} color={Colors.white} />
                  <Text style={styles.addBtnText}>New</Text>
                </TouchableOpacity>
              </View>
            );
          }
          if (item.type === 'templateHeader') {
            return (
              <Text style={[styles.sectionTitle, { marginTop: Spacing.xl }]}>
                Templates
              </Text>
            );
          }
          const wf = item.data!;
          return (
            <TouchableOpacity
              style={[styles.card, item.type === 'template' && styles.templateCard]}
              onPress={() => router.push(`/workflow/${wf.id}`)}
            >
              <View style={styles.cardHeader}>
                <Ionicons
                  name={item.type === 'template' ? 'document-text-outline' : 'layers-outline'}
                  size={18}
                  color={Colors.accent}
                />
                <Text style={styles.cardName} numberOfLines={1}>{wf.name}</Text>
                {item.type === 'template' && (
                  <View style={styles.templateBadge}>
                    <Text style={styles.templateBadgeText}>Template</Text>
                  </View>
                )}
              </View>
              {wf.description ? (
                <Text style={styles.cardDesc} numberOfLines={2}>{wf.description}</Text>
              ) : null}
              <Text style={styles.cardMeta}>
                {(wf.steps as unknown[]).length} steps
              </Text>
            </TouchableOpacity>
          );
        }}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: Spacing.xl, paddingBottom: 100 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  addBtnText: { color: Colors.white, fontSize: FontSize.sm, fontWeight: '600' },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  templateCard: { borderColor: Colors.accent + '44', borderStyle: 'dashed' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cardName: { flex: 1, color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  templateBadge: {
    backgroundColor: Colors.accent + '1a',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
  },
  templateBadgeText: { color: Colors.accent, fontSize: 10, fontWeight: '600' },
  cardDesc: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: Spacing.sm },
  cardMeta: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: Spacing.sm },
});
