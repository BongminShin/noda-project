import { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { v4 as uuid } from 'uuid';
import { Colors, Spacing, Radius, FontSize } from '@/constants/theme';
import { useRolesStore } from '@/store/roles';
import { api } from '@/utils/api';
import type { Role } from '@noda/shared';

export default function RoleEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const getById = useRolesStore((s) => s.getById);
  const saveRole = useRolesStore((s) => s.save);

  const isNew = id === 'new';

  const [name, setName] = useState('');
  const [persona, setPersona] = useState('');
  const [goals, setGoals] = useState('');
  const [constraints, setConstraints] = useState('');
  const [dos, setDos] = useState('');
  const [donts, setDonts] = useState('');
  const [tone, setTone] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isNew && id) {
      const role = getById(id);
      if (role) {
        setName(role.name);
        setPersona(role.persona);
        setGoals(role.goals.join('\n'));
        setConstraints(role.constraints.join('\n'));
        setDos(role.dos.join('\n'));
        setDonts(role.donts.join('\n'));
        setTone(role.tone);
      }
    }
  }, [id]);

  const toLines = (text: string) =>
    text.split('\n').map((l) => l.trim()).filter(Boolean);

  const handleSave = async () => {
    if (!name.trim() || !persona.trim()) {
      Alert.alert('Error', 'Name and persona are required');
      return;
    }
    setSaving(true);

    const payload = {
      name,
      persona,
      goals: toLines(goals),
      constraints: toLines(constraints),
      dos: toLines(dos),
      donts: toLines(donts),
      tone,
      description: persona.slice(0, 200),
      toolsAllowed: [] as string[],
      qaRubric: [] as Role['qaRubric'],
      isTemplate: false,
    };

    try {
      if (isNew) {
        const res = await api<Role>('/roles', { method: 'POST', body: payload });
        saveRole(res);
        router.replace(`/role/${res.id}`);
      } else {
        const res = await api<Role>(`/roles/${id}`, { method: 'PUT', body: payload });
        saveRole(res);
      }
    } catch {
      // Save locally
      const local: Role = {
        id: isNew ? uuid() : id!,
        ...payload,
        createdBy: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      saveRole(local);
    }
    setSaving(false);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Field label="Role Name" value={name} onChangeText={setName} placeholder="e.g. Product Manager" />
      <Field
        label="Persona (System Prompt)"
        value={persona}
        onChangeText={setPersona}
        placeholder="You are a senior product manager who..."
        multiline
        tall
      />
      <Field
        label="Goals (one per line)"
        value={goals}
        onChangeText={setGoals}
        placeholder="Deliver clear product requirements\nPrioritize user value"
        multiline
      />
      <Field
        label="Constraints (one per line)"
        value={constraints}
        onChangeText={setConstraints}
        placeholder="Stay within budget\nNo hallucinated data"
        multiline
      />
      <Field
        label="Do (one per line)"
        value={dos}
        onChangeText={setDos}
        placeholder="Use data-driven reasoning\nProvide examples"
        multiline
      />
      <Field
        label="Don't (one per line)"
        value={donts}
        onChangeText={setDonts}
        placeholder="Don't make up statistics\nDon't ignore edge cases"
        multiline
      />
      <Field label="Tone" value={tone} onChangeText={setTone} placeholder="Professional, concise, empathetic" />

      <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
        <Ionicons name="save-outline" size={18} color={Colors.white} />
        <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Role'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  tall,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  multiline?: boolean;
  tall?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.multiline, tall && styles.tall]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  content: { padding: Spacing.xl, paddingBottom: 100 },
  field: { marginBottom: Spacing.lg },
  fieldLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.md,
    color: Colors.text,
    fontSize: FontSize.md,
  },
  multiline: { minHeight: 80 },
  tall: { minHeight: 120 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accent,
    borderRadius: Radius.sm,
    padding: Spacing.lg,
    marginTop: Spacing.xl,
  },
  saveBtnText: { color: Colors.white, fontSize: FontSize.md, fontWeight: '700' },
});
