import type { ReactNode } from 'react';
import { View } from 'react-native';
import { headlines, interpolate, type HeadlineAt } from '@almodeer/i18n';
import { Framed } from '../decisions/LogPage';
import { Act, Acts, Band, Facts, Go, Heading, LargeThing, Loading, Nothing, NotLoaded, Row, Rows, useLook } from '../kit';
import { useOffers, type Offer } from '../knowledge/data';
import { lessonHref } from '../knowledge/page/Offered';
import { KNOWLEDGE_HOME } from '../knowledge/place';
import { own } from '../knowledge/words';
import { useSession } from '../state/session';
import { useLessonWords } from './useLessons';

/**
 * Plan → Decisions and lessons → From other projects: what this project made of the organisation's lessons that fit it, and
 * which still wait (docs/knowledge-and-archive.md section 14). They are read and answered in one place, Knowledge, so here
 * each is a line that leads there. Only the managers are offered them.
 */
export function Offered({ views }: { views: Parameters<typeof Framed>[0]['views'] }) {
  const { locale, layout, m } = useLook();
  const offers = useOffers();
  const { project } = useSession();
  const w = useLessonWords('');
  if (!offers.data)
    return (
      <Framed waiting space="plan" view="from-others" views={views}>
        {offers.error ? <NotLoaded error={offers.error} onRetry={() => void offers.refetch()} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 3 }]} />}
      </Framed>
    );
  const all = offers.data.offers;
  const waits = all.filter((o) => o.answer === null);
  const used = all.filter((o) => o.answer === 'useful' || o.answer === 'made_risk');
  const left = all.filter((o) => o.answer === 'not_relevant');
  const h = headlines.knowledge;
  const at: HeadlineAt = { locale, today: '' };
  const said = m.knowledge.offers;
  // What the headline says and counts stands first under it, and is not named a second time.
  const list = (title: string, of: Offer[], headed = true, foot?: ReactNode) =>
    of.length ? (
      <View key={title}>
        {headed ? <Heading size="title">{title}</Heading> : null}
        <Rows label={title}>
          {of.map((o) => (
            <Row
              key={o.lessonId}
              plain
              name={own(locale, o.title)}
              note={<Facts of={[interpolate(w.offered.from, { project: own(locale, o.projectName) }), o.answer && o.answer !== 'not_relevant' ? said.answered[o.answer] : null].filter(Boolean)} />}
              open={{ href: lessonHref(o.lessonId) }}
              acts={
                o.riskId ? (
                  <Act small href={`/plan/risks?entry=${o.riskId}`} said={`${said.openRisk}: ${o.title}`}>
                    {said.openRisk}
                  </Act>
                ) : undefined
              }
            />
          ))}
        </Rows>
        {foot}
      </View>
    ) : null;
  return (
    <Framed
      space="plan"
      view="from-others"
      views={views}
      bands={
        <Band>
          {all.length ? null : <Nothing words={w.offered.none} />}
          <View style={{ gap: 40, maxWidth: 820 }}>
            {list(
              w.offered.waits,
              waits,
              false,
              // An archived project is read-only, answers to its lessons included.
              project?.archivedOn ? null : (
                <View style={{ marginTop: 24 }}>
                  <Acts>
                    <Go wide={layout === 'phone'} arrow href={KNOWLEDGE_HOME}>
                      {w.offered.answer}
                    </Go>
                  </Acts>
                </View>
              ),
            )}
            {list(w.offered.used, used, waits.length > 0)}
            {list(w.offered.left, left)}
          </View>
        </Band>
      }
    >
      <LargeThing says={waits.length ? h.toAnswer(at, { n: waits.length }) : used.length ? h.used(at, { n: used.length }) : h.noFit(at)} level={1} />
    </Framed>
  );
}
