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
import { useRolesStore } from '@/store/roles';
import type { Role } from '@noda/shared';

export default function RolesScreen() {
  const router = useRouter();
  const roles = useRolesStore((s) => s.roles);
  const loading = useRolesStore((s) => s.loading);
  const loadLocal = useRolesStore((s) => s.loadLocal);
  const fetchRemote = useRolesStore((s) => s.fetchRemote);

  useEffect(() => {
    loadLocal();
    fetchRemote();
  }, []);

  const templates = roles.filter((r) => r.isTemplate);
  const custom = roles.filter((r) => !r.isTemplate);

  return (
    <View style={styles.container}>
      <FlatList
        data={[
          ...(custom.length > 0 ? [{ type: 'header' as const, label: 'My Roles', data: null }] : []),
          ...custom.map((r) => ({ type: 'role' as const, label: '', data: r })),
          { type: 'header' as const, label: 'Templates', data: null },
          ...templates.map((r) => ({ type: 'role' as const, label: '', data: r })),
        ]}
        keyExtractor={(item, i) => (item.data ? item.data.id : `h-${i}`)}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={fetchRemote} tintColor={Colors.accent} />
        }
        renderItem={({ item }) => {
          if (item.type === 'header') {
            return (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{item.label}</Text>
                {item.label === 'My Roles' && (
                  <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() => router.push('/role/new')}
                  >
                    <Ionicons name="add" size={18} color={Colors.white} />
                  </TouchableOpacity>
                )}
              </View>
            );
          }

          const role = item.data as Role;
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push(`/role/${role.id}`)}
            >
              <View style={styles.cardHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{role.name[0]?.toUpperCase()}</Text>
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardName} numberOfLines={1}>{role.name}</Text>
                  <Text style={styles.cardDesc} numberOfLines={1}>
                    {role.description || role.persona.slice(0, 80)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </View>
              {role.qaRubric.length > 0 && (
                <View style={styles.rubricBadge}>
                  <Ionicons name="shield-checkmark-outline" size={12} color={Colors.success} />
                  <Text style={styles.rubricText}>{role.qaRubric.length} QA criteria</Text>
                </View>
              )}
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
    marginTop: Spacing.lg,
  },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  addBtn: {
    backgroundColor: Colors.accent,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accent + '26',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: Colors.accent, fontSize: FontSize.lg, fontWeight: '700' },
  cardBody: { flex: 1 },
  cardName: { color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  cardDesc: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: 2 },
  rubricBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.sm,
  },
  rubricText: { color: Colors.success, fontSize: FontSize.xs },
});
