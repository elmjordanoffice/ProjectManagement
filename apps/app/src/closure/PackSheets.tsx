/**
 * The closure pack's sheets (docs/closure-and-portfolio.md sections 4.3 to 4.8): approving with "Include these
 * on purpose", the answer-by date, the letter, exporting, the package, the pack link, "Mark as sent", the
 * answer recorded from paper, and the party's own answer. Almodeer sends nothing: each sheet says what the
 * project manager does themselves.
 */
import { useState } from 'react';
import { View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useMutation } from '@tanstack/react-query';
import { PACK_LINK_DAYS, PackReasonSchema } from '@almodeer/domain';
import { formatDate, interpolate, packLinkLine, pluralise, setApart } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { openFileLink } from '../lib/files';
import { asksForFile } from '../lib/query';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, Divider, ErrorState, Icon, NumberInput, RadioGroup, Segmented, Sheet, Skeleton, Switch, Text, TextField, useToast } from '../ui';
import { CopyIcon, DownloadSimpleIcon, FlagIcon, LinkSimpleIcon, PackageIcon } from '../ui/icons';
import { parseDay } from '../lib/dates';
import { shareTicks } from '../reports/delivery/words';
import { changedText, closureErrorText, useClosureRefresh, usePackLinks, usePackPackages, type ManagerPack } from './data';
import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';

type Close = { onClose: () => void };
const own = (locale: 'en' | 'ar', s: string) => (locale === 'ar' ? setApart(s) : s);

/** Approving: the flagged items named, "Include these on purpose", and the project manager's approval. */
export function ApproveSheet({ pack, onClose }: { pack: ManagerPack } & Close) {
  const t = useTheme();
  const w = t.m.closure.approve;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const phone = t.layout === 'phone';
  const [include, setInclude] = useState(false);
  const flagged = pack.flagged.length > 0;
  const approve = useMutation({
    mutationFn: () => client.closurePack.approve.mutate({ id: pack.id, version: pack.version, includeOnPurpose: include }),
    onSuccess: async (r) => {
      if (!r.ok) {
        toast.error(r.problem === 'itemChanged' && r.item ? changedText(t, r.item) : interpolate(w.refused, { list: pack.flagged.map((f) => f.title).join(', ') }));
        return;
      }
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      description={w.body}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.action} variant="primary" loading={approve.isPending} disabled={flagged && !include} block={phone} onPress={() => approve.mutate()} />
        </>
      }
    >
      {flagged ? (
        <View style={{ gap: space[3] }}>
          <Text variant="body">{interpolate(w.flagged, { list: pack.flagged.map((f) => own(t.locale, f.title)).join(t.locale === 'ar' ? '، ' : ', ') })}</Text>
          <Text variant="footnote" tone="muted">
            {pluralise(t.locale, w.includeHint, pack.flagged.length, { party: own(t.locale, pack.party) })}
          </Text>
          <Switch label={w.include} value={include} onChange={setInclude} row />
        </View>
      ) : null}
    </Sheet>
  );
}

/** The day an answer is asked by, while a draft. */
export function AnswerBySheet({ pack, onClose }: { pack: ManagerPack } & Close) {
  const t = useTheme();
  const w = t.m.closure.document;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const [text, setText] = useState(pack.answerBy);
  const day = parseDay(text);
  const save = useMutation({
    mutationFn: () => client.closurePack.setAnswerBy.mutate({ id: pack.id, version: pack.version, on: day! }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.changeAnswerBy}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button label={t.m.closure.letter.save} variant="primary" disabled={!day} loading={save.isPending} onPress={() => save.mutate()} />
        </>
      }
    >
      <DateField label={w.answerByLabel} value={text} onChangeText={setText} />
    </Sheet>
  );
}

