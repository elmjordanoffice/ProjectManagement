import { forwardRef } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Press, type PressProps, type PressRef } from './Press';
import { isWeb } from './web';

type ClickLike = GestureResponderEvent & {
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  button?: number;
  preventDefault?: () => void;
};

/**
 * A pressable that is a real link on the web (an anchor with an address, so it can be opened in a
 * new tab with a modifier key) and navigates within the app on a plain click or tap.
 */
export const PressLink = forwardRef<PressRef, Omit<PressProps, 'href' | 'role'> & { href: string }>(function PressLink(
  { href, onPress, ...rest },
  ref,
) {
  const router = useRouter();
  return (
    <Press
      ref={ref}
      role="link"
      href={href}
      {...rest}
      onPress={(e) => {
        const ev = e as ClickLike;
        if (isWeb && (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || (ev.button ?? 0) !== 0)) return;
        ev.preventDefault?.();
        onPress?.(e);
        router.navigate(href as Href);
      }}
    />
  );
});
