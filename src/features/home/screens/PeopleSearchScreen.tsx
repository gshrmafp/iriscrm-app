import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Check, X } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { Screen } from '@/components/common/Screen';
import { AppText } from '@/components/common/AppText';
import { PEOPLE_KEYS, peopleApi } from '@/services/api/people.api';
import { Avatar, PersonRow } from '@/features/home/components/PeopleBits';
import { clearRecentPeople, loadRecentPeople } from '@/features/home/recentPeople';
import { HomeStackParamList } from '@/features/home/navigation/types';
import { SkeletonSection } from '@/components/feedback';

type Nav = NativeStackNavigationProp<HomeStackParamList>;
type Option = { id: string; name: string };

function Picker({ title, options, value, onPick, onClose }: { title: string; options: Option[]; value?: string; onPick: (o: Option | null) => void; onClose: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: theme.colors.surface, paddingBottom: insets.bottom + 8 }]}>
        <AppText style={styles.sheetTitle} color={theme.colors.text}>{title}</AppText>
        <FlatList
          data={[{ id: '', name: `All ${title.toLowerCase()}s` }, ...options]}
          keyExtractor={o => o.id || 'all'}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity style={[styles.option, { borderBottomColor: theme.colors.border }]} onPress={() => onPick(item.id ? item : null)}>
              <AppText style={styles.optionText} color={theme.colors.text}>{item.name}</AppText>
              {(item.id || undefined) === value ? <Check size={18} color={theme.colors.primary} /> : null}
            </TouchableOpacity>
          )}
        />
      </View>
    </Modal>
  );
}

