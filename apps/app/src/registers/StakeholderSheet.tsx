/**
 * A stakeholder's row (docs/spaces-and-registers.md section 6.3): who they are, their party and role,
 * influence and interest and the quarter those put them in, who on our side owns the relationship and
 * the messages that reach them. For the managers alone, the newest assessment, a new one (each kept),
 * the ratings of our own side's people, and confirming, correcting or setting a row aside. The
 * assessment is never drafted: attitude and engagement are the managers' own judgement.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { ATTITUDES, type Attitude, type Level } from '@almodeer/domain';
import { formatDate, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode, useTRPC } from '../lib/trpc';
import { usePeople } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Divider, RadioGroup, Segmented, Sheet, Tag, Text, TextField, useToast } from '../ui';
import { stakeholderName } from './compute';
import { useRefreshRegisters, type Item, type StakeholderRow } from './data';
import { ReasonSheet } from './Page';
import { personWord, writtenTitle } from './words';

const NONE = 'none';
type LevelChoice = Level | typeof NONE;

function Line({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View style={{ gap: 2 }}>
      <Text variant="footnote" weight="600" tone="muted">
        {label}
      </Text>
      <Text variant="body" autoDirection>
        {value}
      </Text>
    </View>
  );
}

function useLevels() {
  const t = useTheme();
  return [
    { value: NONE as LevelChoice, label: t.m.registerPages.form.none },
    { value: 'low' as LevelChoice, label: t.m.plans.levels.low },
    { value: 'medium' as LevelChoice, label: t.m.plans.levels.medium },
    { value: 'high' as LevelChoice, label: t.m.plans.levels.high },
  ];
}

/** Adds a person or a named group of a party, confirmed when saved; or corrects a row's role, ratings and relationship owner. */
export function StakeholderForm({ row, onClose }: { row?: StakeholderRow; onClose: () => void }) {
  const t = useTheme();
  const p = t.m.registerPages;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const people = usePeople();
  const { project } = useSession();
  const levels = useLevels();
  const phone = t.layout === 'phone';
  const [who, setWho] = useState<'person' | 'group'>('person');
  const [personId, setPersonId] = useState<string>(NONE);
  const [partyId, setPartyId] = useState<string>(NONE);
  const [group, setGroup] = useState('');
  const [role, setRole] = useState(row?.role ?? '');
  const [influence, setInfluence] = useState<LevelChoice>(row?.influence ?? NONE);
  const [interest, setInterest] = useState<LevelChoice>(row?.interest ?? NONE);
  const [owner, setOwner] = useState<string>(row?.relationshipOwner?.id ?? NONE);
  const parties = people.data?.parties ?? [];
  const ours = parties.filter((x) => x.kind === 'internal' || x.kind === 'sponsor').flatMap((x) => x.people);
  const done = async () => {
    await refresh();
    toast.success(row ? p.form.saved : p.form.added);
    onClose();
  };
  const failed = (e: unknown) => toast.error(errorCode(e) === 'CONFLICT' ? p.form.changedElsewhere : p.form.invalid);
  const add = useMutation(trpc.stakeholders.add.mutationOptions({ onSuccess: done, onError: failed }));
  const update = useMutation(trpc.stakeholders.update.mutationOptions({ onSuccess: done, onError: failed }));
  const ratings = { role: role.trim() ? role.trim() : null, influence: influence === NONE ? null : influence, interest: interest === NONE ? null : interest, relationshipOwnerId: owner === NONE ? null : owner };
  const save = () => {
    if (!project) return;
    if (row) return update.mutate({ id: row.id, version: row.version, ratings });
    if (who === 'person' && personId !== NONE) return add.mutate({ projectId: project.id, who: { kind: 'person', personId }, ratings });
    if (who === 'group' && partyId !== NONE && group.trim()) return add.mutate({ projectId: project.id, who: { kind: 'group', partyId, name: group.trim() }, ratings });
    toast.error(p.form.invalid);
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={row ? stakeholderName(row) : p.add.stakeholder}
      width={520}
      placement="end"
      detent="full"
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={p.form.save} variant="primary" loading={add.isPending || update.isPending} onPress={save} block={phone} />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        {row ? null : (
          <>
            <Segmented
              label={p.columns.person}
              value={who}
              segments={[
                { value: 'person', label: p.columns.person },
                { value: 'group', label: p.stakeholders.group },
              ]}
              onChange={setWho}
            />
            {who === 'person' ? (
              <RadioGroup label={p.columns.person} value={personId} options={parties.flatMap((x) => x.people.map((pe) => ({ value: pe.id, label: pe.name, hint: x.name })))} onChange={setPersonId} />
            ) : (
              <>
                <RadioGroup label={p.columns.organisation} value={partyId} options={parties.map((x) => ({ value: x.id, label: x.name }))} onChange={setPartyId} />
                <TextField label={p.stakeholders.group} value={group} onChangeText={setGroup} maxLength={200} />
              </>
            )}
          </>
        )}
        <TextField label={p.columns.role} value={role} onChangeText={setRole} maxLength={200} />
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {p.stakeholders.influence}
          </Text>
          <Segmented label={p.stakeholders.influence} value={influence} segments={levels} onChange={setInfluence} />
        </View>
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {p.stakeholders.interest}
          </Text>
          <Segmented label={p.stakeholders.interest} value={interest} segments={levels} onChange={setInterest} />
        </View>
        <RadioGroup label={p.columns.relationshipOwner} value={owner} options={[{ value: NONE, label: p.form.noOwnerChoice }, ...ours.map((x) => ({ value: x.id, label: x.name }))]} onChange={setOwner} />
      </View>
    </Sheet>
  );
}

