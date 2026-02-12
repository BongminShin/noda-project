import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { Colors, Spacing, Radius, FontSize } from '@/constants/theme';

interface Props {
  channelOutputs: Record<string, unknown>;
}

/**
 * Horizontal swipe carousel for parallel (Repurpose) step outputs.
 * Each channel gets a card; swipe left/right to browse.
 */
export function ResultCarousel({ channelOutputs }: Props) {
  const { width } = useWindowDimensions();
  const cardWidth = width - Spacing.xxl * 2 - Spacing.lg;

  const channels = Object.entries(channelOutputs);

  if (channels.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No channel outputs</Text>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.label}>
        {channels.length} channel{channels.length !== 1 ? 's' : ''} — swipe to browse
      </Text>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + Spacing.md}
        decelerationRate="fast"
        contentContainerStyle={styles.scroll}
      >
        {channels.map(([channel, output]) => (
          <View key={channel} style={[styles.card, { width: cardWidth }]}>
            <View style={styles.channelBadge}>
              <Text style={styles.channelName}>{channel}</Text>
            </View>
            <Text style={styles.output} numberOfLines={20}>
              {typeof output === 'string'
                ? output
                : JSON.stringify(output, null, 2)}
            </Text>
          </View>
        ))}
      </ScrollView>
      {/* Dots indicator */}
      <View style={styles.dots}>
        {channels.map(([ch]) => (
          <View key={ch} style={styles.dot} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
  },
  scroll: {
    paddingRight: Spacing.md,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
  },
  channelBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.accent + '1a',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
    marginBottom: Spacing.sm,
  },
  channelName: {
    color: Colors.accent,
    fontSize: FontSize.xs,
    fontWeight: '600',
  },
  output: {
    color: Colors.text,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.textMuted,
  },
  empty: { padding: Spacing.lg, alignItems: 'center' },
  emptyText: { color: Colors.textMuted, fontSize: FontSize.sm },
});