// "Search your colleagues": name / email / designation, by department or branch.
export function PeopleSearchScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<RouteProp<HomeStackParamList, 'PeopleSearch'>>();
  const [q, setQ] = useState('');
  const [department, setDepartment] = useState<Option | null>(params?.departmentId ? { id: params.departmentId, name: params.departmentName ?? 'Department' } : null);
  const [region, setRegion] = useState<Option | null>(null);
  const [picker, setPicker] = useState<'department' | 'location' | null>(null);
  const [recent, setRecent] = useState<{ userId: string; name: string }[]>([]);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      void loadRecentPeople().then(setRecent);
    }, []),
  );
  useEffect(() => () => {
    if (debounce.current) clearTimeout(debounce.current);
  }, []);

  const departments = useQuery({ queryKey: PEOPLE_KEYS.departments, queryFn: () => peopleApi.departments().then(r => r.data), staleTime: 600000 });
  const regions = useQuery({ queryKey: PEOPLE_KEYS.regions, queryFn: () => peopleApi.regions().then(r => r.data), staleTime: 600000 });
  const filters = { q: q || undefined, departmentId: department?.id, regionId: region?.id };
  const results = useInfiniteQuery({
    queryKey: PEOPLE_KEYS.search(filters),
    queryFn: ({ pageParam }) => peopleApi.search({ ...filters, page: pageParam, pageSize: 30 }).then(r => r.data),
    initialPageParam: 1,
    getNextPageParam: last => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
  const people = results.data?.pages.flatMap(p => p.items) ?? [];
  const total = results.data?.pages[0]?.total ?? 0;
  const searching = !!q || !!department || !!region;

  const Chip = ({ label, value, onPress, onClear }: { label: string; value?: string; onPress: () => void; onClear: () => void }) => (
    <TouchableOpacity onPress={onPress} style={[styles.chip, { borderColor: theme.colors.primary, backgroundColor: value ? theme.colors.primaryLight : 'transparent' }]}>
      <AppText style={styles.chipText} color={theme.colors.primary} numberOfLines={1}>{value ?? label}</AppText>
      {value ? (
        <TouchableOpacity onPress={onClear} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <X size={14} color={theme.colors.primary} />
        </TouchableOpacity>
      ) : null}
    </TouchableOpacity>
  );

  const header = (
    <View>
      <AppText style={styles.kicker} color={theme.colors.textMuted}>SEARCH BY</AppText>
      <View style={styles.chips}>
        <Chip label="Department" value={department?.name} onPress={() => setPicker('department')} onClear={() => setDepartment(null)} />
        <Chip label="Location" value={region?.name} onPress={() => setPicker('location')} onClear={() => setRegion(null)} />
      </View>
      {!searching && recent.length ? (
        <View style={styles.recentBlock}>
          <View style={styles.recentHead}>
            <AppText style={styles.kicker} color={theme.colors.textMuted}>RECENTLY VIEWED</AppText>
            <TouchableOpacity onPress={() => clearRecentPeople().then(() => setRecent([]))}>
              <AppText style={styles.clear} color={theme.colors.primary}>Clear all</AppText>
            </TouchableOpacity>
          </View>
          <View style={styles.recentRow}>
            {recent.map(r => (
              <TouchableOpacity key={r.userId} style={styles.recent} onPress={() => navigation.navigate('Person', { userId: r.userId })}>
                <Avatar name={r.name} size={50} />
                <AppText style={styles.recentName} color={theme.colors.text} numberOfLines={1}>{r.name.split(' ')[0]}</AppText>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}
      <AppText style={[styles.kicker, styles.dirTitle] as never} color={theme.colors.textMuted}>
        {searching ? `${total} RESULT${total === 1 ? '' : 'S'}` : 'EMPLOYEE DIRECTORY'}
      </AppText>
    </View>
  );

  return (
    <Screen edges={['left', 'right']}>
      <View style={[styles.top, { paddingTop: insets.top + 8, backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back} accessibilityLabel="Back">
          <ArrowLeft size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <TextInput
          autoFocus
          defaultValue=""
          onChangeText={text => {
            if (debounce.current) clearTimeout(debounce.current);
            debounce.current = setTimeout(() => setQ(text.trim()), 300);
          }}
          placeholder="Search your colleagues"
          placeholderTextColor={theme.colors.textMuted}
          returnKeyType="search"
          autoCorrect={false}
          style={[styles.input, { backgroundColor: theme.colors.surfaceAlt, color: theme.colors.text }]}
        />
      </View>
      <FlatList
        data={people}
        keyExtractor={p => p.userId}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListHeaderComponentStyle={styles.listHeader}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        onEndReachedThreshold={0.4}
        onEndReached={() => results.hasNextPage && !results.isFetchingNextPage && results.fetchNextPage()}
        renderItem={({ item, index }) => <PersonRow person={item} divider={index < people.length - 1} onPress={() => navigation.navigate('Person', { userId: item.userId })} />}
        ListEmptyComponent={
          results.isLoading ? <SkeletonSection rows={7} style={{ paddingHorizontal: 16, paddingTop: 12 }} /> : <AppText style={styles.empty} color={theme.colors.textMuted}>No colleagues match.</AppText>
        }
        ListFooterComponent={results.isFetchingNextPage ? <ActivityIndicator color={theme.colors.primary} style={styles.loader} /> : undefined}
      />
      {picker === 'department' ? (
        <Picker
          title="Department"
          options={(departments.data ?? []).map(d => ({ id: d.id, name: d.name })).sort((a, b) => a.name.localeCompare(b.name))}
          value={department?.id}
          onPick={o => { setDepartment(o); setPicker(null); }}
          onClose={() => setPicker(null)}
        />
      ) : null}
      {picker === 'location' ? (
        <Picker
          title="Location"
          options={(regions.data ?? []).map(r => ({ id: r.id, name: r.name })).sort((a, b) => a.name.localeCompare(b.name))}
          value={region?.id}
          onPick={o => { setRegion(o); setPicker(null); }}
          onClose={() => setPicker(null)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, height: 42, borderRadius: 12, paddingHorizontal: 14, fontSize: 15, fontFamily: 'Inter-Regular' },
  listHeader: { paddingHorizontal: 14, paddingTop: 14 },
  kicker: { fontSize: 11, fontFamily: 'Inter-SemiBold', letterSpacing: 0.6 },
  dirTitle: { marginTop: 18, marginBottom: 4 },
  chips: { flexDirection: 'row', gap: 10, marginTop: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 8, maxWidth: 200 },
  chipText: { fontSize: 14, fontFamily: 'Inter-SemiBold' },
  recentBlock: { marginTop: 18 },
  recentHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  clear: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
  recentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 },
  recent: { width: 64, alignItems: 'center' },
  recentName: { fontSize: 12, fontFamily: 'Inter-Medium', marginTop: 4 },
  loader: { marginVertical: 20 },
  empty: { textAlign: 'center', marginTop: 30, fontSize: 14, fontFamily: 'Inter-Regular' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '70%', borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingTop: 14 },
  sheetTitle: { fontSize: 16, fontFamily: 'Inter-Bold', paddingHorizontal: 18, paddingBottom: 8 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  optionText: { fontSize: 15, fontFamily: 'Inter-Regular' },
});
