import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { motion } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';

/**
 * Brings content in with a short rise and fade, staggered by `order`, so a screen assembles rather
 * than pops. With reduced motion it only fades.
 */
export function Reveal({ children, order = 0, style }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  const still = t.prefs.reduceMotion;
  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: still ? motion.reducedFade.duration : motion.emphasised.duration + 100,
      delay: still ? 0 : Math.min(order, 8) * 45,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start();
    return () => anim.stop();
  }, [progress, order, still]);
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [still ? 0 : 12, 0],
  });
  return <Animated.View style={[{ opacity: progress, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}
