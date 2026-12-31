import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { frameWords, interpolate, type Locale } from '@almodeer/i18n';
import { Icon } from '../../ui/Icon';
import { CaretRightIcon, CheckIcon, DotsThreeIcon } from '../../ui/icons';
import { Spinner } from '../../ui/Spinner';
import { domProps, isWeb, web } from '../../ui/web';
import type { Press, Way } from '../hand';
import { useLook } from '../look';
import { Act, Acts, Second } from '../parts/Buttons';
import { Demo } from '../parts/Demo';
import { Menu } from '../parts/Menu';
import { useTell } from '../parts/tell';
import { Tool } from '../parts/Tools';
import { Target } from '../Target';
import { Words } from '../Words';
import { AnswerComes, underlined } from './AnswerComes';
import type { SearchAnswerProps } from './contract';
import { heardAs } from '../Heard';

const QUOTES = { en: ['“', '”'], ar: ['«', '»'] } as const;

/** Deputy's answer, under the question in the field: its sentences large, each with the numbers of the records it rests on, then those records in their own words. */
export function SearchAnswer({ reading, none, sentences, language, sources, judged, onJudge, onRemove, unsaved = false, demo = false }: SearchAnswerProps) {
  const { c, layout, locale, m, scale, still } = useLook();
  const w = frameWords(locale).search;
  const phone = layout === 'phone';
  const size = (phone ? 20 : 24) * (isWeb ? Math.min(scale, 1.6) : 1);
  const line = language === 'ar' ? (phone ? 35 / 20 : 40 / 24) : phone ? 29 / 20 : 34 / 24;

  // The page's one live line says what came, and nothing of the buttons and the records under it.
  const tell = useTell();
  const came = none ? [none.words, none.why].filter(Boolean).join(' ') : reading || sentences.map(({ words }) => words).join(' ');
  const inApp = !!none || !!reading;
  useEffect(() => {
    if (came) tell(came, inApp ? undefined : language);
  }, [tell, came, inApp, language]);
  return (
    // Why there is no answer is in the app's own words, so it isn't said to be Deputy's.
    <AnswerComes when={reading ? null : came} still={still} role="region" aria-label={none ? w.outcome : m.ask.answerLabel} aria-busy={reading ? true : undefined} style={{ paddingTop: phone ? 18 : 14, paddingHorizontal: 12, paddingBottom: 6 }}>
      {reading ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Spinner color={c.ink} label={null} />
          <Words as="note" tone="mute">
            {reading}
          </Words>
        </View>
      ) : null}
      {none ? (
        <>
          <Words as={none.over ? 'name' : 'title'} heading={2}>
            {none.words}
          </Words>
          {none.why ? (
            <View style={{ marginTop: 8 }}>
              <Words tone="mute">{none.why}</Words>
            </View>
          ) : null}
          {none.way ? <View style={{ marginTop: 14 }}><Asks way={none.way} /></View> : null}
        </>
      ) : null}
      {sentences.length ? (
        <Words style={{ fontSize: size, lineHeight: size * line, letterSpacing: language === 'ar' ? 0 : size * -0.01, writingDirection: language === 'ar' ? 'rtl' : 'ltr' }}>
          {sentences.map((sentence, i) => (
            <Text key={i} {...domProps({ lang: language })}>
              {i > 0 ? ' ' : ''}
              <Answering {...sentence} />
              {sentence.rests.map((n) => (
                <Number key={n} n={n} />
              ))}
            </Text>
          ))}
        </Words>
      ) : null}
      {sources.length ? (
        <View role="list" style={{ marginTop: 16 }}>
          {sources.map((source, i) => (
            <Source key={i} {...source} n={i + 1} />
          ))}
        </View>
      ) : null}
      <AnswerActs judged={judged} onJudge={onJudge} onRemove={onRemove} unsaved={unsaved} demo={demo} />
    </AnswerComes>
  );
}

