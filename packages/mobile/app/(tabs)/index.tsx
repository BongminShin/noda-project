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
import { useAuthStore } from '@/store/auth';
import { useWorkflowsStore } from '@/store/workflows';
import { useRolesStore } from '@/store/roles';
import { RunStatusBadge } from '@/components/RunStatusBadge';

export default function HomeScreen() {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const workflows = useWorkflowsStore((s) => s.workflows);
  const loadLocalWf = useWorkflowsStore((s) => s.loadLocal);
  const fetchWf = useWorkflowsStore((s) => s.fetchRemote);
  const loadLocalRoles = useRolesStore((s) => s.loadLocal);
  const fetchRoles = useRolesStore((s) => s.fetchRemote);
  const loading = useWorkflowsStore((s) => s.loading);

  useEffect(() => {
    loadLocalWf();
    loadLocalRoles();
    if (isAuthenticated) {
      fetchWf();
      fetchRoles();
    }
  }, [isAuthenticated]);

  const recentWorkflows = [...workflows]
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
    .slice(0, 10);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>
            {isAuthenticated ? `Hey, ${user?.name ?? 'there'}` : 'Welcome to Noda'}
          </Text>
          <Text style={styles.subtitle}>AI Workflow Orchestration</Text>
        </View>
        {!isAuthenticated && (
          <TouchableOpacity
            style={styles.loginBtn}
            onPress={() => router.push('/login')}
          >
            <Text style={styles.loginBtnText}>Sign In</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Quick Actions */}
      <View style={styles.actions}>
        <QuickAction
          icon="add-circle-outline"
          label="New Workflow"
          onPress={() => router.push('/workflow/new')}
        />
        <QuickAction
          icon="people-outline"
          label="Browse Roles"
          onPress={() => router.push('/(tabs)/roles')}
        />
        <QuickAction
          icon="play-circle-outline"
          label="Recent Runs"
          onPress={() => router.push('/(tabs)/runs')}
        />
      </View>

      {/* Recent Workflows */}
      <Text style={styles.sectionTitle}>Recent Workflows</Text>
      <FlatList
        data={recentWorkflows}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => {
              fetchWf();
              fetchRoles();
            }}
            tintColor={Colors.accent}
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.wfCard}
            onPress={() => router.push(`/workflow/${item.id}`)}
          >
            <View style={styles.wfHeader}>
              <Ionicons name="layers-outline" size={20} color={Colors.accent} />
              <Text style={styles.wfName} numberOfLines={1}>
                {item.name}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </View>
            {item.description ? (
              <Text style={styles.wfDesc} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}
            <View style={styles.wfMeta}>
              <Text style={styles.wfMetaText}>
                {(item.steps as unknown[]).length} step{(item.steps as unknown[]).length !== 1 ? 's' : ''}
              </Text>
              {item.tags?.length > 0 && (
                <View style={styles.tags}>
                  {item.tags.slice(0, 3).map((t) => (
                    <View key={t} style={styles.tag}>
                      <Text style={styles.tagText}>{t}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="document-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No workflows yet</Text>
            <Text style={styles.emptyHint}>
              Tap "New Workflow" to create your first automation
            </Text>
          </View>
        }
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.actionCard} onPress={onPress}>
      <Ionicons name={icon} size={24} color={Colors.accent} />
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.xl,
    paddingTop: Spacing.xxxl,
  },
  greeting: { color: Colors.text, fontSize: FontSize.xxl, fontWeight: '700' },
  subtitle: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: 2 },
  loginBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
  },
  loginBtnText: { color: Colors.white, fontWeight: '600', fontSize: FontSize.sm },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  actionCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  actionLabel: { color: Colors.text, fontSize: FontSize.xs, fontWeight: '600' },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.md,
  },
  list: { paddingHorizontal: Spacing.xl, paddingBottom: 100 },
  wfCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  wfHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  wfName: { flex: 1, color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  wfDesc: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: Spacing.sm,
    lineHeight: 18,
  },
  wfMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  wfMetaText: { color: Colors.textMuted, fontSize: FontSize.xs },
  tags: { flexDirection: 'row', gap: 4 },
  tag: {
    backgroundColor: Colors.accent + '1a',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
  },
  tagText: { color: Colors.accent, fontSize: 10, fontWeight: '600' },
  empty: { alignItems: 'center', marginTop: 60, gap: Spacing.sm },
  emptyText: { color: Colors.textSecondary, fontSize: FontSize.lg, fontWeight: '600' },
  emptyHint: { color: Colors.textMuted, fontSize: FontSize.sm },
});
