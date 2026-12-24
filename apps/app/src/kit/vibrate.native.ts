import { Platform } from 'react-native';
import { AndroidHaptics, impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType, performAndroidHapticsAsync, selectionAsync } from 'expo-haptics';
import type { Moment } from './vibrate';

/** Android's own names for these moments: they follow what the phone is set to, which its plain vibration does not, and need no permission. */
const android: Record<Moment, AndroidHaptics> = {
  letGo: AndroidHaptics.Gesture_End,
  passed: AndroidHaptics.Segment_Tick,
  recorded: AndroidHaptics.Confirm,
  met: AndroidHaptics.Confirm,
  refused: AndroidHaptics.Reject,
};

const iphone: Record<Moment, () => Promise<void>> = {
  letGo: () => impactAsync(ImpactFeedbackStyle.Medium),
  passed: selectionAsync,
  recorded: () => notificationAsync(NotificationFeedbackType.Success),
  met: () => notificationAsync(NotificationFeedbackType.Success),
  refused: () => notificationAsync(NotificationFeedbackType.Warning),
};

/** Nothing vibrates before the account's own choice is known. */
let on = false;

export function allowVibration(allowed: boolean): void {
  on = allowed;
}

export function vibrate(moment: Moment): void {
  if (!on) return;
  // A phone that can't is as well used without.
  (Platform.OS === 'android' ? performAndroidHapticsAsync(android[moment]) : iphone[moment]()).catch(() => undefined);
}
