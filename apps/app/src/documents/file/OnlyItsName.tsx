/** A file whose words this person may not read: what it is, and who decides that. */
import { contractPaperWords, interpolate, isolateName } from '@almodeer/i18n';
import { Paper, useInFrame, useLook, Words, type Way } from '../../kit';
import { useProjectManager } from '../../living/outgoing/useOutgoingPage';

export function OnlyItsName({ name, state, back }: { name: string; state: string; back: Way & { href: string } }) {
  const { locale } = useLook();
  const w = contractPaperWords(locale).notShared;
  const manager = useProjectManager();
  useInFrame({ name, back, wide: true, alone: true, quiet: true });
  return (
    <Paper name={name} state={state} back={back}>
      <Words as="title" heading={2} balance={false}>
        {w.title}
      </Words>
      <Words tone="mute" style={{ marginTop: 10 }}>
        {manager ? interpolate(w.ask, { name: isolateName(locale, manager) }) : w.askAnyone}
      </Words>
    </Paper>
  );
}
