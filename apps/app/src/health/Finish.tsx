import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { healthPageWords, formatNumber, interpolate, type HealthAt } from '@almodeer/i18n';
import { Stones } from '../drawings';
import { Act, Acts, DatedRow, Heading, Lines, Panel, Pile, Rows, useLook, Words } from '../kit';
import { Two } from '../registers/Two';
import { finishOf, methodOf, releasesOf, viewsOf, type ChancesMethod, type FinishMethod, type FinishPart, type ReleaseLine } from './compose';
import type { HealthSeen } from './contract';
import { Bits } from './Bits';

/** When the project ends: how each date is worked out, and what else can be said of it, or how much is missing before it can. */
export function Finish({ at, seen, opens }: { at: HealthAt; seen: HealthSeen; opens?: { method?: boolean } | undefined }) {
  const { locale } = useLook();
  const w = healthPageWords(locale);
  const [open, setOpen] = useState(!!opens?.method);
  const [finish, method, releases, views] = [finishOf(at, seen), methodOf(at, seen), releasesOf(at, seen), viewsOf(at, seen)];
  const show = method.finish || method.chances ? () => setOpen(true) : null;
  const beside = [
    releases.length || (seen.forecast.agile && seen.running) ? <Releases key="releases" releases={releases} today={seen.today} /> : null,
    views.chances ? (
      <View key="chances" testID="health-chances">
        <Heading>{w.chances.title}</Heading>
        <View style={{ marginTop: 14, gap: 10 }}>
          <Words>{views.chances.line}</Words>
          <Stones of={views.chances.stones} />
          {show ? (
            <Act small onPress={show}>
              {views.chances.show}
            </Act>
          ) : null}
        </View>
      </View>
    ) : null,
    views.past ? (
      <View key="past" testID="health-outside">
        <Heading>{w.early.past}</Heading>
        <View style={{ marginTop: 14, gap: 6 }}>
          <Words>{views.past.said}</Words>
          <Words as="note" tone="mute">
            {views.past.basis}
          </Words>
        </View>
      </View>
    ) : null,
    views.early.length ? (
      <View key="early" testID="health-early">
        <Heading>{w.early.title}</Heading>
        <View style={{ marginTop: 4 }}>
          <Rows label={w.early.title}>
            {views.early.map(({ key, name, said, have, need }) => (
              <View key={key} style={{ paddingVertical: 12, gap: 4 }}>
                <Words weight="600">{name}</Words>
                <Words as="note" tone="mute">
                  {said}
                </Words>
                <View style={{ marginTop: 6 }}>
                  <Stones said={interpolate(w.early.said, { have: formatNumber(locale, have), need: formatNumber(locale, need) })} of={Array.from({ length: need }, (_, i) => (i < have ? 'done' : 'open'))} />
                </View>
              </View>
            ))}
          </Rows>
        </View>
      </View>
    ) : null,
  ].filter((part) => part !== null);
  const worked = <Worked of={finish} rests={show && method.finish ? show : null} />;
  return (
    <View testID="health-finish">
      {beside.length ? (
        <Two of={7}>
          {worked}
          <Pile>{beside}</Pile>
        </Two>
      ) : (
        worked
      )}
      <Method open={open} onClose={() => setOpen(false)} {...method} />
    </View>
  );
}

function Worked({ of: { title, said, pace, plan, releases }, rests }: { of: FinishPart; rests: (() => void) | null }) {
  const { locale } = useLook();
  const w = healthPageWords(locale).finish;
  return (
    <View>
      <Heading>{title}</Heading>
      <View style={{ marginTop: 14, gap: 18, maxWidth: 640 }}>
        {said ? <Words>{said}</Words> : null}
        {pace ? (
          <Dated name={pace.name} sum={pace.sum}>
            <Bits of={pace.told} />
          </Dated>
        ) : null}
        {releases.length ? (
          <View style={{ gap: 6 }}>
            {releases.map((line) => (
              <Words key={line} as="note" tone="mute">
                {line}
              </Words>
            ))}
          </View>
        ) : null}
        {plan ? (
          <Dated name={plan.name}>
            <Bits of={plan.told} />
          </Dated>
        ) : null}
      </View>
      <View style={{ marginTop: 10 }}>
        <Acts>
          {rests ? (
            <Act small onPress={rests}>
              {w.rests}
            </Act>
          ) : null}
          <Act small href="/plan/schedule">
            {w.open}
          </Act>
        </Acts>
      </View>
    </View>
  );
}

