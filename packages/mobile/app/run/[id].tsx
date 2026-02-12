import { useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Share,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, FontSize } from '@/constants/theme';
import { useRunsStore } from '@/store/runs';
import { RunStatusBadge } from '@/components/RunStatusBadge';
import { ResultCarousel } from '@/components/ResultCarousel';
import type { StepResult } from '@noda/shared';

export default function RunDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const activeRun = useRunsStore((s) => s.activeRun);
  const polling = useRunsStore((s) => s.polling);
  const pollRun = useRunsStore((s) => s.pollRun);
  const stopPolling = useRunsStore((s) => s.stopPolling);
  const cancelRun = useRunsStore((s) => s.cancelRun);

  useEffect(() => {
    if (id) pollRun(id);
    return () => stopPolling();
  }, [id]);

  if (!activeRun) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.accent} size="large" />
        <Text style={styles.loadingText}>Loading run...</Text>
      </View>
    );
  }

  const stepResults = (activeRun.stepResults ?? []) as StepResult[];

  const handleShare = async (result: StepResult) => {
    const text = result.output
      ? typeof result.output === 'string'
        ? result.output
        : JSON.stringify(result.output, null, 2)
      : '';
    await Share.share({ message: text });
  };

  return (
    <View style={styles.container}>
      {/* Status Header */}
      <View style={styles.header}>
        <RunStatusBadge status={activeRun.status} />
        <Text style={styles.runId}>{activeRun.id.slice(0, 12)}...</Text>
        {polling && <ActivityIndicator color={Colors.accent} size="small" />}
      </View>

      {activeRun.error && (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={16} color={Colors.error} />
          <Text style={styles.errorText}>{activeRun.error}</Text>
        </View>
      )}

      {/* Step Results */}
      <ScrollView contentContainerStyle={styles.scroll}>
        {stepResults.map((result, index) => (
          <View key={result.stepId} style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <Text style={styles.stepIndex}>Step {index + 1}</Text>
              <RunStatusBadge status={result.status} />
            </View>

            {/* Output */}
            {result.output && (
              <View style={styles.outputBox}>
                {result.channelOutputs ? (
                  <ResultCarousel channelOutputs={result.channelOutputs} />
                ) : (
                  <Text style={styles.outputText} numberOfLines={20}>
                    {typeof result.output === 'string'
                      ? result.output
                      : JSON.stringify(result.output, null, 2)}
                  </Text>
                )}
              </View>
            )}

            {/* QA Score */}
            {result.qualityScore !== null && result.qualityScore !== undefined && (
              <View style={styles.qaRow}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={14}
                  color={result.qualityScore >= 70 ? Colors.success : Colors.warning}
                />
                <Text
                  style={[
                    styles.qaScore,
                    { color: result.qualityScore >= 70 ? Colors.success : Colors.warning },
                  ]}
                >
                  QA: {result.qualityScore}/100
                </Text>
              </View>
            )}

            {/* Suggestions */}
            {result.suggestions && result.suggestions.length > 0 && (
              <View style={styles.suggestions}>
                <Text style={styles.sugLabel}>Suggestions</Text>
                {result.suggestions.map((s, i) => (
                  <Text key={i} style={styles.sugText}>
                    {'\u2022'} {s}
                  </Text>
                ))}
              </View>
            )}

            {/* Meta */}
            <View style={styles.metaRow}>
              <Text style={styles.metaText}>{result.tokensUsed} tokens</Text>
              <Text style={styles.metaText}>{result.durationMs}ms</Text>
              <TouchableOpacity onPress={() => handleShare(result)}>
                <Ionicons name="share-outline" size={16} color={Colors.accent} />
              </TouchableOpacity>
            </View>

            {/* Logs toggle */}
            {result.logs && result.logs.length > 0 && (
              <View style={styles.logsBox}>
                {result.logs.map((log, i) => (
                  <Text key={i} style={styles.logLine}>
                    {log}
                  </Text>
                ))}
              </View>
            )}
          </View>
        ))}

        {stepResults.length === 0 && (
          <View style={styles.center}>
            <ActivityIndicator color={Colors.accent} />
            <Text style={styles.loadingText}>Waiting for results...</Text>
          </View>
        )}
      </ScrollView>

      {/* Cancel button for active runs */}
      {(activeRun.status === 'queued' || activeRun.status === 'running') && (
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => cancelRun(activeRun.id)}
          >
            <Ionicons name="stop-circle-outline" size={18} color={Colors.error} />
            <Text style={styles.cancelText}>Cancel Run</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.md },
  loadingText: { color: Colors.textSecondary, fontSize: FontSize.md },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  runId: { flex: 1, color: Colors.textMuted, fontSize: FontSize.sm, fontFamily: 'monospace' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    margin: Spacing.xl,
    padding: Spacing.md,
    backgroundColor: Colors.error + '1a',
    borderRadius: Radius.sm,
  },
  errorText: { color: Colors.error, fontSize: FontSize.sm, flex: 1 },
  scroll: { padding: Spacing.xl, paddingBottom: 120 },
  resultCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  stepIndex: { color: Colors.textSecondary, fontSize: FontSize.sm, fontWeight: '600' },
  outputBox: {
    backgroundColor: Colors.bg,
    borderRadius: Radius.sm,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  outputText: {
    color: Colors.text,
    fontSize: FontSize.sm,
    lineHeight: 20,
    fontFamily: 'monospace',
  },
  qaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: Spacing.sm,
  },
  qaScore: { fontSize: FontSize.sm, fontWeight: '600' },
  suggestions: { marginBottom: Spacing.sm },
  sugLabel: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  sugText: { color: Colors.textSecondary, fontSize: FontSize.sm, marginLeft: Spacing.sm },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  metaText: { color: Colors.textMuted, fontSize: FontSize.xs },
  logsBox: {
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    backgroundColor: Colors.bg,
    borderRadius: Radius.sm,
  },
  logLine: { color: Colors.textMuted, fontSize: 11, fontFamily: 'monospace', lineHeight: 16 },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    backgroundColor: Colors.bg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.error + '44',
  },
  cancelText: { color: Colors.error, fontSize: FontSize.md, fontWeight: '600' },
});
