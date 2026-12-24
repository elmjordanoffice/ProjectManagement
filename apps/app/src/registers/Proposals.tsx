/**
 * Changes proposed to confirmed rows, the managers' alone (docs/spaces-and-registers.md section 8): a
 * change is never written into a row; it waits here with its reason and sources, the row as it is now
 * beside the change, and is applied only while the row is still at the version it read, or set aside.
 * One that went out of date says so, and applying it changes nothing.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { detailLine, pluralise, sourceLabel } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { usePeople } from '../screens/hooks';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Group, GroupRow, Sheet, Skeleton, Text, useToast } from '../ui';
import { useDraftingState, useEntry, useRefreshRegisters, type Proposal } from './data';
import { proposalOrigin, ReasonSheet } from './Page';
import { entryChangeLines, writtenTitle, type ChangeLine } from './words';

/** A proposed value in words: dates and words as they are, a list joined, a set of fields one per line. */
function valueText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(valueText).join(', ');
  return Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${k}: ${valueText(v)}`)
    .join('\n');
}

/** The people and parties of the project by id, so a proposed owner or party reads by name. */
function useNames(): Map<string, string> {
  const people = usePeople();
  const names = new Map<string, string>();
  for (const party of people.data?.parties ?? []) {
    names.set(party.id, party.name);
    for (const person of party.people) names.set(person.id, person.name);
  }
  return names;
}

/** Each part of the change beside what it replaces, labelled, as the entry reads now. */
function ChangeLines({ lines }: { lines: ChangeLine[] }) {
  const t = useTheme();
  const p = t.m.registerPages.proposals;
  const phone = t.layout === 'phone';
  return (
    <View style={{ gap: space[4] }}>
      {lines.map((l) => (
        <View key={l.key} style={{ gap: space[1] }}>
          <Text variant="headline" level={3}>
            {l.label}
          </Text>
          <View style={{ flexDirection: phone ? 'column' : 'row', gap: phone ? space[2] : space[4] }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="footnote" weight="600" tone="muted">
                {p.now}
              </Text>
              <Text variant="body" autoDirection>
                {l.now}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="footnote" weight="600" tone="muted">
                {p.proposed}
              </Text>
              <Text variant="body" autoDirection>
                {l.proposed}
              </Text>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/** A change to a register entry, read against the entry as it is now. */
function EntryChange({ proposal }: { proposal: Proposal }) {
  const t = useTheme();
  const entry = useEntry(proposal.subjectId);
  const names = useNames();
  if (!entry.data) {
    return (
      <View aria-busy style={{ gap: space[2] }}>
        <Skeleton width="40%" />
        <Skeleton height={48} />
      </View>
    );
  }
  return <ChangeLines lines={entryChangeLines({ m: t.m, locale: t.locale }, entry.data.entry, proposal.changes ?? {}, names)} />;
}

function ProposalSheet({ proposal, onClose }: { proposal: Proposal; onClose: () => void }) {
  const t = useTheme();
  const p = t.m.registerPages.proposals;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const phone = t.layout === 'phone';
  const [asking, setAsking] = useState(false);
  const apply = useMutation(
    trpc.registers.applyProposal.mutationOptions({
      onSuccess: async ({ outcome }) => {
        setAsking(false);
        await refresh();
        if (outcome === 'applied') toast.success(p.applied);
        else toast.error(p.stale);
        onClose();
      },
      onError: () => toast.error(t.m.registerPages.form.changedElsewhere),
    }),
  );
  const aside = useMutation(
    trpc.registers.setAsideProposal.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(t.m.registerPages.drafts.setAsideDone);
        onClose();
      },
    }),
  );
  const setsAside = proposal.action === 'set_aside';
  return (
    <Sheet
      open
      onClose={onClose}
      title={writtenTitle({ m: t.m, locale: t.locale }, proposal.subject)}
      description={proposal.reason ?? undefined}
      width={560}
      placement="end"
      detent="full"
      footer={
        <>
          <Button label={p.setAside} variant="quiet" loading={aside.isPending} block={phone} onPress={() => aside.mutate({ proposalId: proposal.id })} />
          <Button
            label={setsAside ? p.toSetAside : p.apply}
            variant="inverse"
            loading={apply.isPending}
            block={phone}
            onPress={() => (setsAside ? setAsking(true) : apply.mutate({ proposalId: proposal.id, reason: null }))}
          />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <Text variant="footnote" tone="muted">
          {proposalOrigin(t.m, proposal.origin)}
        </Text>
        {proposal.outOfDate ? (
          <Text variant="body" weight="600">
            {p.outOfDate}
          </Text>
        ) : null}
        {setsAside ? (
          <Text variant="body">{p.toSetAside}</Text>
        ) : proposal.subjectTable === 'register_entry' ? (
          <EntryChange proposal={proposal} />
        ) : (
          <View style={{ flexDirection: phone ? 'column' : 'row', gap: space[4] }}>
            <View style={{ flex: 1, gap: space[1] }}>
              <Text variant="footnote" weight="600" tone="muted">
                {p.now}
              </Text>
              <Text variant="body" autoDirection>
                {proposal.subject}
              </Text>
            </View>
            <View style={{ flex: 1, gap: space[1] }}>
              <Text variant="footnote" weight="600" tone="muted">
                {p.proposed}
              </Text>
              <Text variant="body" autoDirection>
                {valueText(proposal.changes)}
              </Text>
            </View>
          </View>
        )}
        {proposal.refs.map((r) => (
          <Text key={`${r.kind}${r.id}`} variant="footnote" tone="muted" autoDirection>
            {sourceLabel(t.locale, r)}
          </Text>
        ))}
      </View>
      <ReasonSheet
        open={asking}
        title={t.m.registerPages.sheet.setAsideTitle}
        body={t.m.registerPages.sheet.setAsideBody}
        confirmLabel={t.m.registerPages.sheet.setAside}
        busy={apply.isPending}
        onConfirm={(reason) => apply.mutate({ proposalId: proposal.id, reason })}
        onCancel={() => setAsking(false)}
      />
    </Sheet>
  );
}

/** The changes proposed to the rows a register page lists, for the managers. */
export function ProposalsGroup({ proposals }: { proposals: Proposal[] }) {
  const t = useTheme();
  const p = t.m.registerPages.proposals;
  const [open, setOpen] = useState<Proposal | null>(null);
  // Deputy's proposals in the end-to-end tests are hand-written answers, and say so wherever they appear (section 15).
  const state = useDraftingState();
  const handWritten = state.data?.visible === true && state.data.deputy.handWritten;
  if (proposals.length === 0) return null;
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="footnote" tone="muted" level={2} style={{ paddingHorizontal: space[4] }}>
        {`${p.title} · ${pluralise(t.locale, p.count, proposals.length)}`}
      </Text>
      <Group label={p.title}>
        {proposals.map((x) => (
          <GroupRow key={x.id} title={x.subject} subtitle={detailLine(t.locale, [proposalOrigin(t.m, x.origin), x.origin === 'deputy' && handWritten ? t.m.drafting.handWritten : null, x.outOfDate ? p.outOfDate : x.reason])} onPress={() => setOpen(x)} />
        ))}
      </Group>
      {open ? <ProposalSheet proposal={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}
