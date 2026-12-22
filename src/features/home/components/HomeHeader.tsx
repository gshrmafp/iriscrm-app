import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search } from 'lucide-react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { useAppSelector } from '@/app/store/hooks';
import { DrawerMenuButton } from '@/features/attendance/components/DrawerMenuButton';
import { Avatar } from './PeopleBits';

// ☰ · "Search your colleagues" · your avatar.
export function HomeHeader() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const name = useAppSelector(s => s.auth.user?.name) ?? 'Me';
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 8, backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
      <View style={styles.header}>
      <DrawerMenuButton />
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => navigation.navigate('PeopleSearch' as never)}
        style={[styles.search, { backgroundColor: theme.colors.surfaceAlt }]}
        accessibilityRole="search"
      >
        <AppText style={styles.placeholder} color={theme.colors.textMuted}>Search your colleagues</AppText>
        <Search size={18} color={theme.colors.textSecondary} />
      </TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.navigate('HrmsStack' as never)} accessibilityLabel="My profile">
        <Avatar name={name} size={36} />
      </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 14, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 12, paddingHorizontal: 14, height: 40 },
  placeholder: { fontSize: 14, fontFamily: 'Inter-Regular' },
});
