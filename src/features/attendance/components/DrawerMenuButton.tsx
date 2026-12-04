import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import { Menu } from 'lucide-react-native';
import { useTheme } from '@/design-system';

// ☰ — opens the app's left drawer from any screen (the action bubbles up from
// nested stacks/tabs to the drawer navigator).
export function DrawerMenuButton({ color }: { color?: string }) {
  const theme = useTheme();
  const navigation = useNavigation();
  return (
    <TouchableOpacity
      onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
      style={styles.btn}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel="Open menu"
    >
      <Menu size={22} color={color ?? theme.colors.text} strokeWidth={2} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -6, marginRight: 4 },
});
