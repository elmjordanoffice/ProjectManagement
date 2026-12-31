import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { headlines, interpolate, type HeadlineAt, type LessonPageWords } from '@almodeer/i18n';
import { Framed } from '../decisions/LogPage';
import { Act, Acts, Band, Done, Heading, LargeThing, Loading, NotLoaded, NotSaved, Second, useLanding, useLook, useTell, Words } from '../kit';
import { useOffers, useRefreshKnowledge, type Offer } from '../knowledge/data';
import { KNOWLEDGE_HOME } from '../knowledge/place';
import { RiskPanel } from '../knowledge/page/RiskPanel';
import { own, whyLines } from '../knowledge/words';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useLessonWords } from './useLessons';

/**
 * Plan → Decisions and lessons → From other projects: the organisation's lessons that fit this project, why each does, and
 * what the managers made of it (docs/knowledge-and-archive.md section 14). Only the managers are offered them.
 */
export function Offered({ views }: { views: Parameters<typeof Framed>[0]['views'] }) {
  const { locale } = useLook();
  const offers = useOffers();
  const w = useLessonWords('');
  // One that is answered here stays where it was until the page is left.
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  if (!offers.data)
    return (
      <Framed waiting space="plan" view="from-others" views={views}>
        {offers.error ? <NotLoaded error={offers.error} onRetry={() => void offers.refetch()} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 3 }]} />}
      </Framed>
    );
  const all = offers.data.offers;
  const left = all.filter((o) => o.answer === null);
  const waiting = all.filter((o) => o.answer === null || answered.has(o.lessonId));
  const past = all.filter((o) => !waiting.includes(o));
  const useful = all.filter((o) => o.answer === 'useful' || o.answer === 'made_risk').length;
  const at: HeadlineAt = { locale, today: '' };
  const says = left.length ? headlines.knowledge.fit(at, { n: left.length }) : useful ? headlines.knowledge.used(at, { n: useful }) : headlines.knowledge.noFit(at);
  const list = (title: string, of: Offer[], under = true) => (
    <View>
      {under ? <Heading size="title">{title}</Heading> : null}
      <View role="list" aria-label={title}>
        {of.map((offer, i) => (
          <One key={offer.lessonId} offer={offer} under={under} first={!i} w={w} onAnswered={() => setAnswered((was) => new Set([...was, offer.lessonId]))} />
        ))}
      </View>
    </View>
  );
  return (
    <Framed
      space="plan"
      view="from-others"
      views={views}
      bands={
        <Band>
          <View style={{ gap: 40, maxWidth: 820 }}>
            {all.length ? null : <Words tone="mute">{w.offered.none}</Words>}
            {/* The page's own heading has said it while one of them still waits. */}
            {waiting.length ? list(w.offered.fits, waiting, !left.length) : null}
            {past.length ? list(w.offered.answered, past) : null}
          </View>
        </Band>
      }
    >
      <LargeThing says={says} level={1} />
    </Framed>
  );
}

/** One lesson: what it says, what to do next time, why it fits, and the three answers, or the one that was given. */
function One({ offer, under, first, w, onAnswered }: { offer: Offer; /** Its list has a heading of its own. */ under: boolean; first: boolean; w: LessonPageWords; onAnswered: () => void }) {
  const { c, locale, m } = useLook();
  const o = m.knowledge.offers;
  const client = useTRPCClient();
  const refresh = useRefreshKnowledge();
  const tell = useTell();
  const { project } = useSession();
  // An archived project is read-only, answers to its lessons included.
  const live = !project?.archivedOn;
  const [words, setWords] = useState(false);
  const land = useLanding();
  const give = useMutation({
    meta: { saysWhy: true },
    mutationFn: async (answer: 'useful' | 'not_relevant') => {
      await client.lessons.answer.mutate({ projectId: project!.id, lessonId: offer.lessonId, answer });
      onAnswered();
      await refresh();
    },
    onSuccess: (_, answer) => tell(o.answered[answer]),
  });
  const press = (answer: 'useful' | 'not_relevant') => () => !give.isPending && give.mutate(answer);
  const landing = `offer:${offer.lessonId}`;
  /** Each of the lessons has the same presses, so whoever hears them is told which one it is for. */
  const called = (words: string) => `${words}: ${offer.title}`;
  return (
    <View role="listitem" style={{ paddingTop: first ? 0 : 24, paddingBottom: 24, gap: 10, borderTopWidth: first ? 0 : 1, borderColor: c.hair }}>
      <View style={{ gap: 2 }}>
        <Words as="name" heading={under ? 3 : 2} record="whole">
          {offer.title}
        </Words>
        <Words as="note" tone="mute">
          {interpolate(w.offered.from, { project: own(locale, offer.projectName) })}
        </Words>
      </View>
      {offer.nextTime ? (
        <View>
          <Words as="note" tone="mute">
            {w.offered.next}
          </Words>
          <Words record="whole">{offer.nextTime}</Words>
        </View>
      ) : null}
      <View>
        <Words as="note" tone="mute">
          {w.offered.why}
        </Words>
        {whyLines(locale, offer.why).map((line) => (
          <Words key={line} as="note">
            {line}
          </Words>
        ))}
      </View>
      {offer.answer ? (
        <Acts>
          <Done words={o.answered[offer.answer]} landing={landing} />
          {offer.riskId ? <Act small href={`/plan/risks?entry=${offer.riskId}`} said={called(o.openRisk)}>{o.openRisk}</Act> : null}
          <Act small href={`${KNOWLEDGE_HOME}/lessons/${offer.lessonId}`} said={called(o.openLesson)}>
            {o.openLesson}
          </Act>
        </Acts>
      ) : (
        <Acts>
          {live ? (
            <>
              <Second onPress={press('useful')} waiting={give.isPending && give.variables === 'useful'} landing={landing} said={called(o.answers.useful)}>
                {o.answers.useful}
              </Second>
              {offer.saved ? null : (
                <Act onPress={() => setWords(true)} landing={landing} said={called(o.answers.made_risk)}>
                  {o.answers.made_risk}
                </Act>
              )}
              <Act onPress={press('not_relevant')} waiting={give.isPending && give.variables === 'not_relevant'} landing={landing} said={called(o.answers.not_relevant)}>
                {o.answers.not_relevant}
              </Act>
            </>
          ) : null}
          <Act href={`${KNOWLEDGE_HOME}/lessons/${offer.lessonId}`} said={called(o.openLesson)}>
            {o.openLesson}
          </Act>
        </Acts>
      )}
      {give.error ? <NotSaved error={give.error} why={o.answerError} /> : null}
      {words && project ? (
        <RiskPanel
          of={offer}
          projectId={project.id}
          onClose={() => setWords(false)}
          onAdded={() => {
            onAnswered();
            setWords(false);
            land(landing);
          }}
          onMade={() => {
            onAnswered();
            setWords(false);
            land(landing);
            tell(o.madeRisk);
          }}
        />
      ) : null}
    </View>
  );
}