/** A date by what it assumes, with its sum. Figures and signs read from the left in both languages, and a sum breaks only at a sign. */
function Dated({ name, sum, children }: { name: string; sum?: { terms: string; comes: string } | null; children: ReactNode }) {
  const { rtl } = useLook();
  return (
    <View style={{ gap: 4 }}>
      <Words weight="500">{name}</Words>
      {sum ? (
        <Words figures style={{ direction: 'ltr', textAlign: rtl ? 'right' : 'left' }}>
          {`\u2066${sum.terms} = `}
          <Words weight="600">{sum.comes}</Words>
          {'\u2069'}
        </Words>
      ) : null}
      <Words as="note" tone="mute">
        {children}
      </Words>
    </View>
  );
}

/** Each release with a milestone, or that none has one: when it is due, when it is likely, and how sure that is. */
function Releases({ releases, today }: { releases: readonly ReleaseLine[]; today: string }) {
  const { locale } = useLook();
  const w = healthPageWords(locale).releases;
  return (
    <View testID="health-releases">
      <Heading>{w.title}</Heading>
      {releases.length ? (
        <View style={{ marginTop: 4 }}>
          <Rows label={w.title}>
            {releases.map(({ id, name, href, due, soFar, chances, stands }) => (
              <DatedRow key={id} when={{ on: due }} today={today} name={name} note={<Lines of={[<Bits key="stands" of={stands} />, ...soFar, chances]} />} open={{ href }} />
            ))}
          </Rows>
        </View>
      ) : (
        <Words style={{ marginTop: 14, marginBottom: 6 }}>{w.none}</Words>
      )}
      <Act small href="/plan/backlog?view=releases">
        {w.open}
      </Act>
    </View>
  );
}

/** How the dates and their chances are worked out, in full. */
function Method({ open, onClose, finish, chances }: { open: boolean; onClose: () => void; finish: FinishMethod | null; chances: ChancesMethod | null }) {
  const { m } = useLook();
  return (
    <Panel open={open} onClose={onClose} title={(finish ?? chances)?.title ?? ''}>
      <View testID="forecast-method" style={{ gap: 14 }}>
        {finish ? (
          <>
            <Parts of={finish.parts} />
            <Words>{finish.after}</Words>
            <Words as="note" tone="mute">
              {finish.basis}
            </Words>
          </>
        ) : null}
        {chances ? (
          <View testID="forecast-chances-method" style={{ gap: 14, marginTop: finish ? 14 : 0 }}>
            {finish ? <Heading size="name">{chances.title}</Heading> : null}
            <Parts of={chances.parts} />
            <Words>{chances.after}</Words>
            {chances.stretches.length ? (
              <View>
                <Words as="note" tone="mute">
                  {m.foresight.list.caption}
                </Words>
                <Rows label={m.foresight.list.caption}>
                  {chances.stretches.map(({ dates, share, date }) => (
                    <View key={dates} style={{ paddingVertical: 10, gap: 2 }}>
                      <Words weight="600" figures>
                        {dates}
                      </Words>
                      <Words as="note" tone="mute">
                        {share}
                      </Words>
                      {date ? <Words as="note">{date}</Words> : null}
                    </View>
                  ))}
                </Rows>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

/** Paragraphs that each open with what they are about. */
function Parts({ of }: { of: readonly { title: string; body: string }[] }) {
  return of.map(({ title, body }) => (
    <Words key={title}>
      <Words weight="600">{title}</Words>
      {` ${body}`}
    </Words>
  ));
}
