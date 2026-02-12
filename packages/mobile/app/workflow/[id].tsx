import { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { v4 as uuid } from 'uuid';
import { Colors, Spacing, Radius, FontSize } from '@/constants/theme';
import { useWorkflowsStore } from '@/store/workflows';
import { useRolesStore } from '@/store/roles';
import { useRunsStore } from '@/store/runs';
import { StepCard } from '@/components/StepCard';
import { api } from '@/utils/api';
import type { Workflow, Step, DEFAULT_RUN_SETTINGS } from '@noda/shared';

const DEFAULT_SETTINGS = {
  model: 'gpt-4o',
  temperature: 0.7,
  maxTokens: 4096,
  enableQA: true,
};

export default function WorkflowBuilderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const getById = useWorkflowsStore((s) => s.getById);
  const saveWorkflow = useWorkflowsStore((s) => s.save);
  const roles = useRolesStore((s) => s.roles);
  const startRun = useRunsStore((s) => s.startRun);
  const pollRun = useRunsStore((s) => s.pollRun);

  const isNew = id === 'new';
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [steps, setSteps] = useState<Step[]>([]);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!isNew && id) {
      const wf = getById(id);
      if (wf) {
        setName(wf.name);
        setDescription(wf.description);
        setSteps(wf.steps);
      }
    }
  }, [id]);

  const addStep = (type: Step['type'] = 'standard') => {
    const defaultRole = roles[0];
    const newStep: Step = {
      id: uuid(),
      type,
      roleId: defaultRole?.id ?? '',
      name: type === 'standard' ? 'New Step' : type === 'if_else' ? 'Condition' : type === 'loop' ? 'Loop' : 'Parallel',
      instruction: '',
      inputBindings: {},
      outputSchema: null,
      runSettings: DEFAULT_SETTINGS,
      order: steps.length,
      children: type !== 'standard' ? [] : undefined,
      elseChildren: type === 'if_else' ? [] : undefined,
      condition: type === 'if_else' ? '{{prev.output}} != ""' : undefined,
      loopOver: type === 'loop' ? '{{prev.items}}' : undefined,
      channels: type === 'parallel' ? ['Twitter', 'LinkedIn', 'Blog'] : undefined,
    };
    setSteps([...steps, newStep]);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Workflow name is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name,
        description,
        steps: steps as unknown as Record<string, unknown>[],
        isTemplate: false,
        tags: [] as string[],
      };

      if (isNew) {
        const res = await api<Workflow>('/workflows', {
          method: 'POST',
          body: payload,
        });
        saveWorkflow(res);
        router.replace(`/workflow/${res.id}`);
      } else {
        const res = await api<Workflow>(`/workflows/${id}`, {
          method: 'PUT',
          body: payload,
        });
        saveWorkflow(res);
      }
    } catch (e: unknown) {
      // Save locally if offline
      const localWf: Workflow = {
        id: isNew ? uuid() : id!,
        name,
        description,
        steps,
        createdBy: '',
        isTemplate: false,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      saveWorkflow(localWf);
    }
    setSaving(false);
  };

  const handleRun = async () => {
    if (isNew || !id) {
      Alert.alert('Save First', 'Please save the workflow before running.');
      return;
    }
    setRunning(true);
    try {
      const runId = await startRun(id);
      pollRun(runId);
      router.push(`/run/${runId}`);
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to start run');
    }
    setRunning(false);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Workflow Meta */}
        <TextInput
          style={styles.nameInput}
          value={name}
          onChangeText={setName}
          placeholder="Workflow name"
          placeholderTextColor={Colors.textMuted}
        />
        <TextInput
          style={styles.descInput}
          value={description}
          onChangeText={setDescription}
          placeholder="Description (optional)"
          placeholderTextColor={Colors.textMuted}
          multiline
        />

        {/* Step List — vertical card stack */}
        <View style={styles.stepList}>
          {steps.map((step, index) => (
            <View key={step.id}>
              {index > 0 && (
                <View style={styles.connector}>
                  <View style={styles.connectorLine} />
                  <Ionicons name="arrow-down" size={14} color={Colors.textMuted} />
                  <View style={styles.connectorLine} />
                </View>
              )}
              <StepCard
                step={step}
                index={index}
                roleName={roles.find((r) => r.id === step.roleId)?.name}
              />
            </View>
          ))}
        </View>

        {/* Add Step Buttons */}
        <View style={styles.addStepRow}>
          <AddStepBtn label="+ Step" onPress={() => addStep('standard')} />
          <AddStepBtn label="+ If/Else" onPress={() => addStep('if_else')} />
          <AddStepBtn label="+ Loop" onPress={() => addStep('loop')} />
          <AddStepBtn label="+ Parallel" onPress={() => addStep('parallel')} />
        </View>
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={styles.actionBar}>
        <TouchableOpacity
          style={styles.saveBtn}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={Colors.white} size="small" />
          ) : (
            <>
              <Ionicons name="save-outline" size={18} color={Colors.white} />
              <Text style={styles.saveBtnText}>Save</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.runBtn, (isNew || running) && styles.btnDisabled]}
          onPress={handleRun}
          disabled={isNew || running}
        >
          {running ? (
            <ActivityIndicator color={Colors.white} size="small" />
          ) : (
            <>
              <Ionicons name="play" size={18} color={Colors.white} />
              <Text style={styles.runBtnText}>Run</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

function AddStepBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.addBtn} onPress={onPress}>
      <Text style={styles.addBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { padding: Spacing.xl, paddingBottom: 120 },
  nameInput: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  descInput: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    marginBottom: Spacing.xxl,
    minHeight: 40,
  },
  stepList: {},
  connector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  connectorLine: {
    width: 1,
    height: 8,
    backgroundColor: Colors.border,
  },
  addStepRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xl,
  },
  addBtn: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  addBtnText: { color: Colors.accent, fontSize: FontSize.sm, fontWeight: '600' },
  actionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: Spacing.md,
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    backgroundColor: Colors.bg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  saveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.md,
  },
  saveBtnText: { color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  runBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accent,
    borderRadius: Radius.sm,
    padding: Spacing.md,
  },
  runBtnText: { color: Colors.white, fontSize: FontSize.md, fontWeight: '700' },
  btnDisabled: { opacity: 0.4 },
});
