import { Text, View } from 'react-native';
import { frameWords, interpolate, type Locale } from '@almodeer/i18n';
import { Icon } from '../../ui/Icon';
import { CaretRightIcon } from '../../ui/icons';
import { Spinner } from '../../ui/Spinner';
import { domProps, isWeb, web } from '../../ui/web';
import { edge } from '../edge';
import type { Way } from '../hand';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { Act } from './Act';
import type { SearchAnswerProps } from './contract';
import { heardAs } from './Heard';

const QUOTES = { en: ['“', '”'], ar: ['«', '»'] } as const;

/** Deputy's answer, under the question in the field: its sentences large, each with the numbers of the records it rests on, then those records in their own words. */
export function SearchAnswer({ reading, none, sentences, language, sources, judged, onJudge, onRemove, unsaved = false, notice }: SearchAnswerProps) {
  const { c, layout, locale, m, scale } = useLook();
  const w = frameWords(locale).search;
  const phone = layout === 'phone';
  const size = (phone ? 20 : 24) * (isWeb ? Math.min(scale, 1.6) : 1);
  const line = language === 'ar' ? (phone ? 35 / 20 : 40 / 24) : phone ? 29 / 20 : 34 / 24;
  return (
    // Why there is no answer is in the app's own words, so it isn't said to be Deputy's.
    <View role="region" aria-label={none ? w.outcome : m.ask.answerLabel} {...domProps({ 'aria-live': 'polite', 'aria-busy': reading ? true : undefined })} style={{ paddingTop: phone ? 18 : 14, paddingHorizontal: 12, paddingBottom: 6 }}>
      {reading ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Spinner color={c.ink} />
          <Words as="note" tone="mute">
            {reading}
          </Words>
        </View>
      ) : null}
      {none ? (
        <>
          <Words as="title" heading={2}>
            {none.words}
          </Words>
          {none.why ? (
            <View style={{ marginTop: 8 }}>
              <Words tone="mute">{none.why}</Words>
            </View>
          ) : null}
          {none.way ? <Outlined way={none.way} /> : null}
        </>
      ) : null}
      {sentences.length ? (
        <Words style={{ fontSize: size, lineHeight: size * line, letterSpacing: language === 'ar' ? 0 : size * -0.01, writingDirection: language === 'ar' ? 'rtl' : 'ltr' }}>
          {sentences.map((sentence, i) => (
            <Text key={i} {...domProps({ lang: language })}>
              {i > 0 ? ' ' : ''}
              {sentence.words}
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
      {onJudge || onRemove ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, marginTop: 12 }}>
          {onJudge ? (
            <>
              <Act to={{ onPress: () => onJudge('helped') }} words={w.helped} chosen={judged === 'helped'} />
              <Act to={{ onPress: () => onJudge('wrong') }} words={w.wrong} chosen={judged === 'wrong'} />
            </>
          ) : null}
          {onRemove ? <Act to={{ onPress: onRemove }} words={w.remove} /> : null}
          {judged || unsaved ? (
            <View role="status" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Words as="note" tone="mute">
                {unsaved ? w.unsaved : w.noted}
              </Words>
            </View>
          ) : null}
        </View>
      ) : null}
      {notice ? (
        <View testID="ask-demo-notice" style={{ marginTop: 6, paddingTop: 10, borderTopWidth: 1, borderColor: c.hair }}>
          <Words as="small" weight="500" tone="mute">
            {notice}
          </Words>
        </View>
      ) : null}
    </View>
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

function Source({ n, quote, where, open }: SearchAnswerProps['sources'][number] & { n: number }) {
  const { c, m } = useLook();
  const script: Locale = /[\u0590-\u08FF]/.test(quote) ? 'ar' : 'en';
  const [start, end] = QUOTES[script];
  const words = `${start}${quote}${end}`;
  const from = `${interpolate(m.ask.quotedFrom, { source: where })}:`;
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
        </View>
        <View style={{ alignSelf: 'center' }}>
          <Icon icon={CaretRightIcon} directional weight="bold" size={14} color={c.mute} />
        </View>
      </Target>
    </View>
  );
}

/** What can be asked in the place of what was refused. */
function Outlined({ way }: { way: Way }) {
  const { c } = useLook();
  return (
    <Target to={way} gives aria-label={way.said} style={[{ alignSelf: 'flex-start', minHeight: 44, marginTop: 14, paddingHorizontal: 20, justifyContent: 'center', borderRadius: 22 }, edge(c.control)]}>
      <Words weight="600">{way.words}</Words>
    </Target>
  );
}
