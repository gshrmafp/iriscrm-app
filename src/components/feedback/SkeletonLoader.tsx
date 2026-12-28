/**
 * Skeleton loaders with a soft shimmer sweep.
 *
 * Each SkeletonBox is a muted block (theme `skeleton`) with a faint highlight
 * band (theme `skeletonHighlight`) sliding left → right every 1.4 s, driven on
 * the UI thread by Reanimated. Colours come from the shared tokens, so light,
 * dark and company-brand themes all work. With "Remove animations" / reduced
 * motion on, the blocks stay static.
 */
import React, { useEffect, useId, useState } from 'react';
import { View, StyleSheet, type DimensionValue, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/design-system';

const SWEEP_MS = 1400;

interface SkeletonBoxProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonBox({ width = '100%', height = 16, borderRadius = 8, style }: SkeletonBoxProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const gradientId = `sk${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [boxWidth, setBoxWidth] = useState(0);
  const progress = useSharedValue(0);

  // The band is about as wide as the box (like the web), within sensible limits.
  const band = Math.min(Math.max(boxWidth * 0.9, 48), 320);

  useEffect(() => {
    if (reduceMotion || boxWidth === 0) return;
    progress.value = 0;
    progress.value = withRepeat(withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.ease) }), -1, false);
    return () => cancelAnimation(progress);
  }, [reduceMotion, boxWidth, progress]);

  const bandStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -band + progress.value * (boxWidth + band) }],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== boxWidth) setBoxWidth(w);
  };

  return (
    <View
      onLayout={reduceMotion ? undefined : onLayout}
      style={[skStyles.clip, { width, height, borderRadius, backgroundColor: colors.skeleton }, style]}
    >
      {!reduceMotion && boxWidth > 0 ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { width: band }, bandStyle]}>
          <Svg width={band} height="100%">
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={colors.skeletonHighlight} stopOpacity={0} />
                <Stop offset="0.5" stopColor={colors.skeletonHighlight} stopOpacity={1} />
                <Stop offset="1" stopColor={colors.skeletonHighlight} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width={band} height="100%" fill={`url(#${gradientId})`} />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Card shell shared by the presets: same surface + hairline as real cards. */

function SkeletonCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[skStyles.cardBase, { backgroundColor: colors.surface, borderColor: colors.border }, style]}
    >
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Sales presets (kept: Leads, Customers, Activities, Dashboard use them). */

export function SkeletonLeadCard() {
  return (
    <SkeletonCard style={skStyles.card}>
      <SkeletonBox width={44} height={44} borderRadius={22} />
      <View style={skStyles.body}>
        <SkeletonBox width="60%" height={14} borderRadius={7} />
        <SkeletonBox width="40%" height={11} borderRadius={5} style={skStyles.mt6} />
        <View style={skStyles.row}>
          <SkeletonBox width={56} height={20} borderRadius={10} />
          <SkeletonBox width={70} height={11} borderRadius={5} />
        </View>
      </View>
      <SkeletonBox width={8} height={14} borderRadius={4} />
    </SkeletonCard>
  );
}

export function SkeletonCustomerCard() {
  return (
    <SkeletonCard style={skStyles.card}>
      <SkeletonBox width={50} height={50} borderRadius={25} />
      <View style={skStyles.body}>
        <View style={skStyles.row}>
          <SkeletonBox width="50%" height={14} borderRadius={7} />
          <SkeletonBox width={52} height={20} borderRadius={10} />
        </View>
        <SkeletonBox width="65%" height={11} borderRadius={5} style={skStyles.mt6} />
        <SkeletonBox width="45%" height={11} borderRadius={5} style={skStyles.mt4} />
      </View>
    </SkeletonCard>
  );
}

export function SkeletonActivityItem() {
  return (
    <SkeletonCard style={skStyles.activityItem}>
      <SkeletonBox width={36} height={36} borderRadius={10} />
      <View style={skStyles.body}>
        <SkeletonBox width="70%" height={13} borderRadius={6} />
        <SkeletonBox width="50%" height={11} borderRadius={5} style={skStyles.mt5} />
        <SkeletonBox width="35%" height={10} borderRadius={5} style={skStyles.mt4} />
      </View>
      <SkeletonBox width={20} height={20} borderRadius={10} />
    </SkeletonCard>
  );
}

export function SkeletonDashboardStat() {
  return (
    <SkeletonCard style={skStyles.statCard}>
      <SkeletonBox width={36} height={36} borderRadius={10} />
      <SkeletonBox width="50%" height={22} borderRadius={8} style={skStyles.mt12} />
      <SkeletonBox width="70%" height={11} borderRadius={5} style={skStyles.mt6} />
    </SkeletonCard>
  );
}

/* ------------------------------------------------------------------ */
/* Generic presets for every other screen.                             */

// Fixed (not random) widths so rows look varied but never jump between renders.
const TITLE_W: DimensionValue[] = ['62%', '48%', '70%', '55%', '66%', '44%'];
const SUB_W: DimensionValue[] = ['40%', '52%', '34%', '46%', '38%', '50%'];
const LABEL_W: DimensionValue[] = ['26%', '32%', '22%', '30%'];

interface ListRowProps {
  /** Leading circle (people) or rounded square (date tiles, icons). Default true (circle). */
  avatar?: boolean | 'square';
  /** Trailing status pill. Default true. */
  trailing?: boolean;
  /** Extra text line under the subtitle. */
  lines?: 1 | 2 | 3;
  index?: number;
  style?: ViewStyle;
}

/** A list card: avatar + title + subtitle + status pill. */
export function SkeletonListRow({ avatar = true, trailing = true, lines = 2, index = 0, style }: ListRowProps) {
  const i = index % TITLE_W.length;
  return (
    <SkeletonCard style={[skStyles.listRow, style]}>
      {avatar ? <SkeletonBox width={38} height={38} borderRadius={avatar === 'square' ? 9 : 19} /> : null}
      <View style={skStyles.body}>
        <SkeletonBox width={TITLE_W[i]} height={13} borderRadius={6} />
        {lines >= 2 ? <SkeletonBox width={SUB_W[i]} height={10} borderRadius={5} style={skStyles.mt7} /> : null}
        {lines >= 3 ? <SkeletonBox width="28%" height={10} borderRadius={5} style={skStyles.mt6} /> : null}
      </View>
      {trailing ? <SkeletonBox width={54} height={20} borderRadius={10} /> : null}
    </SkeletonCard>
  );
}

interface ListProps extends Omit<ListRowProps, 'index' | 'style'> {
  count?: number;
  /** Space between rows (match the real list's gap). Default 8. */
  gap?: number;
  /** Custom row; receives the row index. */
  renderRow?: (index: number) => React.ReactNode;
  style?: ViewStyle;
}

/** A stack of skeleton rows, used as a list's ListEmptyComponent while loading. */
export function SkeletonList({ count = 6, gap = 8, renderRow, style, ...row }: ListProps) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading" style={[{ gap }, style]}>
      {Array.from({ length: count }, (_, i) =>
        renderRow ? <React.Fragment key={i}>{renderRow(i)}</React.Fragment> : <SkeletonListRow key={i} index={i} {...row} />,
      )}
    </View>
  );
}

