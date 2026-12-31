/** Adding or changing a release, and marking it delivered: the delivery of its milestone, which the client then accepts like any other. */
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { markDeliveredText, releaseLeftText, type SprintPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { useLook } from '../kit/look';
import { Choices, DayField, Field, Go, Loading, NotLoaded, NotSaved, Panel, PickField, Row, Rows } from '../kit/parts';
import { Words } from '../kit/Words';
import { parseDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useStands } from '../registers/Stands';
import { useCorrection } from '../registers/useCorrection';
import { useSession } from '../state/session';
import type { ReleasePage } from './data';
import { deliveryOf, NO_REVIEW, ruleOf } from './deliver';
import { useSave } from './useWork';
import { releaseLabel } from './words';

export interface ReleaseFields {
  id: string;
  number: number;
  name: string | null;
  milestone: { id: string; name: string } | null;
  plannedOn: string | null;
  /** Its milestone was delivered with it, so it stands. */
  deliveredOn: string | null;
  version: number;
}

export function ReleasePanel({ w, milestones, failed, release, nextNumber, onClose }: { w: SprintPageWords; /** Nothing while they are on their way. */ milestones: readonly { id: string; name: string; due: string | null }[] | undefined; /** They couldn't be loaded. */ failed?: { error: unknown; onRetry: () => void } | undefined; /** The one to change; nothing to add one. */ release: ReleaseFields | null; nextNumber: number; onClose: () => void }) {
  const { locale, m } = useLook();
  const client = useTRPCClient();
  const { project } = useSession();
  const save = useSave();
  const { one, addRelease } = w.backlog;
  // What somebody else changes meanwhile stays, and stands under what the person wrote over it.
  const correction = useCorrection('release', release?.id ?? null, release?.version ?? 0, { name: release?.name ?? '', milestone: release?.milestone?.id ?? 'none', planned: release?.plannedOn ?? '' });
  const { draft, set, stands: now } = correction;
  const { name, milestone, planned } = draft;
  const stands = useStands(correction, {
    name: { label: one.name, said: now.name },
    milestone: { label: one.milestone, said: release?.milestone?.name ?? one.noMilestone },
    planned: { label: one.plannedOn, said: now.planned && w.long(now.planned) },
  });
  const day = planned.trim() ? parseDay(planned) : null;
  const wrong = planned.trim() !== '' && day === null;
  const number = release?.number ?? nextNumber;
  const label = releaseLabel(locale, { number, name: name.trim() || null });
  const keep = () => {
    const fields = { projectId: project!.id, name: name.trim() || null, milestoneId: milestone === 'none' ? null : milestone, plannedOn: day };
    save.run(() => (release ? client.releases.update.mutate({ ...fields, releaseId: release.id, version: correction.version }) : client.releases.create.mutate(fields)), w.fill(release ? one.saved : one.added, { release: label }), () => (correction.done(), onClose()), correction.refused);
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={release ? one.change : addRelease}
      about={release ? releaseLabel(locale, release) : undefined}
      fills
      foot={
        <>
          {save.why ? <NotSaved why={stands.why ?? save.why} /> : null}
          <Go wide waiting={save.busy} notYet={wrong ? m.dates.rule.errors.anchorDate : null} onPress={keep}>
            {release ? one.save : w.add.add}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }}>
        <Brought of={correction} changed={correction.clashes.length > 0} />
        <View>
          <Field label={one.name} help={stands.help('name') ?? w.fill(one.nameHelp, { number: w.n(number) })} value={name} onChange={(v) => set({ name: v.slice(0, 80) })} focused />
          {stands.under('name', true)}
        </View>
        {release?.deliveredOn ? (
          <Rows label={one.facts.milestone}>
            <Row plain name={<>{one.facts.milestone}</>} end={release.milestone ? w.own(release.milestone.name) : one.noMilestone} />
          </Rows>
        ) : failed ? (
          <NotLoaded {...failed} />
        ) : !milestones ? (
          <Loading blocks={[{ kind: 'rows', count: 1 }]} />
        ) : milestones.length ? (
          <View>
            <PickField
              label={one.milestone}
              groups={[milestones.map((m) => ({ id: m.id, words: m.due ? `${w.own(m.name)}${w.comma}${w.day(m.due)}` : m.name, record: !m.due })), [{ id: 'none', words: one.noMilestone }]]}
              chosen={milestone}
              onChoose={(id) => set({ milestone: id })}
            />
            {stands.under('milestone')}
          </View>
        ) : null}
        <View>
          <DayField label={one.plannedOn} value={planned} onChange={(v) => set({ planned: v })} />
          {stands.under('planned')}
        </View>
      </View>
    </Panel>
  );
}

export function DeliverPanel({ page, w, onClose }: { page: ReleasePage; w: SprintPageWords; onClose: () => void }) {
  const { locale } = useLook();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const { project } = useSession();
  const save = useSave();
  const { release, today } = page;
  const { one } = w.backlog;
  const sheet = useQuery(trpc.releases.deliverSheet.queryOptions({ projectId: project!.id, releaseId: release.id }));
  const form = useForm('release', `${release.id} delivered`, { on: today, chosen: null as string | null });
  const { on, chosen } = form.written;
  const day = parseDay(on);
  const wrong = on.trim() !== '' && (day === null || day > today) ? one.onError : null;
  // While the sheet is on its way the release's own page says who is owed it, and nothing says that nobody is.
  const party = sheet.data ? sheet.data.owedToParty : (release.milestone?.owedToParty ?? null);
  const delivery = deliveryOf({ sheet: sheet.data, failed: sheet.isError, day, today, chosen });
  const { rules, waits } = delivery;
  const left = releaseLeftText(locale, page.left);
  const title = markDeliveredText(locale, release.number);
  const deliver = () =>
    save.run(
      () => client.releases.deliver.mutate({ projectId: project!.id, releaseId: release.id, version: release.version, deliveredOn: day!, reviewRuleId: ruleOf(delivery, chosen) }),
      w.fill(one.marked, { release: releaseLabel(locale, release) }),
      () => (form.letGo(), onClose()),
    );
  return (
    <Panel
      open
      onClose={onClose}
      title={title}
      fills
      foot={
        <>
          {save.why ? <NotSaved why={save.why} /> : null}
          <Go wide waiting={save.busy} notYet={waits && { rules: one.rulesComing, rulesFailed: one.rulesFailed, day: one.on, review: one.chooseReview }[waits]} onPress={deliver}>
            {title}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }}>
        <Brought of={form} />
        {party && release.milestone ? <Words>{w.fill(one.to, { milestone: w.own(release.milestone.name), party: w.own(party) })}</Words> : sheet.data && !party ? <Words>{one.toNobody}</Words> : null}
        {left ? (
          <Words weight="600" piece={false}>
            {left}
          </Words>
        ) : null}
        <DayField label={one.on} value={on} onChange={(v) => form.set({ on: v })} error={wrong} />
        {sheet.data ? (
          rules.length ? (
            <View style={{ gap: 10 }}>
              <Words as="note" weight="600" hidden>
                {one.review}
              </Words>
              <Choices label={one.review} choices={[...rules.map((r) => ({ id: r.id, words: r.label })), { id: NO_REVIEW, words: one.noReview }]} chosen={chosen} onChoose={(id) => form.set({ chosen: id })} />
            </View>
          ) : null
        ) : sheet.isError ? (
          <NotLoaded error={sheet.error} onRetry={() => void sheet.refetch()} />
        ) : (
          <Loading blocks={[{ kind: 'rows', count: 2 }]} />
        )}
      </View>
    </Panel>
  );
}
