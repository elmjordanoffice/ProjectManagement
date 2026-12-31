/** One lesson from another project that fits this one: what it cost or saved last time, what to do this time, why it fits, and what a manager makes of it. */
import { View } from 'react-native';
import type { CostOrSaving } from '@almodeer/domain';
import { fitsLine, isolateName, knowledgePageWords, slipSum, textDirection } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { Act, Acts, Col, Cols, Done, Go, NotSaved, Target, useLanding, useLook, usePage, Words, type Press } from '../../kit';
import { useStacked } from '../../kit/parts/Rows';
import { web } from '../../ui/web';
import type { Offer, OrgLesson } from '../data';
import { KNOWLEDGE_HOME } from '../place';
import { whyLines } from '../words';
import { useAnswer } from './useOfferSteps';
import { lengthOf, stepOf, type Touch } from './ways';

export const lessonHref = (id: string) => `${KNOWLEDGE_HOME}/lessons/${id}` as const;

/** The name of something that opens, underlined under a pointer. */
export function Opens({ to, level, as = 'name', tight = false, children }: { to: Press; level?: 2 | 3; as?: 'name' | 'body'; tight?: boolean; children: string }) {
  return (
    <Target to={to} style={{ alignSelf: 'flex-start', minHeight: tight ? undefined : 32, justifyContent: 'center' }}>
      {({ hovered }) => (
        <Words as={as} weight="600" tight={as === 'body'} heading={level} record="whole" style={hovered ? [{ textDecorationLine: 'underline' }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: '4px' })] : null}>
          {children}
        </Words>
      )}
    </Target>
  );
}

/** What it cost or saved, and how long that is beside the others: a cost is solid, and what was saved an outline, so a loss and a gain are never the same bar. `over`: it stands over the lesson, not beside it. */
function Last({ cost, digits, all, over }: { cost: CostOrSaving | null; digits: number; all: readonly (CostOrSaving | null)[]; over: boolean }) {
  const { c, locale } = useLook();
  const { last } = knowledgePageWords(locale);
  if (!cost)
    return (
      <Words as="note" tone="mute" style={over ? null : { marginTop: 6 }}>
        {last.none}
      </Words>
    );
  const said = (
    <Words as="note" tone="mute">
      {last[cost.kind]}
    </Words>
  );
  return (
    <View style={{ gap: over ? 6 : 8, maxWidth: 260 + (over ? 400 : 0) }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }}>
        <Words as={over ? 'name' : 'title'} weight="600" figures>
          {slipSum(locale, String(cost.amountMinor), digits, cost.currency)}
        </Words>
        {over ? said : null}
      </View>
      <View style={{ height: marks.bar.thick, borderRadius: marks.bar.thick / 2, ...(cost.kind === 'cost' ? { backgroundColor: c.ink } : { borderWidth: 2, borderColor: c.ink }), width: `${Math.max(3, Math.round(lengthOf(cost, all) * 100))}%` }} />
      {over ? null : said}
    </View>
  );
}

/** "This time: Plan training in groups of eight." What somebody wrote in the other language starts on a line of its own. */
export function ThisTime({ large = false, children }: { large?: boolean; children: string }) {
  const { dir, layout, locale } = useLook();
  const { thisTime } = knowledgePageWords(locale);
  const [as, weight] = large ? (['name', '500'] as const) : (['body', undefined] as const);
  if (layout === 'phone' || textDirection(children, dir) !== dir)
    return (
      <View>
        <Words as={as} weight="600">
          {thisTime}
        </Words>
        <Words as={as} weight={weight} record="whole">
          {children}
        </Words>
      </View>
    );
  return (
    <Words as={as} weight={weight}>
      <Words as={as} weight="600">
        {thisTime}
      </Words>
      {`: ${children}`}
    </Words>
  );
}

/** Where the page goes once a lesson has its answer. */
export const answeredPlace = (lessonId: string) => `answered:${lessonId}`;

export interface AnswersOf {
  offer: Pick<Offer, 'lessonId' | 'answer' | 'riskId' | 'touches'>;
  /** Its title where it is one of several: whoever hears the page is told which of them a press is for. */
  among?: string;
  cost: CostOrSaving | null;
  /** It holds the page's one orange action. */
  leads: boolean;
  onOwner: (of: Touch) => void;
  /** Opens what words it as a risk of the open project. */
  onRisk: () => void;
  /** It has its answer, and stays where it is until the page is left. */
  onAnswered?: () => void;
}

