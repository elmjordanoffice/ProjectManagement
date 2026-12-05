import { ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export function Spinner({ size = 'small', color, label }: { size?: 'small' | 'large'; color?: string; label?: string }) {
  const t = useTheme();
  return <ActivityIndicator size={size} color={color ?? t.c.inkMuted} aria-label={label ?? t.m.common.loading} />;
}