/** The letter in one language: each sentence kept, edited or added; code's or Deputy's words marked as such. */
export function LetterSheet({ pack, language, onClose }: { pack: ManagerPack; language: 'en' | 'ar' } & Close) {
  const t = useTheme();
  const w = t.m.closure.letter;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const before = pack.documents.find((d) => d.language === language)?.letter.sentences ?? [];
  const [rows, setRows] = useState(before.map((s, i) => ({ text: s.text, from: i as number | null })));
  // Save is offered only once something changed: a sentence edited, added or taken out.
  const changed = rows.length !== before.length || rows.some((r, i) => r.from !== i || r.text.trim() !== before[i]?.text);
  const save = useMutation({
    mutationFn: () => client.closurePack.editLetter.mutate({ id: pack.id, version: pack.version, language, sentences: rows.filter((r) => r.text.trim()).map((r) => ({ text: r.text.trim(), from: r.from })) }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      width={640}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button label={w.save} variant="primary" disabled={!changed || rows.every((r) => !r.text.trim())} loading={save.isPending} onPress={() => save.mutate()} />
        </>
      }
    >
      <View style={{ gap: space[3] }}>
        {rows.map((r, i) => (
          <View key={i} style={{ gap: space[1] }}>
            <TextField
              label={`${w.sentenceLabel} ${i + 1}`}
              value={r.text}
              multiline
              onChangeText={(text) => setRows(rows.map((x, j) => (j === i ? { ...x, text } : x)))}
            />
            <View style={{ flexDirection: 'row' }}>
              <Button label={w.removeSentence} size="small" variant="quiet" onPress={() => setRows(rows.filter((_, j) => j !== i))} />
            </View>
          </View>
        ))}
        {rows.length < 8 ? (
          <View style={{ flexDirection: 'row' }}>
            <Button label={w.add} size="small" onPress={() => setRows([...rows, { text: '', from: null }])} />
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}

/** Export: PDF or Word, in English, Arabic or both side by side. */
export function ExportSheet({ pack, onClose }: { pack: ManagerPack } & Close) {
  const t = useTheme();
  const w = t.m.closure.export;
  const client = useTRPCClient();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const languages = pack.language === 'both' ? (['en', 'ar', 'both'] as const) : ([pack.language] as const);
  const [format, setFormat] = useState<'pdf' | 'docx'>('pdf');
  const [language, setLanguage] = useState<'en' | 'ar' | 'both'>(languages.includes(t.locale as never) ? t.locale : languages[0]!);
  const download = useMutation({
    meta: asksForFile,
    mutationFn: async () => {
      const r = await client.closurePack.exportLink.mutate({ id: pack.id, format, language });
      if (!r.ok) return r.item;
      await openFileLink(r.url);
      return null;
    },
    onSuccess: (changed) => (changed ? toast.error(changedText(t, changed)) : onClose()),
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.download} icon={DownloadSimpleIcon} variant="primary" loading={download.isPending} block={phone} onPress={() => download.mutate()} />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <Segmented label={w.format} value={format} onChange={setFormat} segments={[{ value: 'pdf', label: w.pdf }, { value: 'docx', label: w.docx }]} />
        <RadioGroup label={w.language} value={language} onChange={setLanguage} options={languages.map((l) => ({ value: l, label: w.languages[l] }))} />
      </View>
    </Sheet>
  );
}

/** Where a package stands, in words: building, ready, expired, no longer offered and why, or why it failed. */
function packageWords(w: ReturnType<typeof useTheme>['m']['closure']['package'], x: { state: string; problem: string | null; until: string | null }, locale: 'en' | 'ar'): string {
  if (x.state === 'queued') return w.building;
  if (x.state === 'ready') return interpolate(w.ready, { date: formatDate(locale, x.until ?? '', 'long') });
  if (x.state === 'expired') return w.expired;
  if (x.state === 'stale') return x.problem === 'itemChanged' ? w.itemChanged : w.stale;
  return x.problem === 'tooLarge' ? w.tooLarge : x.problem === 'itemUnprintable' ? w.itemUnprintable : x.problem === 'itemChanged' ? w.itemChanged : w.failed;
}

/** The package: a ZIP of the pack's PDF, its items as approved and an index headed for the party. */
export function PackageSheet({ pack, onClose }: { pack: ManagerPack } & Close) {
  const t = useTheme();
  const w = t.m.closure.package;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const packages = usePackPackages(pack.id, true);
  const languages = pack.language === 'both' ? (['en', 'ar', 'both'] as const) : ([pack.language] as const);
  const [language, setLanguage] = useState<'en' | 'ar' | 'both'>(languages.includes(t.locale as never) ? t.locale : languages[0]!);
  const build = useMutation({
    mutationFn: () => client.closurePack.requestPackage.mutate({ id: pack.id, language }),
    onSuccess: async (r) => {
      if (!r.ok) toast.error(changedText(t, r.item));
      await refresh();
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      description={interpolate(w.body, { party: own(t.locale, pack.party) })}
      width={560}
      // Preparing it is the sheet's one main action, in the footer as every sheet's is.
      footer={
        <>
          <Button label={t.m.common.close} onPress={onClose} />
          <Button label={w.build} icon={PackageIcon} variant="primary" loading={build.isPending} onPress={() => build.mutate()} />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <RadioGroup label={t.m.closure.export.language} value={language} onChange={setLanguage} options={languages.map((l) => ({ value: l, label: t.m.closure.export.languages[l] }))} />
        <Divider />
        {packages.isPending ? <Skeleton height={40} /> : null}
        {packages.data && packages.data.length === 0 ? (
          <Text variant="body" tone="muted">
            {w.none}
          </Text>
        ) : null}
        {packages.data?.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
            <Text variant="body" style={{ flex: 1 }} testID={`package-${x.state}`}>
              {`${t.m.closure.export.languages[x.language]} · ${packageWords(w, x, t.locale)}`}
            </Text>
            {x.download ? <Button label={w.download} icon={DownloadSimpleIcon} size="small" onPress={() => void openFileLink(x.download!).catch(() => toast.error(w.failed))} /> : null}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

/** The pack link: made for 1 to 90 days, shown once, its history with openings, stopped at any time. */
export function LinkSheet({ pack, onClose }: { pack: ManagerPack } & Close) {
  const t = useTheme();
  const w = t.m.closure.link;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const links = usePackLinks(pack.id, true);
  const [days, setDays] = useState<number>(PACK_LINK_DAYS.standard);
  const [made, setMade] = useState<{ url: string; expiresOn: string } | null>(null);
  const make = useMutation({
    mutationFn: () => client.closurePack.makeLink.mutate({ id: pack.id, days }),
    onSuccess: async (r) => {
      if (!r.ok) {
        toast.error(changedText(t, r.item));
        return;
      }
      setMade({ url: r.url, expiresOn: r.expiresOn });
      await refresh();
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  const stop = useMutation({
    mutationFn: (linkId: string) => client.closurePack.revokeLink.mutate({ linkId }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  const canManage = links.data?.canManage === true;
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      description={w.body}
      width={560}
      footer={
        <>
          <Button label={t.m.common.close} onPress={onClose} />
          {canManage && pack.actions.link && !made ? <Button label={w.make} icon={LinkSimpleIcon} variant="primary" loading={make.isPending} onPress={() => make.mutate()} /> : null}
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        {canManage && pack.archived ? (
          <Text variant="body" tone="muted" testID="pack-link-archived">
            {w.archived}
          </Text>
        ) : null}
        {canManage && pack.actions.link && !made ? (
          <View style={{ gap: space[1], alignItems: 'flex-start' }}>
            <Text variant="footnote" weight="600" aria-hidden>
              {w.days}
            </Text>
            <NumberInput label={w.days} value={days} min={PACK_LINK_DAYS.min} max={PACK_LINK_DAYS.max} onCommit={setDays} />
            <Text variant="footnote" tone="muted">
              {w.daysHelp}
            </Text>
          </View>
        ) : null}
        {made ? (
          <View style={{ gap: space[2], padding: space[3], borderRadius: radius.s, borderWidth: 1, borderColor: t.c.cardEdge }} testID="pack-link-made">
            <Text variant="footnote" tone="muted">
              {w.made}
            </Text>
            <Text variant="body" autoDirection testID="pack-link-url">
              {made.url}
            </Text>
            <Text variant="footnote" tone="muted">
              {interpolate(w.expires, { date: formatDate(t.locale, made.expiresOn, 'long') })}
            </Text>
            <View style={{ flexDirection: 'row' }}>
              <Button
                label={w.copy}
                icon={CopyIcon}
                size="small"
                onPress={() =>
                  void Clipboard.setStringAsync(made.url).then(
                    () => toast.success(w.copied),
                    () => undefined,
                  )
                }
              />
            </View>
          </View>
        ) : null}
        <Divider />
        {links.isPending ? <Skeleton height={40} /> : null}
        {links.data && links.data.links.length === 0 ? (
          <Text variant="body" tone="muted">
            {w.none}
          </Text>
        ) : null}
        {links.data?.links.map((l) => (
          <View key={l.id} style={{ gap: space[1] }}>
            <Text variant="body">{packLinkLine(t.locale, { by: l.madeBy, madeOn: l.madeOn, expiresOn: l.expiresOn, opens: l.opens, lastOpenedOn: l.lastOpenedOn })}</Text>
            {l.state === 'revoked' && l.revokedOn ? (
              <Text variant="footnote" tone="muted">
                {interpolate(w.stopped, { date: formatDate(t.locale, l.revokedOn, 'long') })}
              </Text>
            ) : null}
            {l.state === 'live' && canManage ? (
              <View style={{ flexDirection: 'row' }}>
                <Button label={w.stop} size="small" variant="quiet" loading={stop.isPending && stop.variables === l.id} onPress={() => stop.mutate(l.id)} />
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

/** "Mark as sent": the day, the party's people it went to, and who else reads it in the app, the refused ticks greyed with their reasons. */
export function SendSheet({ pack, onClose }: { pack: ManagerPack } & Close) {
  const t = useTheme();
  const w = t.m.closure.send;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const options = useQuery(trpc.closurePack.sendOptions.queryOptions({ id: pack.id }));
  const [sentOn, setSentOn] = useState(pack.today);
  const [people, setPeople] = useState<string[] | null>(null);
  const [share, setShare] = useState<('team' | 'sponsor' | 'observer')[]>([]);
  const chosen = people ?? options.data?.people.map((p) => p.id) ?? [];
  const day = parseDay(sentOn);
  const send = useMutation({
    mutationFn: () => client.closurePack.markSent.mutate({ id: pack.id, version: pack.version, sentOn: day!, share, recipients: chosen }),
    onSuccess: async (r) => {
      if (!r.ok) {
        toast.error(changedText(t, r.item));
        return;
      }
      toast.success(w.sent);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  // A role is refused, in words, for what the pack holds, and for each item it does not read on its own, named.
  const ticks = options.data
    ? shareTicks(t.locale, options.data.refusals).map((tick) => {
        const unread = options.data.unread.find((u) => u.role === tick.role);
        // Each item by its name, its own closing stop left out, in a list a semicolon divides, as names hold commas.
        const items = unread ? unread.items.map((i) => own(t.locale, i.replace(/[.\s]+$/, ''))).join(t.locale === 'ar' ? '؛ ' : '; ') : null;
        return items && tick.role !== 'sponsor' ? { ...tick, reasons: [...tick.reasons, interpolate(w.unread[tick.role], { items })] } : tick;
      })
    : [];
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      description={w.body}
      width={560}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button label={w.action} variant="primary" disabled={!day || chosen.length === 0} loading={send.isPending} onPress={() => send.mutate()} />
        </>
      }
    >
      {options.isPending ? <Skeleton height={80} /> : null}
      {options.isError ? <ErrorState onRetry={() => void options.refetch()} detail={options.error?.message} /> : null}
      {options.data ? (
        <View style={{ gap: space[4] }}>
          <DateField label={w.sentOn} value={sentOn} onChangeText={setSentOn} />
          <View style={{ gap: space[2] }} role="group" aria-label={w.to}>
            <Text variant="body" weight="600">
              {w.to}
            </Text>
            <Text variant="footnote" tone="muted">
              {interpolate(w.toHint, { party: own(t.locale, options.data.party) })}
            </Text>
            {options.data.people.map((p) => (
              <Switch key={p.id} label={p.name} value={chosen.includes(p.id)} row onChange={(on) => setPeople(on ? [...chosen, p.id] : chosen.filter((x) => x !== p.id))} />
            ))}
          </View>
          <View style={{ gap: space[2] }} role="group" aria-label={w.readers}>
            <Text variant="body" weight="600">
              {w.readers}
            </Text>
            {ticks.map((tick) => (
              <View key={tick.role} style={{ gap: 2 }}>
                <Switch
                  label={t.m.closure.readers[tick.role]}
                  value={share.includes(tick.role)}
                  row
                  disabled={tick.reasons.length > 0}
                  onChange={(on) => setShare(on ? [...share, tick.role] : share.filter((r) => r !== tick.role))}
                />
                {tick.reasons.map((r) => (
                  <Text key={r} variant="footnote" tone="muted">
                    {r}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

/**
 * A register entry added to what is still open and handed on (section 4.3): the confirmed entries not in the pack,
 * each one not marked safe to share outside flagged, as it will be until included on purpose at approval. An entry
 * added is taken out again with "Remove from the pack" on its line.
 */
export function EntriesSheet({ pack, onClose }: { pack: ManagerPack } & Close) {
  const t = useTheme();
  const w = t.m.closure.document.entries;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const entries = useQuery(trpc.closurePack.entries.queryOptions({ id: pack.id }));
  const add = useMutation({
    mutationFn: (entryId: string) => client.closurePack.includeEntry.mutate({ id: pack.id, version: pack.version, entryId }),
    onSuccess: async () => {
      toast.success(w.added);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  return (
    <Sheet open onClose={onClose} title={w.title} description={w.body} width={560} footer={<Button label={t.m.common.close} onPress={onClose} />}>
      {entries.isPending ? <Skeleton height={80} /> : null}
      {entries.isError ? <ErrorState onRetry={() => void entries.refetch()} detail={entries.error?.message} /> : null}
      {entries.data && entries.data.length === 0 ? (
        <Text variant="body" tone="muted">
          {w.none}
        </Text>
      ) : null}
      {entries.data && entries.data.length > 0 ? (
        <View role="list" style={{ gap: space[3] }} testID="pack-entries">
          {entries.data.map((e) => (
            <View key={e.id} role="listitem" style={{ flexDirection: 'row', gap: space[2], alignItems: 'center', minHeight: 44 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="body" autoDirection>
                  {e.title}
                </Text>
                <Text variant="footnote" tone="muted">
                  {t.m.registerPages.kinds[e.kind as keyof typeof t.m.registerPages.kinds] ?? e.kind}
                </Text>
                {e.flagged ? (
                  <View style={{ flexDirection: 'row', gap: space[1], alignItems: 'center' }}>
                    <Icon icon={FlagIcon} size={14} color={t.c.amberEdge} />
                    <Text variant="caption" style={{ color: t.c.amberEdge }}>
                      {t.m.closure.document.entryFlag}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Button label={w.add} aria-label={interpolate(w.addOne, { title: e.title })} size="small" loading={add.isPending && add.variables === e.id} onPress={() => add.mutate(e.id)} />
            </View>
          ))}
        </View>
      ) : null}
    </Sheet>
  );
}

/** The project manager records the answer that came on paper: signed on a day, or returned with the party's reason. */
export function RecordAnswerSheet({ pack, onClose }: { pack: ManagerPack } & Close) {
  const t = useTheme();
  const w = t.m.closure.answer;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const [outcome, setOutcome] = useState<'signed' | 'returned'>('signed');
  const [on, setOn] = useState(pack.today);
  const [reason, setReason] = useState('');
  const day = parseDay(on);
  const valid = day && (outcome === 'signed' || PackReasonSchema.safeParse(reason).success);
  const save = useMutation({
    mutationFn: () => client.closurePack.recordAnswer.mutate({ id: pack.id, version: pack.version, signed: outcome === 'signed', on: day!, reason: outcome === 'signed' ? null : reason.trim() }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(closureErrorText(t, e, pack.party)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.recordTitle}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button label={w.record} variant="primary" disabled={!valid} loading={save.isPending} onPress={() => save.mutate()} />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <RadioGroup label={w.recordTitle} value={outcome} onChange={setOutcome} options={[{ value: 'signed', label: w.signed }, { value: 'returned', label: w.returned }]} />
        <DateField label={w.on} value={on} onChangeText={setOn} />
        {outcome === 'returned' ? <TextField label={w.partyReason} value={reason} onChangeText={setReason} multiline help={w.reasonHint} /> : null}
      </View>
    </Sheet>
  );
}

/** The party's own answer in the app: accepting, or returning it with what should change. */
export function PartyAnswerSheet({ packId, mode, onClose }: { packId: string; mode: 'accept' | 'return' } & Close) {
  const t = useTheme();
  const w = t.m.closure.answer;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const { project } = useSession();
  const [reason, setReason] = useState('');
  const valid = mode === 'accept' || PackReasonSchema.safeParse(reason).success;
  const answer = useMutation({
    mutationFn: () => client.closurePack.answer.mutate({ projectId: project!.id, id: packId, accept: mode === 'accept', reason: mode === 'accept' ? null : reason.trim() }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(closureErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={mode === 'accept' ? w.acceptTitle : w.retTitle}
      description={mode === 'accept' ? w.acceptBody : undefined}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} />
          <Button label={mode === 'accept' ? w.accept : w.ret} variant="primary" disabled={!valid} loading={answer.isPending} onPress={() => answer.mutate()} />
        </>
      }
    >
      {mode === 'return' ? <TextField label={w.reason} value={reason} onChangeText={setReason} multiline help={w.reasonHint} /> : null}
    </Sheet>
  );
}
