import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { APPROACH_CHOICES } from '@almodeer/domain';
import { approachLine, approachName, formatDate, headlines, interpolate, pluralise, type Locale } from '@almodeer/i18n';
import { WayPicture } from '../approach/WayPicture';
import { Act, Choices, DayField, Field, Heading, Lands, LargeThing, useLook, usePage, useRest, Words } from '../kit';
import type { Spots } from '../task/spots';
import { ClauseLink } from './clause';
import { aboutProblems, typed, type DayKey, type DetailKey, type NewProjectForm } from './form';
import { ClientOffers, DayOffers, fieldOf, NameOffers } from './offers';
import { useStart, type Start } from './start';

/** Narrower than this, the fields stand one under the other. */
const TOGETHER = 520;
/** And narrower than this the client has a line of its own: a third of it would cut most companies' names. */
const THREE = 680;
const GAP = 24;

/** What a day's field shows: what was typed, or the day the contract gave. */
const dayShown = (locale: Locale, form: NewProjectForm, key: DayKey) => form.typedDays[key] ?? (form[key] ? formatDate(locale, form[key], 'long') : '');

type Problems = ReturnType<typeof aboutProblems>;

/** Why the details can't be left yet, and the field to go to. */
export function detailsLack({ w, form, codes }: Start, locale: Locale): { why: string; at: string } | null {
  const problems: Problems = aboutProblems(form, codes);
  const first = (['name', 'code', 'startsOn', 'finishesOn'] as const).find((key) => problems[key]);
  if (!first) return null;
  const { needs } = w.details;
  const why = problems.name ? needs.name : problems.code === 'codeNeeded' ? needs.code : pluralise(locale, needs.change, Object.keys(problems).length);
  return { why, at: first };
}

/** The second step: what the project is called, who it is for, its two days, and how the work will run. */
export function DetailsStep({ spot }: Pick<Spots, 'spot'>) {
  const { locale, scale } = useLook();
  const { width } = usePage();
  const { w, setup, form, kept, hasContract, codes, set } = useStart();
  const [codeLeft, setCodeLeft] = useState(false);
  const d = w.details;
  const problems = aboutProblems(form, codes);
  const room = width / scale;
  const third = (width - GAP * 2) / 3;
  const day = room >= THREE ? third : (width - GAP) / 2;
  const cell = (key: string, wide: number | '100%', children: ReactNode) => (
    <View key={key} ref={spot(key)} style={{ width: room >= TOGETHER ? wide : '100%' }}>
      {children}
    </View>
  );
  const from = (key: DetailKey) => (form.fromContract[key] ? <ClauseLink of={form.fromContract[key]} short={d.within} /> : null);
  const change = (key: DetailKey) => (text: string) => set(typed(form, key, text));
  // A day the contract's own words don't give stays empty, and says why.
  const open = (key: DayKey) => (hasContract && kept && !kept.details[key] && !form[key] && !form.typedDays[key]?.trim() ? d.offer.open : undefined);
  const codeError = problems.code === 'codeTaken' ? interpolate(d.codeTaken, { code: form.code }) : problems.code === 'codeShort' && codeLeft ? d.code2to5 : null;
  return (
    <>
      <LargeThing says={(hasContract ? headlines.newProject.about : headlines.newProject.blank)({ locale, today: setup.today })} landing="step" />
      <View style={{ marginTop: 28, flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP - 0.1, rowGap: 24 }}>
        {cell(
          'name',
          third * 2 + GAP,
          <>
            <Field label={d.name} beside={from('name')} value={form.name} onChange={change('name')} placeholder={d.nameHint} landing={fieldOf('name')} />
            <NameOffers />
          </>,
        )}
        {cell(
          'code',
          third,
          <Field
            label={d.code}
            value={form.code}
            onChange={(text) => {
              setCodeLeft(false);
              set({ code: text.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5), codeTyped: true });
            }}
            onLeave={() => setCodeLeft(true)}
            placeholder={d.codeHint}
            help={form.name.trim() && !form.code ? d.code2to5 : d.codeHelp}
            error={codeError}
          />,
        )}
        {cell(
          'client',
          room >= THREE ? third : '100%',
          <>
            <Field label={w.client} beside={from('client')} value={form.client} onChange={change('client')} landing={fieldOf('client')} />
            <ClientOffers />
          </>,
        )}
        {cell(
          'startsOn',
          day,
          <>
            <DayField label={w.start} beside={from('startsOn')} landing={fieldOf('startsOn')} example={open('startsOn') ? false : 'short'} value={dayShown(locale, form, 'startsOn')} onChange={change('startsOn')} help={open('startsOn')} />
            <DayOffers of="startsOn" />
          </>,
        )}
        {cell(
          'finishesOn',
          day,
          <>
            <DayField label={w.finish} beside={from('finishesOn')} landing={fieldOf('finishesOn')} value={dayShown(locale, form, 'finishesOn')} onChange={change('finishesOn')} example={false} help={form.fromContract.finishesOn ? undefined : (open('finishesOn') ?? d.finishHelp)} error={problems.finishesOn === 'finishBeforeStart' ? d.order : null} />
            <DayOffers of="finishesOn" />
          </>,
        )}
      </View>
      <Way />
    </>
  );
}

/** The least width in which a way's card says its line in two or three rows. */
const CARD = 240;

/** How the work will run: four ways, each drawn as it runs. It can wait, and where Deputy will suggest one from the contract it does, unless it is chosen now. */
function Way() {
  const { locale } = useLook();
  const { w, setup, kept, form, template, way, set } = useStart();
  const [now, setNow] = useState(false);
  const rest = useRest();
  const d = w.details;
  const suggested = setup.deputy && !!kept;
  const ways = kept?.ways ?? [];
  return (
    <View style={{ marginTop: 40, gap: 14 }}>
      <Heading size="name">{d.way}</Heading>
      {ways.length && !template ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 4, marginTop: -6 }}>
          <Words as="note" tone="mute">
            {d.clauses}
          </Words>
          {ways.map((at) => (
            <ClauseLink key={`${at.clause} ${at.quote}`} of={at} />
          ))}
        </View>
      ) : null}
      {template && way ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
          <WayPicture of={way} />
          <View style={{ flexShrink: 1 }}>
            <Words weight="600">{approachName(locale, way)}</Words>
            <Words as="note" tone="mute">
              {interpolate(d.fromTemplate, { name: template.name })}
            </Words>
          </View>
        </View>
      ) : suggested && !way && !now ? (
        <>
          <Words balance>{d.laterRead}</Words>
          <Act landing="later" onPress={() => rest('ways', () => setNow(true))}>
            {d.now}
          </Act>
        </>
      ) : (
        <>
          <Lands at="ways">
            <Choices label={d.way} across={CARD} chosen={form.way} onChoose={(id) => set({ way: id })} choices={APPROACH_CHOICES.map((id) => ({ id, words: approachName(locale, id), note: approachLine(locale, id), picture: <WayPicture of={id} /> }))} />
          </Lands>
          {way || suggested ? (
            <Act
              onPress={() =>
                rest(suggested ? 'later' : 'ways', () => {
                  setNow(false);
                  set({ way: null });
                })
              }
            >
              {d.later}
            </Act>
          ) : (
            <Words as="note" tone="mute">
              {d.laterPlain}
            </Words>
          )}
        </>
      )}
    </View>
  );
}
