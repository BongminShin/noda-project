import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, FontSize } from '@/constants/theme';
import type { Step } from '@noda/shared';

if (Platform.OS === 'android') {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

interface Props {
  step: Step;
  index: number;
  depth?: number;
  roleName?: string;
  onPress?: () => void;
  onDragHandle?: () => void;
}

const TYPE_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  standard: 'chatbubble-outline',
  if_else: 'git-branch-outline',
  loop: 'repeat-outline',
  parallel: 'layers-outline',
};

const TYPE_LABEL: Record<string, string> = {
  standard: 'Step',
  if_else: 'If / Else',
  loop: 'Loop',
  parallel: 'Parallel',
};

export function StepCard({ step, index, depth = 0, roleName, onPress, onDragHandle }: Props) {
  const [expanded, setExpanded] = useState(false);

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  return (
    <View style={[styles.wrapper, { marginLeft: depth * 16 }]}>
      <TouchableOpacity
        style={[styles.card, depth > 0 && styles.nestedCard]}
        onPress={onPress ?? toggle}
        activeOpacity={0.7}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onLongPress={onDragHandle} style={styles.dragHandle}>
            <Ionicons name="menu-outline" size={18} color={Colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.badge}>
            <Ionicons
              name={TYPE_ICON[step.type] ?? 'ellipse-outline'}
              size={14}
              color={Colors.accent}
            />
            <Text style={styles.badgeText}>{TYPE_LABEL[step.type]}</Text>
          </View>

          <View style={styles.headerText}>
            <Text style={styles.stepName} numberOfLines={1}>
              {step.name || `Step ${index + 1}`}
            </Text>
            {roleName && (
              <Text style={styles.roleName} numberOfLines={1}>
                {roleName}
              </Text>
            )}
          </View>

          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={Colors.textMuted}
          />
        </View>

        {/* Collapsed summary */}
        {!expanded && step.instruction ? (
          <Text style={styles.summary} numberOfLines={2}>
            {step.instruction}
          </Text>
        ) : null}

        {/* Expanded accordion */}
        {expanded && (
          <View style={styles.details}>
            <DetailRow label="Instruction" value={step.instruction} />
            <DetailRow label="Model" value={step.runSettings.model} />
            <DetailRow label="Temperature" value={String(step.runSettings.temperature)} />
            <DetailRow label="Max Tokens" value={String(step.runSettings.maxTokens)} />
            {step.condition && <DetailRow label="Condition" value={step.condition} />}
            {step.loopOver && <DetailRow label="Loop Over" value={step.loopOver} />}
            {step.channels && step.channels.length > 0 && (
              <DetailRow label="Channels" value={step.channels.join(', ')} />
            )}
            {Object.keys(step.inputBindings).length > 0 && (
              <View style={styles.bindings}>
                <Text style={styles.detailLabel}>Input Bindings</Text>
                {Object.entries(step.inputBindings).map(([k, v]) => (
                  <View key={k} style={styles.bindingRow}>
                    <Text style={styles.bindingKey}>{k}</Text>
                    <View style={styles.chip}>
                      <Text style={styles.chipText}>{v}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
            {step.runSettings.enableQA && (
              <View style={styles.qaBadge}>
                <Ionicons name="shield-checkmark-outline" size={14} color={Colors.success} />
                <Text style={styles.qaText}>QA check enabled</Text>
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>

      {/* Nested children (if_else, loop) */}
      {expanded && step.children && step.children.length > 0 && (
        <View style={styles.nested}>
          {step.type === 'if_else' && (
            <Text style={styles.branchLabel}>THEN</Text>
          )}
          {step.children.map((child, i) => (
            <StepCard key={child.id} step={child} index={i} depth={depth + 1} />
          ))}
        </View>
      )}
      {expanded && step.elseChildren && step.elseChildren.length > 0 && (
        <View style={styles.nested}>
          <Text style={styles.branchLabel}>ELSE</Text>
          {step.elseChildren.map((child, i) => (
            <StepCard key={child.id} step={child} index={i} depth={depth + 1} />
          ))}
        </View>
      )}
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: Spacing.sm },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
  },
  nestedCard: {
    backgroundColor: Colors.cardNested,
    borderColor: Colors.accent + '33',
    borderLeftWidth: 3,
    borderLeftColor: Colors.accent,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dragHandle: { padding: Spacing.xs },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.accent + '1a',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
    gap: 4,
  },
  badgeText: { color: Colors.accent, fontSize: FontSize.xs, fontWeight: '600' },
  headerText: { flex: 1 },
  stepName: { color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  roleName: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 1 },
  summary: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: Spacing.sm,
    lineHeight: 18,
  },
  details: { marginTop: Spacing.md },
  detailRow: { marginBottom: Spacing.sm },
  detailLabel: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  detailValue: { color: Colors.text, fontSize: FontSize.sm },
  bindings: { marginTop: Spacing.sm },
  bindingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 4,
  },
  bindingKey: { color: Colors.textSecondary, fontSize: FontSize.sm },
  chip: {
    backgroundColor: Colors.accent + '26',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  chipText: { color: Colors.accentLight, fontSize: FontSize.xs, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  qaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.md,
  },
  qaText: { color: Colors.success, fontSize: FontSize.xs },
  nested: { marginTop: Spacing.xs },
  branchLabel: {
    color: Colors.warning,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginLeft: Spacing.lg,
    marginBottom: Spacing.xs,
    marginTop: Spacing.sm,
  },
});