/** A new assessment of a confirmed row; the earlier ones are kept. The managers' alone, never drafted. */
function AssessForm({ row, onClose }: { row: StakeholderRow; onClose: () => void }) {
  const t = useTheme();
  const p = t.m.registerPages;
  const s = p.stakeholders;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const levels = useLevels();
  const phone = t.layout === 'phone';
  const a = row.assessment;
  const [attitude, setAttitude] = useState<Attitude>(a?.attitude ?? 'unknown');
  const [now, setNow] = useState<LevelChoice>(a?.engagementNow ?? NONE);
  const [wanted, setWanted] = useState<LevelChoice>(a?.engagementWanted ?? NONE);
  const [needs, setNeeds] = useState(a?.needs ?? '');
  const [approach, setApproach] = useState(a?.approach ?? '');
  const assess = useMutation(
    trpc.stakeholders.assess.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(s.assessed);
        onClose();
      },
      onError: () => toast.error(p.form.invalid),
    }),
  );
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(s.assessTitle, { name: stakeholderName(row) })}
      description={s.managersOnly}
      width={520}
      placement="end"
      detent="full"
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={p.form.save}
            variant="primary"
            loading={assess.isPending}
            block={phone}
            onPress={() =>
              assess.mutate({
                stakeholderId: row.id,
                attitude,
                engagementNow: now === NONE ? null : now,
                engagementWanted: wanted === NONE ? null : wanted,
                needs: needs.trim() ? needs.trim() : null,
                approach: approach.trim() ? approach.trim() : null,
              })
            }
          />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <RadioGroup label={p.columns.attitude} value={attitude} options={ATTITUDES.map((x) => ({ value: x, label: s.attitudes[x] }))} onChange={setAttitude} />
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {p.columns.engagementNow}
          </Text>
          <Segmented label={p.columns.engagementNow} value={now} segments={levels} onChange={setNow} />
        </View>
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {p.columns.engagementWanted}
          </Text>
          <Segmented label={p.columns.engagementWanted} value={wanted} segments={levels} onChange={setWanted} />
        </View>
        <TextField label={p.columns.needs} value={needs} onChangeText={setNeeds} maxLength={1000} multiline />
        <TextField label={p.columns.approach} value={approach} onChangeText={setApproach} maxLength={1000} multiline />
      </View>
    </Sheet>
  );
}

