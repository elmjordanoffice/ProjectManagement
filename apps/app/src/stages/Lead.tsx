import type { ReadinessItem } from '@almodeer/domain';
import { interpolate, readinessTodo, stagesPageWords } from '@almodeer/i18n';
import { Act, Acts, Go, LeadFoot, LeadLine, NotSaved, Second, Third, Tile, Unfolds, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import { Asked, useAsking } from './CheckRow';
import { Moved, type Onward } from './Onward';
import { useRows, type ChecksOf } from './useRows';

/** The first thing still open in the stage: what there is to do, why it is open, the way to settle it, and that it isn't needed here. */
export function LeadCheck({ item, size, ...of }: ChecksOf & { item: ReadinessItem; size: 'lead' | 'full' }) {
  const { locale } = useLook();
  const w = stagesPageWords(locale);
  const { name, why, note, way, more, also, marks, onMark, landing, opens } = useRows(of)(item);
  const { id, open, answers, close } = useAsking(name, marks, landing, opens);
  const making = useSaving();
  // Where nothing else settles it, the first answer is the page's one action, until its question stands open and keeping it is.
  const leads = way || open ? null : answers[0];
  return (
    <Tile tone="lead" size={size}>
      <LeadLine words={readinessTodo(locale, item)} />
      {why ? (
        <Words tone="mute" style={{ marginTop: 10 }}>
          {why}
        </Words>
      ) : null}
      {note ? (
        <Words as="note" tone="mute" record="whole" style={{ marginTop: 6 }}>
          {note}
        </Words>
      ) : null}
      {more}
      {also ? (
        <Acts>
          <Act small href={also.href}>
            {also.words}
          </Act>
        </Acts>
      ) : null}
      <LeadFoot>
        {way ? (
          <Go arrow said={interpolate(w.waySaid, { way: way.words, check: name })} waiting={making.busy} {...('href' in way ? { href: way.href } : { onPress: () => making.save(way.makes) })}>
            {way.words}
          </Go>
        ) : leads ? (
          <Go {...leads.press}>{leads.words}</Go>
        ) : null}
        {answers.map((answer, i) => {
          if (answer === leads) return null;
          const Quiet = way && i ? Third : Second;
          return (
            <Quiet key={answer.as} {...answer.press}>
              {answer.words}
            </Quiet>
          );
        })}
      </LeadFoot>
      {making.error && way && 'why' in way ? <NotSaved error={making.error} why={way.why(making.error)} /> : null}
      <Unfolds open={!!open} id={id} style={{ marginTop: 16, maxWidth: 520 }}>
        {open ? <Asked key={open} main={!way} as={open} about={landing} onMark={onMark} onKept={close} /> : null}
      </Unfolds>
    </Tile>
  );
}

/** Nothing is open in the stage, so going on is what the page asks: to the next stage, or at the end to the archive. */
export function LeadOn({ onward }: { onward: Onward }) {
  const { title, aim, words, ...to } = onward.main!;
  return (
    <Tile tone="lead" size="full">
      <LeadLine words={title} />
      {aim ? (
        <Words tone="mute" style={{ marginTop: 10 }}>
          {aim}
        </Words>
      ) : null}
      <LeadFoot>
        <Go arrow {...to}>
          {words}
        </Go>
      </LeadFoot>
      <Moved of={onward} />
    </Tile>
  );
}