/** Label + value pairs inside one card (profile fields, request details). */
export function SkeletonFields({ rows = 4, style }: { rows?: number; style?: ViewStyle }) {
  return (
    <SkeletonCard style={[skStyles.section, style]}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={i > 0 ? skStyles.mt14 : undefined}>
          <SkeletonBox width={LABEL_W[i % LABEL_W.length]} height={9} borderRadius={4} />
          <SkeletonBox width={SUB_W[i % SUB_W.length]} height={13} borderRadius={6} style={skStyles.mt7} />
        </View>
      ))}
    </SkeletonCard>
  );
}

/** A detail screen: header (avatar + title + meta + chips) then field cards. */
export function SkeletonDetail({ sections = 2, avatar = true, style }: { sections?: number; avatar?: boolean; style?: ViewStyle }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading" style={[skStyles.detail, style]}>
      <SkeletonCard style={skStyles.detailHeader}>
        {avatar ? <SkeletonBox width={52} height={52} borderRadius={26} /> : null}
        <View style={skStyles.body}>
          <SkeletonBox width="58%" height={17} borderRadius={7} />
          <SkeletonBox width="38%" height={11} borderRadius={5} style={skStyles.mt8} />
          <View style={skStyles.row}>
            <SkeletonBox width={64} height={22} borderRadius={11} />
            <SkeletonBox width={52} height={22} borderRadius={11} />
          </View>
        </View>
      </SkeletonCard>
      {Array.from({ length: sections }, (_, i) => (
        <View key={i}>
          <SkeletonBox width={i === 0 ? 96 : 120} height={11} borderRadius={5} style={skStyles.sectionLabel} />
          <SkeletonFields rows={i === 0 ? 4 : 3} />
        </View>
      ))}
    </View>
  );
}

/** A grid of stat tiles (leave balances, KPI strips). */
export function SkeletonStatGrid({ count = 4, columns = 2, style }: { count?: number; columns?: number; style?: ViewStyle }) {
  const basis = `${100 / columns - 2}%` as DimensionValue;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading" style={[skStyles.grid, style]}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} style={[skStyles.tile, { width: basis }]}>
          <SkeletonBox width="55%" height={10} borderRadius={5} />
          <SkeletonBox width="40%" height={22} borderRadius={7} style={skStyles.mt10} />
          <SkeletonBox width="70%" height={9} borderRadius={4} style={skStyles.mt8} />
        </SkeletonCard>
      ))}
    </View>
  );
}

/**
 * Rows for the inside of an existing card (Home cards, Profile devices).
 * No card shell of its own — the real card's title stays visible.
 */
export function SkeletonSection({ rows = 3, avatar = true, style }: { rows?: number; avatar?: boolean; style?: ViewStyle }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading" style={[skStyles.sectionRows, style]}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={skStyles.sectionRow}>
          {avatar ? <SkeletonBox width={32} height={32} borderRadius={16} /> : null}
          <View style={skStyles.body}>
            <SkeletonBox width={TITLE_W[i % TITLE_W.length]} height={12} borderRadius={6} />
            <SkeletonBox width={SUB_W[i % SUB_W.length]} height={10} borderRadius={5} style={skStyles.mt6} />
          </View>
        </View>
      ))}
    </View>
  );
}

const skStyles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  sectionLabel: { marginBottom: 8, marginLeft: 2 },
  sectionRows: { gap: 14 },
  mt4: { marginTop: 4 },
  mt5: { marginTop: 5 },
  mt6: { marginTop: 6 },
  mt7: { marginTop: 7 },
  mt8: { marginTop: 8 },
  mt10: { marginTop: 10 },
  mt12: { marginTop: 12 },
  mt14: { marginTop: 14 },
  cardBase: { borderWidth: 1 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  body: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  statCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    minHeight: 110,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  section: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detail: { padding: 16, gap: 16 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 16, padding: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tile: { borderRadius: 14, padding: 14 },
});
