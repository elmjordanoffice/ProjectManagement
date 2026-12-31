import { withAndroidStyles, type ConfigPlugin } from 'expo/config-plugins';

const ITEM = 'android:selectableItemBackground';

/**
 * Android lays this over whatever a keyboard is on, as a lighter square behind the round corners of our parts, and it stood there for a
 * moment as the app opened too. Our parts draw a ring of their own (`src/kit/focusMark.android.ts`), the same as on the web.
 * https://developer.android.com/develop/ui/views/touch-and-input/keyboard-input/navigation (default focus highlight)
 */
const androidFocus: ConfigPlugin = (config) =>
  withAndroidStyles(config, (config) => {
    const theme = config.modResults.resources.style?.find(({ $ }) => $.name === 'AppTheme');
    if (!theme) throw new Error('The Android project has no AppTheme.');
    theme.item = [...(theme.item ?? []).filter(({ $ }) => $.name !== ITEM), { $: { name: ITEM }, _: '@android:color/transparent' }];
    return config;
  });

export default androidFocus;
