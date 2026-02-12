import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, FontSize } from '@/constants/theme';
import type { RunStatus, StepResultStatus } from '@noda/shared';

const STATUS_CONFIG: Record<
  string,
  { color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  queued: { color: '#60a5fa', bg: '#1e40af33', icon: 'time-outline' },
  running: { color: Colors.warning, bg: '#ca8a0433', icon: 'play-outline' },
  completed: { color: Colors.success, bg: '#16a34a33', icon: 'checkmark-circle-outline' },
  failed: { color: Colors.error, bg: '#dc262633', icon: 'close-circle-outline' },
  cancelled: { color: Colors.textMuted, bg: '#64748b33', icon: 'ban-outline' },
  pending: { color: Colors.textMuted, bg: '#64748b33', icon: 'ellipse-outline' },
  skipped: { color: Colors.textMuted, bg: '#64748b33', icon: 'remove-circle-outline' },
};

export function RunStatusBadge({ status }: { status: RunStatus | StepResultStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <Ionicons name={cfg.icon} size={14} color={cfg.color} />
      <Text style={[styles.text, { color: cfg.color }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  text: { fontSize: FontSize.xs, fontWeight: '600', textTransform: 'capitalize' },
});
