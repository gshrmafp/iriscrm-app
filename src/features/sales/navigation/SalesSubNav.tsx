import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { SalesTabParamList } from './types';

const ITEMS: { name: keyof SalesTabParamList; label: string }[] = [
  { name: 'Home', label: 'Dashboard' },
  { name: 'Leads', label: 'Leads' },
  { name: 'Activities', label: 'Activities' },
];

// Sales sections as a slim strip under each Sales header — the app-wide
// footer (Home · Sales · Attendance · Leave · Workspace) sits at the bottom.
export function SalesSubNav() {
  const theme = useTheme();
  const navigation = useNavigation();
  const route = useRoute();
  return (
    <View style={[styles.strip, { backgroundColor: theme.colors.surfaceAlt }]}>
      {ITEMS.map(item => {
        const active = route.name === item.name;
        return (
          <TouchableOpacity
            key={item.name}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => !active && navigation.navigate(item.name as never)}
            style={[styles.item, active && { backgroundColor: theme.colors.surface, ...theme.shadows.sm }]}
          >
            <AppText style={styles.label} color={active ? theme.colors.primary : theme.colors.textMuted}>{item.label}</AppText>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  item: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 8 },
  label: { fontSize: 13, fontFamily: 'Inter-SemiBold' },
});
