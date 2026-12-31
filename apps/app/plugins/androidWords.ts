import { withAndroidStyles, type ConfigPlugin } from 'expo/config-plugins';

const NAME = 'WordsAsMeasured';

/**
 * Android 15 and later give a line of words more room than its letters take, for those that reach out of their own place, as a ر
 * at the end of an Arabic word does. React Native measures without that, so the last word of such a line went to a line of its own,
 * out of sight. The tail itself, 0.06 of the letters' size, is drawn wherever the words' box is wider than they are.
 * https://developer.android.com/about/versions/15/behavior-changes-15 (TextView width)
 */
const androidWords: ConfigPlugin = (config) =>
  withAndroidStyles(config, (config) => {
    const { resources } = config.modResults;
    const theme = resources.style?.find(({ $ }) => $.name === 'AppTheme');
    if (!theme) throw new Error('The Android project has no AppTheme.');
    theme.item = [...(theme.item ?? []).filter(({ $ }) => $.name !== 'android:textViewStyle'), { $: { name: 'android:textViewStyle' }, _: `@style/${NAME}` }];
    resources.style = [...resources.style!.filter(({ $ }) => $.name !== NAME), { $: { name: NAME, parent: 'Widget.AppCompat.TextView' }, item: [{ $: { name: 'android:useBoundsForWidth' }, _: 'false' }] }];
    return config;
  });

export default androidWords;