/** What a manager makes of it: the one thing it asks for here, and whether it is useful. An answer that was given is said in their place. */
export function Answers({ offer, among, cost, leads, onOwner, onRisk, onAnswered }: AnswersOf) {
  const { layout, locale } = useLook();
  const w = knowledgePageWords(locale);
  const phone = layout === 'phone';
  const land = useLanding();
  const place = answeredPlace(offer.lessonId);
  const called = (words: string) => (among ? `${words}: ${isolateName(locale, among)}` : undefined);
  const give = useAnswer(offer.lessonId, () => {
    onAnswered?.();
    land(place);
  });
  if (offer.answer)
    return (
      <Acts>
        <Done words={{ useful: w.did.useful, not_relevant: w.did.notHere, made_risk: w.did.made }[offer.answer]} landing={place} />
        {offer.riskId ? (
          <Act small href={`/plan/risks?entry=${offer.riskId}`} said={called(w.openRisk)}>
            {w.openRisk}
          </Act>
        ) : null}
      </Acts>
    );
  const step = stepOf(offer.touches, cost);
  const busy = (answer: string) => give.isPending && give.variables === answer;
  const press = (answer: 'useful' | 'not_relevant') => () => !give.isPending && give.mutate(answer);
  const first = step.is === 'owner' ? { words: w.give[step.of.kind], onPress: () => onOwner(step.of), waiting: false } : step.is === 'risk' ? { words: w.makeRisk, onPress: onRisk, waiting: false } : { words: w.useful, onPress: press('useful'), waiting: busy('useful') };
  const useful = (
    <Act key="useful" small waiting={busy('useful')} onPress={press('useful')} said={called(w.useful)}>
      {w.useful}
    </Act>
  );
  const lead = leads ? (
    <Go wide={phone} waiting={first.waiting} onPress={first.onPress} said={called(first.words)}>
      {first.words}
    </Go>
  ) : null;
  return (
    <View style={{ gap: 8 }}>
      {phone ? lead : null}
      <Acts>
        {leads ? (
          phone ? null : (
            lead
          )
        ) : step.is === 'owner' ? (
          <Act small onPress={first.onPress} said={called(first.words)}>
            {first.words}
          </Act>
        ) : (
          useful
        )}
        {(leads && step.is !== 'useful') || (!leads && step.is === 'owner') ? useful : null}
        {!leads && step.is === 'risk' ? (
          <Act small onPress={first.onPress} said={called(first.words)}>
            {first.words}
          </Act>
        ) : null}
        <Act small waiting={busy('not_relevant')} onPress={press('not_relevant')} said={called(w.notHere)}>
          {w.notHere}
        </Act>
      </Acts>
      {give.error ? <NotSaved error={give.error} /> : null}
    </View>
  );
}

/** Why it fits, in a line: the records here that it speaks of, or else the words or the client they share. */
export function whyFits(at: { locale: 'en' | 'ar'; today: string }, offer: Pick<Offer, 'touches' | 'why'>): string | null {
  if (offer.touches.length) return fitsLine(at, offer.touches.map((t) => ({ kind: t.kind, owner: t.owner?.name ?? null, dueOn: t.dueOn })));
  const why = offer.why.find((r) => r.kind === 'term') ?? offer.why[0];
  return why ? whyLines(at.locale, [why])[0]! : null;
}

export function OfferRow({ offer, lesson, all, today, first, ...of }: Omit<AnswersOf, 'cost' | 'offer' | 'among'> & { offer: Offer; lesson: OrgLesson | null; all: readonly (CostOrSaving | null)[]; today: string; first: boolean }) {
  const { c, layout, locale } = useLook();
  const cost = lesson?.costOrSaving ?? null;
  const why = whyFits({ locale, today }, offer);
  const learned = lesson?.learned ?? offer.whatHappened;
  const phone = layout === 'phone';
  // Large letters leave no room beside each other for a sum and a name, unless the page is wide.
  const stacked = useStacked();
  const { wide } = usePage();
  const over = phone || (stacked && !wide);
  // On a phone the page's first lesson has its answer in sight: why it fits stands before it, and its story after it.
  const early = phone && first;
  const story = learned ? (
    <Words tone="mute" record="whole">
      {learned}
    </Words>
  ) : null;
  const reason = why ? (
    <Words as="note" tone="mute">
      {why}
    </Words>
  ) : null;
  const next = offer.nextTime ? <ThisTime>{offer.nextTime}</ThisTime> : null;
  const answers = (
    <View style={{ marginTop: phone ? 8 : 4 }}>
      <Answers offer={offer} among={offer.title} cost={cost} {...of} />
    </View>
  );
  return (
    <View role="listitem" style={[{ paddingVertical: 26 }, first ? { paddingTop: 0 } : { borderTopWidth: 1, borderTopColor: c.hair }]}>
      <Cols apart={12}>
        <Col of={3} narrow={over ? 12 : 4}>
          <Last cost={cost} digits={lesson?.digits ?? 2} all={all} over={over} />
        </Col>
        <Col of={9} narrow={over ? 12 : 8}>
          <View style={{ gap: 8, maxWidth: 640 }}>
            <View style={{ gap: 2 }}>
              <Opens to={{ href: lessonHref(offer.lessonId) }} level={2}>
                {offer.title}
              </Opens>
              {early ? reason : story}
            </View>
            {early ? answers : null}
            <View style={{ gap: early ? 8 : 2 }}>
              {early ? story : null}
              {next}
              {early ? null : reason}
            </View>
            {early ? null : answers}
          </View>
        </Col>
      </Cols>
    </View>
  );
}
