import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { motion } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { web } from './web';

type RevealProps = { children: ReactNode; order?: number; style?: StyleProp<ViewStyle> };

/** How long the rise and fade take, how long each waits for the one before it, and how far it rises. */
function timing(still: boolean, order: number) {
  return {
    duration: still ? motion.reducedFade.duration : motion.emphasised.duration + 100,
    delay: still ? 0 : Math.min(order, 8) * 45,
    rise: still ? 0 : 12,
  };
}

/**
 * Brings content in with a short rise and fade, staggered by `order`, so a screen assembles rather
 * than pops. With reduced motion it only fades.
 *
 * In the browser the fade is a CSS animation, which the page reports (`document.getAnimations()`)
 * until it ends. Driven from JavaScript it was invisible there: a card arriving after the rest, as on
 * Today's list when a query adds one, read as settled while still half transparent, and a check of
 * the settled page measured its words through it as too faint.
 */
export function Reveal(props: RevealProps) {
  return Platform.OS === 'web' ? <RevealWeb {...props} /> : <RevealNative {...props} />;
}

// Keyframes compile only in a style sheet: react-native-web drops them from a style given inline.
const keyframes = StyleSheet.create({
  rise: web({
    animationKeyframes: [{ '0%': { opacity: 0, transform: 'translateY(12px)' }, '100%': { opacity: 1, transform: 'translateY(0px)' } }],
    // Easing.out(Easing.cubic), as on the other platforms.
    animationTimingFunction: 'cubic-bezier(0.33, 1, 0.68, 1)',
    animationFillMode: 'both',
  }),
  fade: web({
    animationKeyframes: [{ '0%': { opacity: 0 }, '100%': { opacity: 1 } }],
    animationTimingFunction: 'cubic-bezier(0.33, 1, 0.68, 1)',
    animationFillMode: 'both',
  }),
});

function RevealWeb({ children, order = 0, style }: RevealProps) {
  const t = useTheme();
  const still = t.prefs.reduceMotion;
  const { duration, delay } = timing(still, order);
  return <View style={[still ? keyframes.fade : keyframes.rise, web({ animationDuration: `${duration}ms`, animationDelay: `${delay}ms` }), style]}>{children}</View>;
}

function RevealNative({ children, order = 0, style }: RevealProps) {
  const t = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  const still = t.prefs.reduceMotion;
  useEffect(() => {
    const { duration, delay } = timing(still, order);
    const anim = Animated.timing(progress, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [progress, order, still]);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [timing(still, order).rise, 0] });
  return <Animated.View style={[{ opacity: progress, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}
