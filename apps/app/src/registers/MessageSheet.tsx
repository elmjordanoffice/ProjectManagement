/**
 * A message of the communication plan (docs/spaces-and-registers.md section 6.8): what it is, its
 * audience, purpose, frequency as written, channel, owner, kind and language, the obligation it
 * answers and, for the managers, its next date from that obligation's contract rule. The managers add
 * a message, confirmed when saved, correct one, and confirm or set aside a draft.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { COMMUNICATION_KINDS, messageRhythm, type CommunicationKind, type Sharing } from '@almodeer/domain';
import { formatDate, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode, useTRPC } from '../lib/trpc';
import { usePeople } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Divider, RadioGroup, Segmented, Sheet, Tag, Text, TextField, useToast } from '../ui';
import { audienceOf } from './compute';
import { useMessageDates, useRefreshRegisters, type Item, type MessageDates } from './data';
import { ReasonSheet } from './Page';
import { personWord, writtenTitle } from './words';
import { ScheduleRowSheet } from '../reports/ScheduleRowSheet';

const NONE = 'none';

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

/** Adds a message, confirmed when saved, or corrects one: an audience is a party or a group named in words, never both. */
export function MessageForm({ item, partyId: to, onClose }: { item?: Item; partyId?: string; onClose: () => void }) {
  const t = useTheme();
  const p = t.m.registerPages;
  const c = p.columns;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const people = usePeople();
  const dates = useMessageDates();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const [what, setWhat] = useState(item?.what ?? '');
  const [audience, setAudience] = useState<'party' | 'group'>(item?.audienceGroup ? 'group' : 'party');
  const [partyId, setPartyId] = useState<string>(item?.audiencePartyId ?? to ?? NONE);
  const [group, setGroup] = useState(item?.audienceGroup ?? '');
  const [purpose, setPurpose] = useState(item?.purpose ?? '');
  const [frequency, setFrequency] = useState(item?.frequency ?? '');
  const [channel, setChannel] = useState(item?.channel ?? '');
  const [owner, setOwner] = useState<string>(item?.owner?.id ?? NONE);
  const [kind, setKind] = useState<CommunicationKind | typeof NONE>(item?.kind ?? NONE);
  const [language, setLanguage] = useState<'en' | 'ar' | typeof NONE>(item?.language ?? NONE);
  const [obligation, setObligation] = useState<string>((item && dates.data?.dates[item.id]?.obligationFactId) ?? NONE);
  const [sharing, setSharing] = useState<Sharing>(item?.sharing ?? 'internal');
  const parties = people.data?.parties ?? [];
  const ours = parties.filter((x) => x.kind === 'internal' || x.kind === 'sponsor').flatMap((x) => x.people);
  const done = async () => {
    await refresh();
    toast.success(item ? p.form.saved : p.form.added);
    onClose();
  };
  const failed = (e: unknown) => toast.error(errorCode(e) === 'CONFLICT' ? p.form.changedElsewhere : p.form.invalid);
  const add = useMutation(trpc.communication.add.mutationOptions({ onSuccess: done, onError: failed }));
  const update = useMutation(trpc.communication.update.mutationOptions({ onSuccess: done, onError: failed }));
  const words = (v: string) => (v.trim() ? v.trim() : null);
  const save = () => {
    if (!project || !what.trim()) return toast.error(p.form.invalid);
    const input = {
      what: what.trim(),
      audiencePartyId: audience === 'party' && partyId !== NONE ? partyId : null,
      audienceGroup: audience === 'group' ? words(group) : null,
      purpose: words(purpose),
      frequency: words(frequency),
      channel: words(channel),
      ownerPersonId: owner === NONE ? null : owner,
      namedPersonIds: item ? item.named.map((n) => n.id) : [],
      kind: kind === NONE ? null : kind,
      language: language === NONE ? null : language,
      obligationFactId: obligation === NONE ? null : obligation,
      sharing,
    };
    if (item) update.mutate({ id: item.id, version: item.version, item: input });
    else add.mutate({ projectId: project.id, item: input });
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={item ? p.sheet.correct : p.add.message}
      width={560}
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
        <TextField label={c.what} value={what} onChangeText={setWhat} maxLength={300} multiline />
        <Segmented
          label={c.audience}
          value={audience}
          segments={[
            { value: 'party', label: c.organisation },
            { value: 'group', label: p.stakeholders.group },
          ]}
          onChange={setAudience}
        />
        {audience === 'party' ? (
          <RadioGroup label={c.audience} value={partyId} options={[{ value: NONE, label: p.form.none }, ...parties.map((x) => ({ value: x.id, label: x.name }))]} onChange={setPartyId} />
        ) : (
          <TextField label={c.audience} value={group} onChangeText={setGroup} maxLength={200} />
        )}
        <TextField label={c.purpose} value={purpose} onChangeText={setPurpose} maxLength={600} multiline />
        <TextField label={c.frequency} value={frequency} onChangeText={setFrequency} maxLength={200} />
        <TextField label={c.channel} value={channel} onChangeText={setChannel} maxLength={200} />
        <RadioGroup label={c.owner} value={owner} options={[{ value: NONE, label: p.form.noOwnerChoice }, ...ours.map((x) => ({ value: x.id, label: x.name }))]} onChange={setOwner} />
        <RadioGroup
          label={c.messageKind}
          value={kind}
          options={[{ value: NONE, label: p.form.none }, ...COMMUNICATION_KINDS.map((k) => ({ value: k, label: p.communication.kinds[k] }))]}
          onChange={setKind}
        />
        <Segmented
          label={c.language}
          value={language}
          segments={[
            { value: NONE, label: p.form.none },
            { value: 'en', label: p.communication.languages.en },
            { value: 'ar', label: p.communication.languages.ar },
          ]}
          onChange={setLanguage}
        />
        {dates.data?.managed ? (
          <RadioGroup
            label={c.obligation}
            value={obligation}
            options={[{ value: NONE, label: p.form.none }, ...dates.data.obligations.map((o) => ({ value: o.factId, label: o.label, hint: o.clause ? interpolate(t.m.outgoingDoc.clause, { clause: o.clause }) : undefined }))]}
            onChange={setObligation}
          />
        ) : null}
        <Segmented
          label={p.form.sharing}
          value={sharing}
          segments={[
            { value: 'internal', label: p.sharing.internal },
            { value: 'external_safe', label: p.sharing.external_safe },
          ]}
          onChange={setSharing}
        />
      </View>
    </Sheet>
  );
}

