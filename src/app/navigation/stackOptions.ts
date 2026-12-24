import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';

/**
 * One transition for every stack so moving between screens feels the same app-wide.
 * - slide_from_right runs natively (react-native-screens), off the JS thread.
 * - freezeOnBlur stops screens hidden under a pushed screen from re-rendering
 *   (ticking clocks, query updates), so the visible transition never competes
 *   with off-screen work.
 * - iOS: swipe back from anywhere on the screen, like native apps.
 */
export const STACK_SCREEN_OPTIONS: NativeStackNavigationOptions = {
  headerShown: false,
  animation: 'slide_from_right',
  freezeOnBlur: true,
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
};