export function StakeholderSheet({ id, rows, manages, messages, onClose }: { id: string | null; rows: StakeholderRow[]; manages: boolean; messages: Item[]; onClose: () => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const s = p.stakeholders;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const phone = t.layout === 'phone';
  const [correcting, setCorrecting] = useState(false);
  const [assessing, setAssessing] = useState(false);
  const [settingAside, setSettingAside] = useState(false);
  const row = rows.find((x) => x.id === id) ?? null;
  const confirm = useMutation(
    trpc.registers.confirm.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(p.drafts.confirmed);
      },
      onError: () => toast.error(p.form.changedElsewhere),
    }),
  );
  const aside = useMutation(
    trpc.registers.setAside.mutationOptions({
      onSuccess: async () => {
        setSettingAside(false);
        await refresh();
        toast.success(p.drafts.setAsideDone);
        onClose();
      },
      onError: () => toast.error(p.form.changedElsewhere),
    }),
  );
  const level = (l: Level | null | undefined) => (l ? t.m.plans.levels[l] : null);
  const reaching = row ? messages.filter((i) => i.audiencePartyId === row.partyId || (row.person && i.named.some((n) => n.id === row.person!.id))).map((i) => i.what) : [];
  const a = row?.assessment;
  return (
    <Sheet open={!!id} onClose={onClose} title={row ? writtenTitle(w, stakeholderName(row)) : p.sheet.notFound} placement="end" detent="full" width={560}>
      {!row ? (
        <Text variant="body">{p.sheet.notFound}</Text>
      ) : (
        <View style={{ gap: space[5] }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {row.state === 'draft' ? <Tag label={p.sheet.draft} /> : null}
            <Tag label={row.partyName} />
            {row.quarter ? <Tag label={s.quarters[row.quarter]} /> : row.ourSide && manages ? <Tag label={s.notOnMap} /> : null}
          </View>
          {row.state === 'draft' && manages ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              <Button label={p.drafts.confirm} variant="inverse" block={phone} loading={confirm.isPending} onPress={() => confirm.mutate({ table: 'stakeholder', id: row.id, version: row.version })} />
              <Button label={p.drafts.setAside} variant="quiet" block={phone} loading={aside.isPending} onPress={() => aside.mutate({ table: 'stakeholder', id: row.id, version: row.version, reason: null })} />
            </View>
          ) : null}
          <View style={{ gap: space[3] }}>
            <Line label={p.columns.role} value={row.role} />
            <Line label={s.influence} value={level(row.influence)} />
            <Line label={s.interest} value={level(row.interest)} />
            <Line label={p.columns.relationshipOwner} value={row.relationshipOwner ? personWord(w, row.relationshipOwner) : null} />
            <Line label={p.columns.messages} value={reaching.join(t.locale === 'ar' ? '، ' : ', ') || null} />
          </View>
          {manages && row.state === 'confirmed' ? (
            <View style={{ gap: space[3] }}>
              <Text variant="headline" level={3}>
                {s.assessment}
              </Text>
              {a ? (
                <>
                  <Line label={p.columns.attitude} value={s.attitudes[a.attitude]} />
                  <Line label={p.columns.engagementNow} value={level(a.engagementNow)} />
                  <Line label={p.columns.engagementWanted} value={level(a.engagementWanted)} />
                  <Line label={p.columns.needs} value={a.needs} />
                  <Line label={p.columns.approach} value={a.approach} />
                  <Text variant="footnote" tone="muted">
                    {interpolate(s.assessedBy, { name: a.assessedBy, date: formatDate(t.locale, a.assessedAt.slice(0, 10)) })}
                  </Text>
                </>
              ) : (
                <Text variant="footnote" tone="muted">
                  {s.noAssessment}
                </Text>
              )}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                <Button label={s.assess} block={phone} onPress={() => setAssessing(true)} />
                <Button label={p.sheet.correct} block={phone} onPress={() => setCorrecting(true)} />
              </View>
              <Divider />
              <View style={{ alignItems: 'flex-start' }}>
                <Button label={p.sheet.setAside} variant="quiet" onPress={() => setSettingAside(true)} />
              </View>
            </View>
          ) : null}
        </View>
      )}
      {row && correcting ? <StakeholderForm row={row} onClose={() => setCorrecting(false)} /> : null}
      {row && assessing ? <AssessForm row={row} onClose={() => setAssessing(false)} /> : null}
      <ReasonSheet
        open={settingAside && !!row}
        title={p.sheet.setAsideTitle}
        body={p.sheet.setAsideBody}
        confirmLabel={p.sheet.setAside}
        busy={aside.isPending}
        onConfirm={(reason) => row && aside.mutate({ table: 'stakeholder', id: row.id, version: row.version, reason })}
        onCancel={() => setSettingAside(false)}
      />
    </Sheet>
  );
}