export function MessageSheet({ id, items, dates, manages, onClose }: { id: string | null; items: Item[]; dates: MessageDates | null; manages: boolean; onClose: () => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const c = p.columns;
  const cp = p.communication;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const phone = t.layout === 'phone';
  const [correcting, setCorrecting] = useState(false);
  const [settingAside, setSettingAside] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const item = items.find((x) => x.id === id) ?? null;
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
  const known = item ? dates?.dates[item.id] : undefined;
  return (
    <Sheet open={!!id} onClose={onClose} title={item ? writtenTitle(w, item.what) : p.sheet.notFound} placement="end" detent="full" width={560}>
      {!item ? (
        <Text variant="body">{p.sheet.notFound}</Text>
      ) : (
        <View style={{ gap: space[5] }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {item.state === 'draft' ? <Tag label={p.sheet.draft} /> : null}
            {item.kind ? <Tag label={cp.kinds[item.kind]} /> : null}
            {known?.notice ? <Tag label={cp.notice} /> : null}
          </View>
          {item.state === 'draft' && manages ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              <Button label={p.drafts.confirm} variant="inverse" block={phone} loading={confirm.isPending} onPress={() => confirm.mutate({ table: 'communication_item', id: item.id, version: item.version })} />
              <Button label={p.sheet.correct} block={phone} onPress={() => setCorrecting(true)} />
              <Button label={p.drafts.setAside} variant="quiet" block={phone} loading={aside.isPending} onPress={() => aside.mutate({ table: 'communication_item', id: item.id, version: item.version, reason: null })} />
            </View>
          ) : null}
          <View style={{ gap: space[3] }}>
            <Line label={c.audience} value={audienceOf(item) || cp.noAudience} />
            <Line label={c.purpose} value={item.purpose} />
            <Line label={c.frequency} value={item.frequency} />
            <Line label={c.channel} value={item.channel} />
            <Line label={c.owner} value={item.owner ? personWord(w, item.owner) : null} />
            <Line label={p.form.named} value={item.named.map((n) => personWord(w, n)).join(t.locale === 'ar' ? '، ' : ', ') || null} />
            <Line label={c.language} value={item.language ? cp.languages[item.language] : null} />
            <Line label={c.obligation} value={item.obligation} />
            {/* A message with a rhythm goes out on it, and a notice when something happens: neither is waiting for a date. */}
            <Line label={c.nextDate} value={known?.nextOn ? formatDate(t.locale, known.nextOn, 'long') : known && !known.notice && messageRhythm(item.frequency) === null ? cp.undated : null} />
            <Line label={p.form.sharing} value={p.sharing[item.sharing]} />
          </View>
          {item.state === 'confirmed' && manages ? (
            <>
              <Divider />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                {/* A report row is prepared on its dates once scheduled (step 3c). */}
                {item.kind === 'report' ? <Button label={t.m.reports.schedule.action} block={phone} onPress={() => setScheduling(true)} /> : null}
                <Button label={p.sheet.correct} block={phone} onPress={() => setCorrecting(true)} />
                <Button label={p.sheet.setAside} variant="quiet" block={phone} onPress={() => setSettingAside(true)} />
              </View>
            </>
          ) : null}
        </View>
      )}
      {item && correcting ? <MessageForm item={item} onClose={() => setCorrecting(false)} /> : null}
      {item && scheduling ? <ScheduleRowSheet row={item} onClose={() => setScheduling(false)} /> : null}
      <ReasonSheet
        open={settingAside && !!item}
        title={p.sheet.setAsideTitle}
        body={p.sheet.setAsideBody}
        confirmLabel={p.sheet.setAside}
        busy={aside.isPending}
        onConfirm={(reason) => item && aside.mutate({ table: 'communication_item', id: item.id, version: item.version, reason })}
        onCancel={() => setSettingAside(false)}
      />
    </Sheet>
  );
}
