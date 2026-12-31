import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { healthPageWords, formatNumber, interpolate, type HealthAt } from '@almodeer/i18n';
import { Stones } from '../drawings';
import { DatedRow, Heading, Lines, Panel, Rows, Second, Third, Tile, TileActs, useLook, Words, type Press } from '../kit';
import { Chances } from '../status/Chances';
import { More } from '../status/More';
import { finishOf, methodOf, releasesOf, viewsOf, type ChancesMethod, type FinishMethod, type FinishPart, type ReleaseLine } from './compose';
import type { HealthSeen } from './contract';
import type { Opens } from './targets';
import { Bits } from './Bits';

/** When the project ends, a tile each: how each date is worked out, and what else can be said of it, or how much is missing before it can. */
export function Finish({ at, seen, press, opens }: { at: HealthAt; seen: HealthSeen; press: (opens: Opens) => Press; opens?: { method?: boolean } | undefined }) {
  const { locale } = useLook();
  const w = healthPageWords(locale);
  const [open, setOpen] = useState(!!opens?.method);
  const [finish, method, releases, views] = [finishOf(at, seen), methodOf(at, seen), releasesOf(at, seen), viewsOf(at, seen)];
  const show = method.finish || method.chances ? () => setOpen(true) : null;
  return (
    <>
      <Tile name={finish.title}>
        <Worked of={finish} press={press} rests={show && method.finish ? show : null} />
        <Method open={open} onClose={() => setOpen(false)} {...method} />
      </Tile>
      {releases.length || (seen.forecast.agile && seen.running) ? (
        <Tile name={w.releases.title} open={{ href: '/plan/backlog?view=releases', words: w.releases.open }}>
          <Releases releases={releases} today={seen.today} />
        </Tile>
      ) : null}
      {views.chances ? (
        <Tile name={w.chances.title}>
          <View testID="health-chances" style={{ marginTop: 6 }}>
            <Chances of={views.chances.of} />
          </View>
          {show ? (
            <TileActs>
              <Second onPress={show}>{views.chances.show}</Second>
            </TileActs>
          ) : null}
        </Tile>
      ) : null}
      {views.past ? (
        <Tile name={w.early.past}>
          <View testID="health-outside" style={{ marginTop: 6, gap: 6 }}>
            <Words>{views.past.said}</Words>
            <Words as="note" tone="mute">
              {views.past.basis}
            </Words>
          </View>
        </Tile>
      ) : null}
      {views.early.length ? (
        <Tile name={w.early.title}>
          <View testID="health-early">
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
        </Tile>
      ) : null}
    </>
  );
}

function Worked({ of: { said, pace, plan, act, follows }, press, rests }: { of: FinishPart; press: (opens: Opens) => Press; rests: (() => void) | null }) {
  const { locale } = useLook();
  const w = healthPageWords(locale).finish;
  return (
    <>
      <View testID="health-finish" style={{ marginTop: 6, gap: 18, maxWidth: 640 }}>
        {said ? <Words>{said}</Words> : null}
        {pace ? (
          <Dated name={pace.name} sum={pace.sum}>
            <Bits of={pace.told} />
          </Dated>
        ) : null}
        {follows.length ? (
          <View style={{ gap: 6 }}>
            {follows.map((line) => (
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
      <TileActs>
        {act ? <Second {...press(act.opens)}>{act.words}</Second> : <Second href="/plan/schedule">{w.open}</Second>}
        {rests ? <Third onPress={rests}>{w.rests}</Third> : null}
      </TileActs>
    </>
  );
}

/** A date by what it assumes, with its sum. Figures and signs read from the left in both languages, and a sum breaks only at a sign. */
export function Dated({ name, sum, children }: { name: string; sum?: { terms: string; comes: string } | null; children: ReactNode }) {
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
      {releases.length ? (
        <>
          <Rows label={w.title}>
            {releases.map(({ id, name, href, due, off, soFar, chances, stands }) => (
              <DatedRow
                key={id}
                when={{ on: due, off }}
                today={today}
                name={name}
                note={
                  <View style={{ alignSelf: 'stretch', gap: 8 }}>
                    <Lines of={[<Bits key="stands" of={stands} />, ...soFar, chances?.said]} />
                    {chances?.stones.length ? <Stones of={chances.stones} /> : null}
                  </View>
                }
                open={{ href }}
              />
            ))}
          </Rows>
          {[...new Set(releases.map(({ basis }) => basis))].map((basis) =>
            basis ? (
              <Words key={basis} as="note" tone="mute" style={{ marginTop: 10 }}>
                {basis}
              </Words>
            ) : null,
          )}
        </>
      ) : (
        <Words style={{ marginTop: 6 }}>{w.none}</Words>
      )}
    </View>
  );
}

/** The dates and their chances first, with what they rest on; how each is worked out unfolds. Plan's own page opens it too. */
export function Method({ open, onClose, finish, chances }: { open: boolean; onClose: () => void; finish: FinishMethod | null; chances: ChancesMethod | null }) {
  const { m } = useLook();
  return (
    <Panel open={open} onClose={onClose} title={(finish ?? chances)?.title ?? ''}>
      <View testID="forecast-method" style={{ gap: 18 }}>
        {finish ? (
          <>
            <Parts of={finish.parts} />
            <Words as="note" tone="mute">
              {finish.basis}
            </Words>
            <More words={finish.pace.title}>
              <Words tone="mute">{finish.pace.body}</Words>
              <Words tone="mute">{finish.after}</Words>
            </More>
          </>
        ) : null}
        {chances ? (
          <View testID="forecast-chances-method" style={{ gap: 14, marginTop: finish ? 14 : 0 }}>
            {finish ? <Heading size="name">{chances.name}</Heading> : null}
            <Chances of={chances.of} />
            <More words={chances.title}>
              <Parts of={chances.parts} />
              <Words tone="mute">{chances.after}</Words>
            </More>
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

/** What each part comes to, and under it what that is. */
function Parts({ of }: { of: readonly { title: string; body: string }[] }) {
  return of.map(({ title, body }) => (
    <View key={title} style={{ gap: 4 }}>
      <Words weight="600">{title.replace(/\.$/, '')}</Words>
      <Words tone="mute">{body}</Words>
    </View>
  ));
}
