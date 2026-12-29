import React, { useState } from 'react';
import { ScrollView, View, TouchableOpacity, StyleSheet, RefreshControl, Image, Linking, ActivityIndicator } from 'react-native';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Menu, Edit3, Hash, Briefcase, Building2, MapPin, UserRound, CalendarDays, Phone, Mail, Home, HeartPulse,
  Users, UserCheck, Wallet, Landmark, CreditCard, FileText, ChevronRight, ShieldCheck, Clock3, CalendarOff,
} from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import {
  hrmsApi, Employee, EmployeeLifecycleStatus, HrDocument, LIFECYCLE_LABELS, EMPLOYMENT_TYPE_LABELS, DOCUMENT_CATEGORY_LABELS,
  apiErrorMessage, documentLinkUrl, employeePhotoPath, formatHrDate, formatWeekdays,
} from '@/services/api/hrms.api';
import { useAuthImageSource } from '@/features/attendance/hooks/useAuthImage';
import { toast } from '@/components/feedback/Toast';
import { HrmsStackParamList } from '@/features/hrms/navigation/types';
import { SkeletonDetail } from '@/components/feedback';

type Nav = NativeStackNavigationProp<HrmsStackParamList>;

export const MY_EMPLOYEE_QUERY_KEY = ['hrms', 'employees', 'me'] as const;

type Row = {
  Icon: React.ComponentType<any>;
  label: string;
  value?: string | null;
  /** Second line under the value (e.g. an email). */
  sub?: string | null;
  onPress?: () => void;
};

function statusColors(status: EmployeeLifecycleStatus, theme: ReturnType<typeof useTheme>) {
  switch (status) {
    case 'CONFIRMED': return { bg: theme.colors.successLight, fg: theme.colors.success };
    case 'NOTICE': return { bg: theme.colors.warningLight, fg: theme.colors.warning };
    case 'EXITED': return { bg: theme.colors.surfaceAlt, fg: theme.colors.textMuted };
    default: return { bg: theme.colors.primaryLight, fg: theme.colors.primary };
  }
}

