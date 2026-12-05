import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Check, Clock, X } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { badgeColors } from '@/features/attendance/components/ClockCard';
import { LeaveRequest, LeaveRequestStatus, STATUS_LABEL, STATUS_TONE, daysWord, pendingWithLabel, timeline } from '@/services/api/leave.api';

const SHORT_STATUS: Record<LeaveRequestStatus, string> = {
  PENDING_MANAGER: 'PENDING',
  PENDING_HR: 'WITH HR',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
};

export function StatusPill({ status, compact = false }: { status: LeaveRequestStatus; compact?: boolean }) {
  const theme = useTheme();
  const c = badgeColors(STATUS_TONE[status] === 'error' ? 'error' : STATUS_TONE[status], theme);
  return (
    <View style={[styles.pill, compact && styles.pillCompact, { backgroundColor: c.bg }]}>
      <AppText style={compact ? styles.pillTextCompact : styles.pillText} color={c.fg}>{compact ? SHORT_STATUS[status] : STATUS_LABEL[status].toUpperCase()}</AppText>
    </View>
  );
}

// One line about where a request stands: who has it now, or who decided.
export function statusLine(r: LeaveRequest) {
  const pending = pendingWithLabel(r);
  if (pending) return pending;
  if (r.status === 'APPROVED') return `Approved by ${r.hrDecidedByName ?? r.managerDecidedByName ?? 'HR'}`;
  if (r.status === 'REJECTED') return `Rejected by ${r.hrDecidedByName ?? r.managerDecidedByName ?? 'HR'}`;
  return r.cancelledByName ? `Cancelled by ${r.cancelledByName}` : 'Cancelled';
}

// Compact list row: colour edge · type + dates · status, then days + status line.
export function RequestRow({ request, onPress, title, right }: { request: LeaveRequest; onPress?: () => void; title?: string; right?: React.ReactNode }) {
  const theme = useTheme();
  return (
    <TouchableOpacity activeOpacity={0.7} disabled={!onPress} onPress={onPress} style={[styles.row, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={[styles.edge, { backgroundColor: request.leaveType.color }]} />
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <AppText style={styles.rowCode} color={request.leaveType.color === '#6B7280' ? theme.colors.textSecondary : request.leaveType.color}>{request.leaveType.code}</AppText>
          <AppText style={styles.rowTitle} color={theme.colors.text} numberOfLines={1}>{title ?? request.dateLabel}</AppText>
          {right ?? <StatusPill status={request.status} compact />}
        </View>
        <AppText style={styles.rowMeta} color={theme.colors.textMuted} numberOfLines={1}>
          {title ? `${request.dateLabel} · ` : ''}{daysWord(request.days)} · {statusLine(request)}
        </AppText>
      </View>
    </TouchableOpacity>
  );
}

export function TypeDot({ color, label }: { color: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.typeChip, { borderColor: `${color}55`, backgroundColor: `${color}14` }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <AppText style={styles.typeText} color={color === '#6B7280' ? theme.colors.textSecondary : color}>{label}</AppText>
    </View>
  );
}

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : null;

// Applied → Manager → HR with who acted and their note.
export function LeaveTimeline({ request, compact = false }: { request: LeaveRequest; compact?: boolean }) {
  const theme = useTheme();
  const steps = timeline(request);
  const colorOf = (s: (typeof steps)[number]['state']) =>
    s === 'done' ? theme.colors.success : s === 'current' ? theme.colors.warning : s === 'rejected' ? theme.colors.error : theme.colors.textMuted;
  const IconOf = (s: (typeof steps)[number]['state']) => (s === 'done' ? Check : s === 'current' ? Clock : s === 'rejected' ? X : null);
  if (compact) {
    return (
      <View style={styles.compactRow}>
        {steps.map((s, i) => {
          const Icon = IconOf(s.state);
          return (
            <View key={s.label} style={styles.compactStep}>
              {i > 0 ? <AppText style={styles.arrow} color={theme.colors.textMuted}>→</AppText> : null}
              {Icon ? <Icon size={11} color={colorOf(s.state)} /> : null}
              <AppText style={styles.compactText} color={colorOf(s.state)}>
                {s.label}
                {s.who && s.label !== 'Applied' ? ` (${s.who})` : ''}
                {s.state === 'skipped' && s.label === 'Manager' ? ' · skipped' : ''}
              </AppText>
            </View>
          );
        })}
      </View>
    );
  }
  return (
    <View>
      {steps.map((s, i) => {
        const Icon = IconOf(s.state);
        const c = colorOf(s.state);
        return (
          <View key={s.label} style={styles.step}>
            <View style={styles.rail}>
              <View style={[styles.node, { borderColor: c, backgroundColor: `${c}1A` }]}>{Icon ? <Icon size={13} color={c} /> : null}</View>
              {i < steps.length - 1 ? <View style={[styles.line, { backgroundColor: theme.colors.border }]} /> : null}
            </View>
            <View style={styles.stepBody}>
              <AppText style={styles.stepTitle} color={theme.colors.text}>
                {s.label}
                {s.state === 'current' ? ` · waiting${s.who ? ` for ${s.who}` : ''}` : ''}
              </AppText>
              {s.state === 'todo' && s.who ? <AppText style={styles.stepMeta} color={theme.colors.textMuted}>Next: {s.who}</AppText> : null}
              {s.state === 'skipped' ? (
                <AppText style={styles.stepMeta} color={theme.colors.textMuted}>{s.label === 'Manager' ? 'Approved by HR directly' : 'Not needed'}</AppText>
              ) : null}
              {s.state !== 'current' && s.state !== 'todo' && s.state !== 'skipped' && (s.who || s.at) ? (
                <AppText style={styles.stepMeta} color={theme.colors.textMuted}>{[s.who, fmt(s.at)].filter(Boolean).join(' · ')}</AppText>
              ) : null}
              {s.note ? (
                <View style={[styles.note, { backgroundColor: theme.colors.surfaceAlt }]}>
                  <AppText style={styles.stepMeta} color={theme.colors.textSecondary}>“{s.note}”</AppText>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' },
  pillText: { fontSize: 10, fontFamily: 'Inter-Bold', letterSpacing: 0.4 },
  pillCompact: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  pillTextCompact: { fontSize: 9, fontFamily: 'Inter-Bold', letterSpacing: 0.3 },
  row: { flexDirection: 'row', borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  edge: { width: 3 },
  rowBody: { flex: 1, paddingHorizontal: 12, paddingVertical: 9, gap: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowCode: { fontSize: 11, fontFamily: 'Inter-Bold', letterSpacing: 0.3, minWidth: 26 },
  rowTitle: { flex: 1, fontSize: 14, fontFamily: 'Inter-SemiBold' },
  rowMeta: { fontSize: 12, fontFamily: 'Inter-Regular' },
  typeChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  typeText: { fontSize: 11, fontFamily: 'Inter-SemiBold' },
  compactRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  compactStep: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  arrow: { fontSize: 11, marginHorizontal: 1 },
  compactText: { fontSize: 11, fontFamily: 'Inter-Medium' },
  step: { flexDirection: 'row', gap: 10 },
  rail: { alignItems: 'center', width: 24 },
  node: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  line: { width: 1, flex: 1, minHeight: 14 },
  stepBody: { flex: 1, paddingBottom: 14 },
  stepTitle: { fontSize: 14, fontFamily: 'Inter-SemiBold', marginTop: 2 },
  stepMeta: { fontSize: 12, fontFamily: 'Inter-Regular' },
  note: { marginTop: 4, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
});
