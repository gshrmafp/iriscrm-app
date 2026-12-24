import React, { useState } from 'react';
import { StyleSheet, TextLayoutEvent, TextStyle, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';

/**
 * Text cut to a few lines with a "Read more" / "Show less" toggle. The toggle
 * only appears when the text is longer than `lines`.
 */
export function ExpandableText({
  text,
  lines = 2,
  style,
  color,
}: {
  text: string;
  lines?: number;
  style?: TextStyle;
  color?: string;
}) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  // Measured on the full (unclamped) layout, so it knows the real line count.
  const onTextLayout = (e: TextLayoutEvent) => {
    if (!expanded) setOverflows(e.nativeEvent.lines.length > lines);
  };

  return (
    <View>
      <AppText style={style} color={color} numberOfLines={expanded ? undefined : lines}>
        {text}
      </AppText>
      {/* Invisible copy used only to count lines. */}
      <View style={styles.measure} pointerEvents="none">
        <AppText style={style} color={color} onTextLayout={onTextLayout}>
          {text}
        </AppText>
      </View>
      {overflows ? (
        <TouchableOpacity onPress={() => setExpanded(v => !v)} hitSlop={8} style={styles.toggle} accessibilityRole="button">
          <AppText style={styles.toggleText} color={theme.colors.primary}>{expanded ? 'Show less' : 'Read more'}</AppText>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  measure: { position: 'absolute', opacity: 0, left: 0, right: 0 },
  toggle: { alignSelf: 'flex-start', marginTop: 2 },
  toggleText: { fontSize: 12, fontFamily: 'Inter-SemiBold' },
});