function DetailCard({ title, rows }: { title: string; rows: Row[] }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <AppText style={styles.sectionTitle} color={theme.colors.textMuted}>{title.toUpperCase()}</AppText>
      <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        {rows.map((row, i) => (
          <TouchableOpacity
            key={row.label}
            disabled={!row.onPress}
            onPress={row.onPress}
            activeOpacity={0.7}
            accessibilityRole={row.onPress ? 'button' : undefined}
            style={[
              styles.row,
              i < rows.length - 1 ? { borderBottomColor: theme.colors.border } : { borderBottomWidth: 0 },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: theme.colors.surfaceAlt }]}>
              <row.Icon size={16} color={theme.colors.textSecondary} strokeWidth={2} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={styles.rowLabel} color={theme.colors.textMuted}>{row.label}</AppText>
              <AppText style={styles.rowValue} color={row.value ? theme.colors.text : theme.colors.textMuted}>
                {row.value || '—'}
              </AppText>
              {row.sub ? (
                <AppText style={styles.rowSub} color={row.onPress ? theme.colors.primary : theme.colors.textMuted} numberOfLines={1}>
                  {row.sub}
                </AppText>
              ) : null}
            </View>
            {row.onPress ? <Mail size={16} color={theme.colors.textMuted} strokeWidth={2} /> : null}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function employmentRows(e: Employee): Row[] {
  return [
    { Icon: Hash, label: 'Employee code', value: e.userId },
    { Icon: Briefcase, label: 'Designation', value: e.designation?.name },
    { Icon: Building2, label: 'Department', value: e.department?.name },
    { Icon: MapPin, label: 'Branch', value: e.user.region?.name ?? e.user.regionId },
    { Icon: Briefcase, label: 'Employment type', value: EMPLOYMENT_TYPE_LABELS[e.employmentType] },
    { Icon: CalendarDays, label: 'Joining date', value: e.joiningDate ? formatHrDate(e.joiningDate) : null },
    ...(e.probationEndsOn ? [{ Icon: CalendarDays, label: 'Probation ends', value: formatHrDate(e.probationEndsOn) }] : []),
    ...(e.weeklyOffsOverride?.length ? [{ Icon: CalendarOff, label: 'Weekly off', value: formatWeekdays(e.weeklyOffsOverride) }] : []),
    ...(e.groupMemberships?.length
      ? [{ Icon: Users, label: e.groupMemberships.length > 1 ? 'Groups' : 'Group', value: e.groupMemberships.map(m => m.group.name).join(', ') }]
      : []),
  ];
}

const mailTo = (email?: string | null) =>
  email ? () => { Linking.openURL(`mailto:${email}`).catch(() => toast.error('No email app found')); } : undefined;

// Reporting hierarchy (client FRD): reporting manager, alternate manager,
// coordinator and accounts manager. Tap one with an email to write to them.
function reportingRows(e: Employee): Row[] {
  const person = (Icon: Row['Icon'], label: string, p?: { name: string; email?: string | null } | null): Row => ({
    Icon, label, value: p?.name, sub: p?.email, onPress: mailTo(p?.email),
  });
  return [
    person(UserRound, 'Reporting manager', e.user.reportingTo),
    person(UserCheck, 'Alternate manager', e.alternateManager),
    person(Users, 'Coordinator', e.coordinator),
    person(Wallet, 'Accounts manager', e.accountsManager),
  ];
}

// "House 12, Sector 4, Gurugram, Haryana 122001"
function fullAddress(line?: string | null, city?: string | null, state?: string | null, pin?: string | null) {
  const place = [city, [state, pin].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return [line, place].filter(Boolean).join(', ') || null;
}

function contactRows(e: Employee): Row[] {
  const emergency = e.emergencyContactName
    ? `${e.emergencyContactName}${e.emergencyContactRel ? ` (${e.emergencyContactRel})` : ''}${e.emergencyContactPhone ? ` · ${e.emergencyContactPhone}` : ''}`
    : null;
  return [
    { Icon: Mail, label: 'Work email', value: e.user.email },
    { Icon: Phone, label: 'Phone', value: e.phone },
    { Icon: Mail, label: 'Personal email', value: e.personalEmail },
    { Icon: Home, label: 'Current address', value: fullAddress(e.currentAddress, e.currentCity, e.currentState, e.currentPincode) },
    { Icon: Home, label: 'Permanent address', value: fullAddress(e.permanentAddress, e.permanentCity, e.permanentState, e.permanentPincode) },
    { Icon: HeartPulse, label: 'Emergency contact', value: emergency },
  ];
}

function ProfilePhoto({ employee, initials }: { employee: Employee; initials: string }) {
  const theme = useTheme();
  const source = useAuthImageSource(employee.photoStorageKey ? employeePhotoPath(employee.userId, employee.photoStorageKey) : null);
  const [failed, setFailed] = useState(false);
  return (
    <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
      {source && !failed ? (
        <Image source={source} style={styles.avatarImg} onError={() => setFailed(true)} accessibilityLabel="Profile photo" />
      ) : (
        <AppText style={styles.avatarText}>{initials}</AppText>
      )}
    </View>
  );
}

// Bank & IDs — always masked for the person themself.
function BankCard({ employeeCode }: { employeeCode: string }) {
  const { data } = useQuery({
    queryKey: ['hrms', 'employees', employeeCode, 'statutory'],
    queryFn: () => hrmsApi.getStatutory(employeeCode).then(r => r.data),
    staleTime: 5 * 60_000,
    retry: false,
  });
  if (!data) return null;
  const hasAny = data.bankName || data.bankAccount || data.pan || data.aadhaar;
  if (!hasAny) return null;
  return (
    <DetailCard
      title="Bank & IDs"
      rows={[
        { Icon: Landmark, label: 'Bank', value: data.bankName, sub: data.ifsc ? `IFSC ${data.ifsc}` : null },
        { Icon: UserRound, label: 'Account holder', value: data.accountHolderName },
        { Icon: CreditCard, label: 'Account number', value: data.bankAccount },
        { Icon: Hash, label: 'PAN', value: data.pan },
        { Icon: Hash, label: 'Aadhaar', value: data.aadhaar },
      ]}
    />
  );
}

function DocumentsCard({ employeeCode }: { employeeCode: string }) {
  const theme = useTheme();
  const [opening, setOpening] = useState<string | null>(null);
  const { data: documents } = useQuery({
    queryKey: ['hrms', 'employees', employeeCode, 'documents'],
    queryFn: () => hrmsApi.listDocuments(employeeCode).then(r => r.data),
    staleTime: 60_000,
    retry: false,
  });
  if (!documents) return null;

  const open = async (doc: HrDocument) => {
    setOpening(doc.id);
    try {
      const { data } = await hrmsApi.documentLink(employeeCode, doc.id);
      await Linking.openURL(documentLinkUrl(data.path));
    } catch (err) {
      toast.error('Could not open the document', apiErrorMessage(err, 'Please try again.'));
    } finally {
      setOpening(null);
    }
  };

  return (
    <View style={styles.section}>
      <AppText style={styles.sectionTitle} color={theme.colors.textMuted}>MY DOCUMENTS</AppText>
      <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        {documents.length === 0 ? (
          <AppText style={styles.emptyDocs} color={theme.colors.textMuted}>
            No documents yet. HR uploads your Aadhaar, PAN and bank proof.
          </AppText>
        ) : (
          documents.map((doc, i) => {
            const verified = !!doc.verifiedAt;
            return (
              <TouchableOpacity
                key={doc.id}
                onPress={() => open(doc)}
                disabled={opening !== null}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Open ${doc.title}`}
                style={[styles.row, i < documents.length - 1 ? { borderBottomColor: theme.colors.border } : { borderBottomWidth: 0 }]}
              >
                <View style={[styles.rowIcon, { backgroundColor: theme.colors.surfaceAlt }]}>
                  <FileText size={16} color={theme.colors.textSecondary} strokeWidth={2} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText style={styles.rowValue} color={theme.colors.text} numberOfLines={1}>{doc.title}</AppText>
                  <View style={styles.docMeta}>
                    <AppText style={styles.rowLabel} color={theme.colors.textMuted}>{DOCUMENT_CATEGORY_LABELS[doc.category] ?? doc.category}</AppText>
                    <View style={styles.docStatus}>
                      {verified ? (
                        <ShieldCheck size={12} color={theme.colors.success} strokeWidth={2.2} />
                      ) : (
                        <Clock3 size={12} color={theme.colors.warning} strokeWidth={2.2} />
                      )}
                      <AppText style={styles.rowLabel} color={verified ? theme.colors.success : theme.colors.warning}>
                        {verified ? 'Verified' : 'Pending verification'}
                      </AppText>
                    </View>
                  </View>
                </View>
                {opening === doc.id ? (
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                ) : (
                  <ChevronRight size={16} color={theme.colors.textMuted} strokeWidth={2} />
                )}
              </TouchableOpacity>
            );
          })
        )}
      </View>
    </View>
  );
}

export function MyHrProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { data: employee, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: MY_EMPLOYEE_QUERY_KEY,
    queryFn: () => hrmsApi.getMyEmployee().then(r => r.data),
    staleTime: 60_000,
  });

  const initials = (employee?.user.name ?? 'U').split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase();
  const status = employee ? statusColors(employee.lifecycleStatus, theme) : null;

  return (
    <Screen edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity
          onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
          style={styles.headerBtn}
          activeOpacity={0.7}
          accessibilityLabel="Open menu"
        >
          <Menu size={22} color={theme.colors.text} strokeWidth={2} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <AppText style={styles.headerTitle} color={theme.colors.text}>My Workspace</AppText>
          <AppText style={styles.headerSub} color={theme.colors.textMuted}>Employee profile</AppText>
        </View>
        {employee ? (
          <TouchableOpacity
            onPress={() => navigation.navigate('EditHrContact')}
            style={[styles.headerBtn, styles.editBtn, { backgroundColor: theme.colors.surfaceAlt, borderColor: theme.colors.border }]}
            activeOpacity={0.75}
            accessibilityLabel="Edit contact details"
          >
            <Edit3 size={16} color={theme.colors.textSecondary} strokeWidth={2} />
          </TouchableOpacity>
        ) : null}
      </View>

      {isLoading ? (
        <SkeletonDetail sections={3} />
      ) : isError || !employee ? (
        <View style={styles.center}>
          <AppText style={styles.emptyText} color={theme.colors.textMuted}>
            Couldn't load your employee record. Pull down to retry, or contact HR if this keeps happening.
          </AppText>
          <TouchableOpacity onPress={() => refetch()} style={[styles.retryBtn, { backgroundColor: theme.colors.primary }]}>
            <AppText style={styles.retryText} color="#FFF">Retry</AppText>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.colors.primary} />}
        >
          <View style={[styles.identity, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <ProfilePhoto employee={employee} initials={initials} />
            <View style={{ flex: 1 }}>
              <AppText style={styles.name} color={theme.colors.text}>{employee.user.name}</AppText>
              <AppText style={styles.subtitle} color={theme.colors.textMuted}>
                {[employee.designation?.name, employee.department?.name].filter(Boolean).join(' · ') || employee.userId}
              </AppText>
              {status ? (
                <View style={[styles.statusPill, { backgroundColor: status.bg }]}>
                  <AppText style={styles.statusText} color={status.fg}>{LIFECYCLE_LABELS[employee.lifecycleStatus]}</AppText>
                </View>
              ) : null}
            </View>
          </View>

          <DetailCard title="Employment" rows={employmentRows(employee)} />
          <DetailCard title="Reporting" rows={reportingRows(employee)} />
          <DetailCard title="Contact" rows={contactRows(employee)} />
          <BankCard employeeCode={employee.userId} />
          <DocumentsCard employeeCode={employee.userId} />
          <AppText style={styles.hint} color={theme.colors.textMuted}>
            Employment, reporting, bank details and documents are managed by HR. Tap the pencil to update your contact details.
          </AppText>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  headerBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  editBtn: { borderRadius: 10, borderWidth: 1 },
  headerTitle: { fontSize: 18, fontFamily: 'Inter-SemiBold' },
  headerSub: { fontSize: 12, fontFamily: 'Inter-Regular' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: 'Inter-Regular', textAlign: 'center' },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  retryText: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  scroll: { padding: 16, paddingBottom: 40 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: 56, height: 56 },
  avatarText: { fontSize: 20, fontFamily: 'Inter-Bold', color: '#FFF' },
  name: { fontSize: 17, fontFamily: 'Inter-SemiBold' },
  subtitle: { fontSize: 13, fontFamily: 'Inter-Regular', marginTop: 2 },
  statusPill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginTop: 6 },
  statusText: { fontSize: 11, fontFamily: 'Inter-SemiBold' },
  section: { marginTop: 20 },
  sectionTitle: { fontSize: 10, fontFamily: 'Inter-SemiBold', letterSpacing: 1.1, marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rowIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 11, fontFamily: 'Inter-Medium' },
  rowValue: { fontSize: 14, fontFamily: 'Inter-Regular', marginTop: 1 },
  rowSub: { fontSize: 12, fontFamily: 'Inter-Regular', marginTop: 1 },
  docMeta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  docStatus: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  emptyDocs: { fontSize: 13, fontFamily: 'Inter-Regular', padding: 14 },
  hint: { fontSize: 11, fontFamily: 'Inter-Regular', marginTop: 12, marginLeft: 4 },
});
