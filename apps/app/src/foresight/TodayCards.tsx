/**
 * Phase 4b on Today (docs/foresight.md sections 3.1, 8.3, 8.4 and 9.1): for the managers, at most three
 * Not heard yet lines, the soonest needed; for the project manager, a card for each review prepared and
 * not yet read, with its lock, and "Your private reviews" at the foot of Today; for an owner asked for
 * word, the note beside their own commitment with its one-tap check-in. Calm: nothing here is coloured,
 * and nothing here shows when there is nothing to say.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { interpolate, isolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useCommitments } from '../commitments/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Icon, Status, Text } from '../ui';
import { ArrowUpRightIcon, LockSimpleIcon } from '../ui/icons';
import { useMyWordRequests, useNotHeard, usePrivateReviews } from './data';
import { lineWords } from './lines';
import { milestoneName } from './reviewNames';

/** The managers' three soonest lines, and the way to the rest. */
export function NotHeardTodayCard() {
  const t = useTheme();
  const w = t.m.notHeard;
  const router = useRouter();
  const { managing, query } = useNotHeard();
  if (!managing || !query.data) return null;
  const top = query.data.lines.filter((l) => l.parentKey === null);
  if (top.length === 0) return null;
  const shown = top.slice(0, 3);
  const more = query.data.lines.length - shown.length;
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }}>
        <Text variant="headline" level={2}>
          {w.todayTitle}
        </Text>
        <View role="list" style={{ gap: space[3] }}>
          {shown.map((l) => {
            const words = lineWords(t.m, t.locale, l, false, query.data.today);
            return (
              <View key={l.key} role="listitem" style={{ gap: 2 }}>
                {words.title ? (
                  <Text variant="body" weight="600" autoDirection>
                    {words.title}
                  </Text>
                ) : null}
                <Text variant="body" tone={words.title ? 'muted' : undefined} weight={words.title ? undefined : '600'} autoDirection>
                  {words.sentence}
                </Text>
                {words.overdue ? <Status tone="red" label={w.overdue} /> : null}
              </View>
            );
          })}
        </View>
        {more > 0 ? (
          <Text variant="footnote" tone="muted">
            {pluralise(t.locale, w.todayMore, more)}
          </Text>
        ) : null}
        <View style={{ alignItems: 'flex-start' }}>
          <Button size="small" label={w.todayOpen} icon={ArrowUpRightIcon} iconEnd iconDirectional onPress={() => router.push('/run/not-heard' as Href)} />
        </View>
      </View>
    </Card>
  );
}

/** The project manager's reviews prepared and not yet read, each with its lock: only they see these cards. */
export function PrivateReviewCards() {
  const t = useTheme();
  const w = t.m.privateReview;
  const router = useRouter();
  const reviews = usePrivateReviews(true);
  const unread = (reviews.data ?? []).filter((r) => !r.read);
  if (unread.length === 0) return null;
  return (
    <View style={{ gap: space[3] }}>
      {unread.map((r) => (
        <Card key={r.id} padding={space[5]}>
          <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
            <Icon icon={LockSimpleIcon} size={20} color={t.c.ink} />
            <View style={{ flex: 1, gap: space[3] }}>
              <Text variant="body" weight="500" autoDirection>
                {interpolate(w.card, { milestone: milestoneName(t.locale, { name: r.milestone, on: r.milestoneOn }) })}
              </Text>
              <View style={{ alignItems: 'flex-start' }}>
                <Button
                  size="small"
                  label={w.open}
                  aria-label={interpolate(t.m.common.rowAction, { action: w.open, label: milestoneName(t.locale, { name: r.milestone, on: r.milestoneOn }) })}
                  onPress={() => router.push(`/today/review/${r.id}` as Href)}
                />
              </View>
            </View>
          </View>
        </Card>
      ))}
    </View>
  );
}

/** "Your private reviews", at the foot of Today, for whoever holds any. */
export function PrivateReviewsLink() {
  const t = useTheme();
  const router = useRouter();
  const reviews = usePrivateReviews(false);
  if (!reviews.data || reviews.data.length === 0) return null;
  return (
    <View style={{ alignItems: 'center' }}>
      <Button variant="quiet" size="small" icon={LockSimpleIcon} label={t.m.privateReview.listTitle} onPress={() => router.push('/today/review' as Href)} />
    </View>
  );
}

/** An ask for word on the person's own commitment, read beside it, with its one-tap check-in. */
export function WordRequestCards() {
  const t = useTheme();
  const sheet = useTaskSheet();
  const { projectRole } = useSession();
  const requests = useMyWordRequests();
  const commitments = useCommitments();
  if (!requests.data || requests.data.length === 0 || projectRole === 'manager') return null;
  const nameOf = (taskId: string) => commitments.data?.commitments.find((c) => c.taskId === taskId)?.name ?? '';
  return (
    <View style={{ gap: space[3] }}>
      {requests.data.map((r) => (
        <Card key={r.id} padding={space[5]}>
          <View style={{ gap: space[3] }}>
            <Text variant="body" weight="500" autoDirection>
              {interpolate(t.m.notHeard.askNote, { manager: t.locale === 'ar' ? isolate(r.askedBy) : r.askedBy, task: nameOf(r.taskId) })}
            </Text>
            <View style={{ alignItems: 'flex-start' }}>
              <Button
                size="small"
                label={t.m.notHeard.checkInNow}
                aria-label={interpolate(t.m.common.rowAction, { action: t.m.notHeard.checkInNow, label: nameOf(r.taskId) })}
                onPress={() => sheet.open(r.taskId)}
              />
            </View>
          </View>
        </Card>
      ))}
    </View>
  );
}

