/**
 * Lessons from other projects, offered to this project's managers (docs/knowledge-and-archive.md
 * section 14; decision E76): code chose them and says why in words, so a manager can disagree. Each
 * offer answers with "Useful", "Not for this project" or "Make it a risk", which makes a draft risk
 * from the lesson's words for a manager to confirm. Today shows the highest unanswered one; Plan →
 * Decisions and lessons → From other projects shows every offer, answered or not, with its answer.
 * The team is never shown them: they find the organisation's lessons in Knowledge.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { detailLine, interpolate, offersSentence, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ErrorState, PageSkeleton, Tag, Text, useToast } from '../ui';
import { RegisterShell } from '../registers/Page';
import { viewHref, type RegisterView } from '../registers/views';
import { useOffers, useRefreshKnowledge, type Offer } from './data';
import { KNOWLEDGE_HOME } from './place';
import { own, whyLines } from './words';

/** One lesson offered: its project, its title, what to do next time, why it fits, and its answer or the three buttons. */
export function OfferCard({ offer, heading }: { offer: Offer; heading?: string }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const router = useRouter();
  const refresh = useRefreshKnowledge();
  const { project } = useSession();
  const o = t.m.knowledge.offers;
  const phone = t.layout === 'phone';
  const failed = () => toast.error(o.answerError);
  const answer = useMutation(trpc.lessons.answer.mutationOptions({ onSuccess: () => refresh(), onError: failed }));
  const risk = useMutation(
    trpc.lessons.makeRisk.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(o.madeRisk);
      },
      onError: failed,
    }),
  );
  const busy = answer.isPending || risk.isPending;
  return (
    <Card padding={phone ? space[4] : space[5]}>
      <View style={{ gap: space[3] }} testID="lesson-offer">
        {heading ? (
          <Text variant="footnote" weight="600" tone="muted">
            {heading}
          </Text>
        ) : null}
        <Text variant="headline" level={3} autoDirection>
          {offer.title}
        </Text>
        {offer.nextTime ? (
          <Text variant="body" autoDirection>
            {interpolate(o.nextTime, { text: own(t.locale, offer.nextTime) })}
          </Text>
        ) : null}
        <View style={{ gap: space[1] }} testID="offer-why">
          {whyLines(t.locale, offer.why).map((line) => (
            <Text key={line} variant="footnote" tone="muted">
              {line}
            </Text>
          ))}
        </View>
        {offer.answer ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
            <Tag label={o.answered[offer.answer]} />
            {offer.riskId ? <Button label={o.openRisk} variant="quiet" size="small" onPress={() => router.push(`/plan/risks?entry=${offer.riskId}` as Href)} /> : null}
          </View>
        ) : project ? (
          <View style={{ flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', gap: space[2] }}>
            <Button label={o.answers.useful} variant="secondary" block={phone} disabled={busy} onPress={() => answer.mutate({ projectId: project.id, lessonId: offer.lessonId, answer: 'useful' })} />
            <Button label={o.answers.made_risk} variant="secondary" block={phone} loading={risk.isPending} disabled={busy} onPress={() => risk.mutate({ projectId: project.id, lessonId: offer.lessonId })} />
            <Button label={o.answers.not_relevant} variant="quiet" block={phone} disabled={busy} onPress={() => answer.mutate({ projectId: project.id, lessonId: offer.lessonId, answer: 'not_relevant' })} />
          </View>
        ) : null}
        <Button label={o.openLesson} variant="quiet" size="small" onPress={() => router.push(`${KNOWLEDGE_HOME}/lessons/${offer.lessonId}` as Href)} />
      </View>
    </Card>
  );
}

/** Today's card for the managers, while any offer is unanswered: the highest one, and how many more there are. */
export function TodayOfferCard() {
  const t = useTheme();
  const router = useRouter();
  const offers = useOffers();
  const o = t.m.knowledge.offers;
  const open = (offers.data?.offers ?? []).filter((x) => x.answer === null);
  const first = open[0];
  if (!offers.data?.canManage || !first) return null;
  return (
    <View style={{ gap: space[2] }}>
      <OfferCard offer={first} heading={interpolate(o.card, { project: own(t.locale, first.projectName) })} />
      {open.length > 1 ? (
        <Button
          label={pluralise(t.locale, t.m.knowledge.phrases.more, open.length - 1)}
          variant="quiet"
          size="small"
          onPress={() => router.push('/plan/decisions?view=from-others' as Href)}
        />
      ) : null}
    </View>
  );
}

/** Plan → Decisions and lessons → From other projects: every offer, answered or not, highest first. */
export function OffersScreen({ offered }: { offered: readonly RegisterView[] }) {
  const t = useTheme();
  const router = useRouter();
  const p = t.m.registerPages;
  const offers = useOffers();
  if (offers.isPending) return <PageSkeleton rows={3} />;
  if (!offers.data) return <ErrorState message={t.m.knowledge.loadError} onRetry={() => void offers.refetch()} detail={offers.error?.message} />;
  const all = offers.data.offers;
  const open = all.filter((x) => x.answer === null).length;
  return (
    <RegisterShell
      title={p.pages.decisions}
      register={t.m.knowledge.offers.view}
      views={offered.map((v) => ({ value: v, label: p.views[v] }))}
      view="from-others"
      onView={(v) => router.push(viewHref('decisions', v, offered) as Href)}
    >
      <Text variant={t.layout === 'phone' ? 'body' : 'headline'} weight="400" testID="offers-sentence">
        {offersSentence(t.locale, all.length, open)}
      </Text>
      <View role="list" style={{ gap: space[3] }}>
        {all.map((offer) => (
          <View key={offer.lessonId} role="listitem">
            <OfferCard offer={offer} heading={detailLine(t.locale, [interpolate(t.m.knowledge.lessons.from, { project: own(t.locale, offer.projectName) }), offer.answer ? null : t.m.knowledge.offers.unanswered])} />
          </View>
        ))}
      </View>
    </RegisterShell>
  );
}
