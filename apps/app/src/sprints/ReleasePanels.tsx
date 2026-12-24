/** Adding or changing a release, and marking it delivered: the delivery of its milestone, which the client then accepts like any other. */
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { markDeliveredText, releaseLeftText, type SprintPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Choices, DayField, Field, Go, Loading, NotLoaded, NotSaved, Panel, PickField, Row, Rows } from '../kit/parts';
import { Words } from '../kit/Words';
import { parseDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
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

export function ReleasePanel({ w, milestones, release, nextNumber, onClose }: { w: SprintPageWords; milestones: readonly { id: string; name: string; due: string | null }[]; /** The one to change; nothing to add one. */ release: ReleaseFields | null; nextNumber: number; onClose: () => void }) {
  const { locale } = useLook();
  const client = useTRPCClient();
  const { project } = useSession();
  const save = useSave();
  const { one, addRelease } = w.backlog;
  const [name, setName] = useState(release?.name ?? '');
  const [milestone, setMilestone] = useState(release?.milestone?.id ?? 'none');
  const [planned, setPlanned] = useState(release?.plannedOn ?? '');
  const day = planned.trim() ? parseDay(planned) : null;
  const wrong = planned.trim() !== '' && day === null;
  const number = release?.number ?? nextNumber;
  const label = releaseLabel(locale, { number, name: name.trim() || null });
  const keep = () => {
    const fields = { projectId: project!.id, name: name.trim() || null, milestoneId: milestone === 'none' ? null : milestone, plannedOn: day };
    save.run(() => (release ? client.releases.update.mutate({ ...fields, releaseId: release.id, version: release.version }) : client.releases.create.mutate(fields)), w.fill(release ? one.saved : one.added, { release: label }), onClose);
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={release ? one.change : addRelease}
      fills
      foot={
        <>
          {save.why ? <NotSaved why={save.why} /> : null}
          <Go wide waiting={save.busy} notYet={wrong ? one.plannedOn : null} onPress={keep}>
            {release ? one.save : w.add.add}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }}>
        <Field label={one.name} help={w.fill(one.nameHelp, { number: w.n(number) })} value={name} onChange={(v) => setName(v.slice(0, 80))} focused />
        {release?.deliveredOn ? (
          <Rows label={one.facts.milestone}>
            <Row plain name={<>{one.facts.milestone}</>} end={release.milestone ? w.own(release.milestone.name) : one.noMilestone} />
          </Rows>
        ) : milestones.length ? (
          <PickField
            label={one.milestone}
            groups={[milestones.map((m) => ({ id: m.id, words: m.due ? `${w.own(m.name)}${w.comma}${w.day(m.due)}` : m.name, record: !m.due })), [{ id: 'none', words: one.noMilestone }]]}
            chosen={milestone}
            onChoose={setMilestone}
          />
        ) : null}
        <DayField label={one.plannedOn} value={planned} onChange={setPlanned} />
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
  const [on, setOn] = useState(today);
  const [chosen, setChosen] = useState<string | null>(null);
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
      onClose,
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
        {party && release.milestone ? <Words>{w.fill(one.to, { milestone: w.own(release.milestone.name), party: w.own(party) })}</Words> : sheet.data && !party ? <Words>{one.toNobody}</Words> : null}
        {left ? (
          <Words weight="600" piece={false}>
            {left}
          </Words>
        ) : null}
        <DayField label={one.on} value={on} onChange={setOn} error={wrong} />
        {sheet.data ? (
          rules.length ? (
            <View style={{ gap: 10 }}>
              <Words as="note" weight="600" hidden>
                {one.review}
              </Words>
              <Choices label={one.review} choices={[...rules.map((r) => ({ id: r.id, words: r.label })), { id: NO_REVIEW, words: one.noReview }]} chosen={chosen} onChoose={setChosen} />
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