/** Whether an answer helped, removing the question, and that its answer was written by hand. */
export function AnswerActs({ judged = null, onJudge, onRemove, unsaved = false, demo = false }: Partial<Pick<SearchAnswerProps, 'judged' | 'onJudge' | 'onRemove' | 'unsaved' | 'demo'>>) {
  const { c, locale, scale } = useLook();
  const w = frameWords(locale).search;
  const tell = useTell();
  const noted = unsaved ? w.unsaved : judged ? w.noted : null;
  const before = useRef(noted);
  useEffect(() => {
    if (noted && noted !== before.current) tell(noted);
    before.current = noted;
  }, [tell, noted]);
  // What was said stands alone, until it is to be changed: `changing` is what it is changed from, so another answer closes it.
  const [changing, setChanging] = useState<typeof judged>(null);
  const says = { helped: w.helped, wrong: w.wrong } as const;
  const choose = (how: 'helped' | 'wrong') => {
    setChanging(null);
    if (how !== judged) onJudge?.(how);
  };
  if (!onJudge && !onRemove && !demo) return null;
  return (
    <View style={{ marginTop: 12 }}>
      <Acts>
        {onJudge && judged && changing !== judged ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
              <Icon icon={CheckIcon} weight="bold" size={16 * scale} color={c.ink} />
              <Words weight="600">{says[judged]}</Words>
            </View>
            <Act small onPress={() => setChanging(judged)} landing="ask-judged">
              {w.change}
            </Act>
          </>
        ) : onJudge ? (
          (['helped', 'wrong'] as const).map((how) => (
            <Act key={how} small on={judged === how} onPress={() => choose(how)} landing="ask-judged" leaves={judged !== how}>
              {says[how]}
            </Act>
          ))
        ) : null}
        {onRemove && onJudge ? (
          <Menu label={w.more} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} groups={[[{ words: w.remove, onPress: onRemove }]]} />
        ) : onRemove ? (
          <Act small onPress={onRemove}>
            {w.remove}
          </Act>
        ) : null}
        {unsaved ? (
          <View style={{ minHeight: 44, justifyContent: 'center' }}>
            <Words as="note" tone="mute">
              {w.unsaved}
            </Words>
          </View>
        ) : null}
        {demo ? <Demo /> : null}
      </Acts>
    </View>
  );
}

/** A sentence, with the part that is read at a glance darker than the rest and a line under it. */
function Answering({ words, answers }: SearchAnswerProps['sentences'][number]) {
  const { c } = useLook();
  const at = answers ? words.indexOf(answers) : -1;
  if (!answers || at < 0) return words;
  return (
    <>
      {words.slice(0, at)}
      <Text {...underlined(c.accent)}>
        <Words weight="600">{answers}</Words>
      </Text>
      {words.slice(at + answers.length)}
    </>
  );
}

/** The number of a record, small and raised, straight after what rests on it. */
function Number({ n }: { n: number }) {
  const { c, letters, locale } = useLook();
  return (
    <Text {...domProps({ role: 'img' })} aria-label={interpolate(frameWords(locale).search.source, { number: String(n) })} style={{ fontFamily: letters('small', { weight: '600', script: 'en' }).fontFamily, fontSize: letters('small').fontSize, lineHeight: 0, color: c.mute, ...web({ verticalAlign: 'super' }) }}>
      {`\u202F${n}`}
    </Text>
  );
}

function Source({ n, quote, where, names = [], open }: SearchAnswerProps['sources'][number] & { n: number }) {
  const { c, m } = useLook();
  const script: Locale = /[\u0590-\u08FF]/.test(quote) ? 'ar' : 'en';
  const [start, end] = QUOTES[script];
  const words = `${start}${quote}${end}`;
  const from = `${interpolate(m.ask.quotedFrom, { source: [where, ...names].join(' · ') })}:`;
  const heard = heardAs(`${from} ${words}`, from);
  return (
    <View role="listitem" style={{ borderTopWidth: 1, borderColor: c.hair }}>
      <Target to={open} ring="inside" aria-label={heard.label} style={{ flexDirection: 'row', gap: 14, paddingVertical: 12 }}>
        {heard.words}
        <View aria-hidden style={{ width: 16 }}>
          <Words weight="600" tone="mute">
            {n}
          </Words>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Words record="whole" balance={false}>
            {words}
          </Words>
          <Words as="note" tone="mute" hidden={heard.hidden}>
            {where}
          </Words>
          {names.map((name) => (
            <Words key={name} as="note" tone="mute" record="longer" hidden={heard.hidden}>
              {name}
            </Words>
          ))}
        </View>
        <View style={{ alignSelf: 'center' }}>
          <Icon icon={CaretRightIcon} directional weight="bold" size={14} color={c.mute} />
        </View>
      </Target>
    </View>
  );
}

/** What can be asked in the place of what was refused. */
function Asks({ way: { words, said, ...to } }: { way: Way }) {
  return (
    <Second said={said} {...(to as Press)}>
      {words}
    </Second>
  );
}
