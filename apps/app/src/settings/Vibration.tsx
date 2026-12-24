import { settingsPageWords } from '@almodeer/i18n';
import { useLook } from '../kit';
import { OwnSwitch } from './OwnSwitch';
import { Section } from './Section';

/** Whether the phone answers a hand with a light tap, in the apps for iPhone and Android. */
export function Vibration() {
  const { phone: w } = settingsPageWords(useLook().locale);
  return (
    <Section name={w.title}>
      <OwnSwitch of="vibration" label={w.vibration} note={w.vibrationIs} />
    </Section>
  );
}
