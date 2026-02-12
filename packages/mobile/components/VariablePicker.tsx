import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  FlatList,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, FontSize } from '@/constants/theme';
import type { Step } from '@noda/shared';

interface Props {
  steps: Step[];
  currentStepIndex: number;
  onSelect: (ref: string) => void;
}

/**
 * Variable chip picker — shows available references from previous steps.
 * Inserts {{stepId.field}} syntax.
 */
export function VariablePicker({ steps, currentStepIndex, onSelect }: Props) {
  const [visible, setVisible] = useState(false);

  const previousSteps = steps.slice(0, currentStepIndex);

  const options: { label: string; ref: string }[] = [];

  // Always offer {{prev.output}}
  if (previousSteps.length > 0) {
    options.push({ label: 'Previous → output', ref: '{{prev.output}}' });
    options.push({ label: 'Previous → text', ref: '{{prev.text}}' });
  }

  // Add specific step references
  for (const step of previousSteps) {
    const id = step.id.slice(0, 8);
    const label = step.name || `Step`;
    options.push({ label: `${label} → output`, ref: `{{${step.id}.output}}` });
    options.push({ label: `${label} → text`, ref: `{{${step.id}.text}}` });

    if (step.outputSchema) {
      const props = (step.outputSchema as { properties?: Record<string, unknown> }).properties;
      if (props) {
        for (const field of Object.keys(props)) {
          options.push({
            label: `${label} → ${field}`,
            ref: `{{${step.id}.${field}}}`,
          });
        }
      }
    }
  }

  return (
    <>
      <TouchableOpacity style={styles.trigger} onPress={() => setVisible(true)}>
        <Ionicons name="code-slash-outline" size={16} color={Colors.accent} />
        <Text style={styles.triggerText}>Insert Variable</Text>
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="slide">
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Insert Variable Reference</Text>
              <TouchableOpacity onPress={() => setVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>

            {options.length === 0 ? (
              <Text style={styles.empty}>No previous steps available</Text>
            ) : (
              <FlatList
                data={options}
                keyExtractor={(_, i) => String(i)}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.option}
                    onPress={() => {
                      onSelect(item.ref);
                      setVisible(false);
                    }}
                  >
                    <Text style={styles.optionLabel}>{item.label}</Text>
                    <View style={styles.chip}>
                      <Text style={styles.chipText}>{item.ref}</Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
  },
  triggerText: { color: Colors.accent, fontSize: FontSize.sm, fontWeight: '600' },
  overlay: {
    flex: 1,
    backgroundColor: '#00000088',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    maxHeight: '60%',
    padding: Spacing.xl,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  sheetTitle: { color: Colors.text, fontSize: FontSize.lg, fontWeight: '700' },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  optionLabel: { color: Colors.text, fontSize: FontSize.md },
  chip: {
    backgroundColor: Colors.accent + '26',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  chipText: { color: Colors.accentLight, fontSize: FontSize.xs, fontFamily: 'monospace' },
  empty: { color: Colors.textMuted, fontSize: FontSize.md, textAlign: 'center', marginTop: Spacing.xxl },
});
