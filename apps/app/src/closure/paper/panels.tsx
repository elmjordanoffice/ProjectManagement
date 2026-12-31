/** What opens over a closure pack: its opening words, why something was late, files and entries to add, its day, its files to take along, an answer that came on paper, and asking before it is cancelled. */
import { useEffect, useId, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { PACK_LATE_WHY, packLateBy } from '@almodeer/domain';
import { closurePaperWords, formatDate, formatNumber, interpolate, isolate, isolateName, slipDay, type Locale } from '@almodeer/i18n';
import { fileUrl, useArchiveItems, useThumbnails } from '../../archive/data';
import { heldOf, plainCover } from '../../documents/held';
import { KeepTaskFile } from '../../documents/KeepTaskFile';
import { Brought } from '../../drafts/Brought';
import { Act, Acts, Answers, Choices, DayField, Field, Go, Loading, NotLoaded, NotSaved, Panel, Row, Rows, useLook, useTell, Words } from '../../kit';
import { Cover } from '../../kit/sheet';
import { parseDay } from '../../lib/dates';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useDay } from '../../living/outgoing/DayPanels';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useWrittenOver } from '../../registers/Stands';
import { Asked, SurePanel } from '../../reports/paper/panels';
import { useSession } from '../../state/session';
import { lostOf } from '../../ui/untilHere';
import { domProps } from '../../ui/web';
import { useClosureRefresh, usePackPackages, type ManagerPack, type PackOffer, type PackOffers } from '../data';
import { ItemChanged, usePackRefusal } from '../refusals';
import { useInOrOut } from './DraftNotes';
import { itemName, type Covers } from './facts';
import type { PackSteps } from './usePackSteps';

interface PanelOf {
  pack: ManagerPack;
  steps: PackSteps;
  onClose: () => void;
}

const Quiet = ({ children }: { children: string }) => (
  <Words as="note" tone="mute">
    {children}
  </Words>
);

const MOST = 8;

/** A sentence of the letter, and which of those that stand it was. */
type Line = { text: string; from: number | null };

/** The words the pack opens with, one sentence at a time. A sentence that a person didn't touch stays whoever's it was. */
export function WordsPanel({ pack, steps, language: first, onClose }: PanelOf & { language: Locale }) {
  const { locale } = useLook();
  const all = closurePaperWords(locale);
  const w = all.words;
  const refused = usePackRefusal(pack.party);
  const tell = useTell();
  const stands: readonly Line[] = (pack.documents.find((d) => d.language === first)?.letter.sentences ?? []).map((s, i) => ({ text: s.text, from: i }));
  const form = useWrittenOver('packWords', `${pack.id} ${first}`, pack.version, { rows: stands }, { rows: { label: w.title, said: stands.map((s) => isolate(s.text)).join('\n') || null } });
  const { rows } = form.draft;
  const put = (to: readonly Line[]) => form.set({ rows: to });
  const { letter } = steps;
  // Where somebody else wrote the letter anew, a sentence comes from the one there now that says the same.
  const fromOf = (r: Line) => (form.clashes.length ? (stands.find((s) => s.text === r.text)?.from ?? null) : r.from);
  const kept = rows.map((r) => ({ text: r.text.trim(), from: fromOf(r) })).filter((r) => r.text);
  const keep = () =>
    void letter
      .mutateAsync({ language: first, sentences: kept, version: form.version }, { onError: form.failed, onSuccess: () => { tell(all.told.saved); onClose(); } })
      .then(form.done, () => undefined);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      sub={interpolate(w.body, { party: isolateName(locale, pack.party) })}
      foot={
        <>
          <Acts>
            <Go waiting={letter.isPending} notYet={kept.length ? null : w.first} onPress={keep}>
              {w.keep}
            </Go>
          </Acts>
          {letter.error ? <NotSaved error={letter.error} why={form.why ?? refused(letter.error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 16 }}>
        {pack.documents.length > 1 ? <Quiet>{all.download.languages[first]}</Quiet> : null}
        <Brought of={form} changed={form.clashes.length > 0} />
        {rows.map((r, i) => (
          <View key={i}>
            <Field kind="lines" focused={i === 0} label={interpolate(w.line, { n: i + 1 })} value={r.text} onChange={(text) => put(rows.map((x, j) => (j === i ? { ...x, text: text.slice(0, 800) } : x)))} />
            {rows.length > 1 ? (
              <Acts>
                <Act small onPress={() => put(rows.filter((_, j) => j !== i))}>
                  {interpolate(w.out, { n: i + 1 })}
                </Act>
              </Acts>
            ) : null}
          </View>
        ))}
        {rows.length < MOST ? (
          <Acts>
            <Act small onPress={() => put([...rows, { text: '', from: null }])}>
              {w.add}
            </Act>
          </Acts>
        ) : null}
        {form.under('rows')}
      </View>
    </Panel>
  );
}

/** Why what was late came late, a line for each under its days on the sheet. No words take the line out. */
export function WhyPanel({ pack, steps: { why }, onClose }: PanelOf) {
  const { locale } = useLook();
  const all = closurePaperWords(locale);
  const w = all.why;
  const refused = usePackRefusal(pack.party);
  const tell = useTell();
  const late = pack.sheet.milestones.filter((m) => (packLateBy(m) ?? 0) > 0);
  const stands: Readonly<Record<string, string>> = Object.fromEntries(late.map((m) => [m.id, m.lateWhy ?? '']));
  const form = useWrittenOver('packLate', pack.id, pack.version, { lines: stands }, { lines: { label: w.field, said: late.flatMap((m) => (m.lateWhy ? [isolate(m.lateWhy)] : [])).join('\n') || null } });
  const { lines } = form.draft;
  const same = late.every((m) => (lines[m.id] ?? '').trim() === stands[m.id]);
  const keep = () =>
    void why
      .mutateAsync({ reasons: late.map((m) => ({ milestoneId: m.id, why: (lines[m.id] ?? '').trim() })), version: form.version, over: form.clashes.length ? null : form.stands.lines }, { onError: form.failed, onSuccess: () => { tell(all.told.saved); onClose(); } })
      .then(form.done, () => undefined);
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      sub={interpolate(w.body, { party: isolateName(locale, pack.party) })}
      foot={
        <>
          <Acts>
            <Go waiting={why.isPending} notYet={!same ? null : late.some((m) => m.lateWhy) ? w.same : w.first} onPress={keep}>
              {w.keep}
            </Go>
          </Acts>
          {why.error ? <NotSaved error={why.error} why={form.why ?? refused(why.error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 16 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
        {late.map((m, i) => (
          <Field
            key={m.id}
            kind="lines"
            focused={i === 0}
            label={late.length > 1 ? interpolate(w.of, { what: isolateName(locale, m.name) }) : w.field}
            value={lines[m.id] ?? ''}
            onChange={(text) => form.set({ lines: { ...lines, [m.id]: text.slice(0, PACK_LATE_WHY) } })}
          />
        ))}
        {form.under('lines')}
      </View>
    </Panel>
  );
}

/** A file that isn't in the pack, as its own first page: its stored picture where there is one, or its first words. */
function OfferCover({ offer, name, covers, picture }: { offer: PackOffer; name: string; covers: Covers; picture: string | null }) {
  const { locale } = useLook();
  return <Cover of={covers[offer.id] ?? plainCover(locale, { name })} width={60} peek picture={picture} photo={!!offer.contentType?.startsWith('image/')} />;
}

/** The project's files that don't go with the pack yet: what the party has had already, what they haven't, and what must be in Documents first. */
export function AddPanel({ pack, steps, offers, onAdded, onClose }: PanelOf & { offers: { data?: PackOffers | undefined; error: unknown; isPending: boolean; refetch: () => unknown }; onAdded: (id: string) => void }) {
  const { locale, m } = useLook();
  const words = closurePaperWords(locale);
  const w = words.files;
  const { project } = useSession();
  const covers = (useQuery(useTRPC().shelf.covers.queryOptions({ projectId: project!.id })).data?.covers ?? {}) as Covers;
  const pictures = useThumbnails().data ?? {};
  const items = useArchiveItems().data?.items ?? [];
  const refused = usePackRefusal(pack.party);
  const refresh = useClosureRefresh();
  const tasks = useTaskSheet();
  const inOrOut = useInOrOut(steps);
  const [keeps, setKeeps] = useState<string | null>(null);
  const party = isolateName(locale, pack.party);
  const name = (o: PackOffer) => itemName(locale, { type: o.packType, title: o.title ?? '', kind: o.subKind ?? '', label: o.label }, covers[o.id]);
  const rest = (offers.data?.offers ?? []).filter((o) => !o.picked);
  const states = { ...m.archive.lifecycle, ...words.sheet.lifecycle } as Record<string, string>;
  const dated = (o: PackOffer) => interpolate(words.sheet.day, { state: o.subKind === 'signed_copy' ? words.sheet.lifecycle.signedCopy : (states[o.lifecycle] ?? ''), date: formatDate(locale, o.datedOn, 'long') });
  // A picture's name says little of what is on it, so it is told apart by what its words say.
  const pictured = (o: PackOffer) => (o.description && o.contentType?.startsWith('image/') ? `${o.description} ${dated(o)}` : dated(o));
  // Two versions of one plan have one name.
  const note = (o: PackOffer) => (o.version && (o.versions ?? 1) > 1 ? `${interpolate(m.closure.items.version, { k: formatNumber(locale, o.version), n: formatNumber(locale, o.versions!) })}${locale === 'ar' ? '، ' : ', '}${pictured(o)}` : pictured(o));
  const add = (o: PackOffer) => inOrOut.files([{ type: o.packType, id: o.id }], name(o), true, () => onAdded(o.id));
  const list = (title: string, of: readonly PackOffer[], end: string, press: (o: PackOffer) => void, said: (o: PackOffer) => string, under?: string) =>
    of.length ? (
      <View key={title}>
        <Words as="note" weight="600" heading={3}>
          {title}
        </Words>
        {under ? <Quiet>{under}</Quiet> : null}
        <Rows label={title}>
          {of.map((o) => {
            const { isPending, error } = steps.files.of(o.id);
            return (
              <Row
                key={o.id}
                face={<OfferCover offer={o} name={name(o)} covers={covers} picture={pictures[o.id] ? fileUrl(pictures[o.id]!) : null} />}
                name={name(o)}
                plain
                note={note(o)}
                acts={error ? <NotSaved error={error} why={refused(error)} /> : undefined}
                end={
                  <Act small waiting={isPending} said={said(o)} onPress={() => press(o)}>
                    {end}
                  </Act>
                }
              />
            );
          })}
        </Rows>
      </View>
    ) : null;
  const file = keeps ? items.find((i) => i.id === keeps) : undefined;
  if (file)
    return (
      <KeepTaskFile
        file={heldOf(locale, m, file, covers[file.id])}
        tags={{ project: [], organisation: [] }}
        onTask={() => {
          onClose();
          if (file.taskId) tasks.open(file.taskId);
        }}
        onClose={() => {
          setKeeps(null);
          void refresh();
        }}
      />
    );
  const adds = (o: PackOffer) => interpolate(w.addSaid, { name: name(o) });
  return (
    <Panel open onClose={onClose} title={w.title}>
      {offers.isPending ? (
        <Loading blocks={[{ kind: 'rows', count: 4 }]} />
      ) : !offers.data ? (
        <NotLoaded error={offers.error} onRetry={() => void offers.refetch()} />
      ) : (
        <View style={{ gap: 28 }}>
          {rest.length ? null : <Words tone="mute">{w.none}</Words>}
          {list(interpolate(w.new, { party }), rest.filter((o) => o.offer === 'offered'), w.add, add, adds, interpolate(w.body, { party }))}
          {list(interpolate(w.had, { party }), rest.filter((o) => o.offer === 'proposed'), w.add, add, adds)}
          {list(w.kept, rest.filter((o) => o.offer === 'keep_first'), w.keep, (o) => setKeeps(o.id), (o) => `${w.keep}: ${name(o)}`, w.keptNote)}
        </View>
      )}
    </Panel>
  );
}

/** The risks, issues and dependencies that are still open, and may stand under "Still open". */
export function EntriesPanel({ pack, steps, onClose }: PanelOf) {
  const { locale, m } = useLook();
  const words = closurePaperWords(locale);
  const w = words.entries;
  const trpc = useTRPC();
  const tell = useTell();
  const refused = usePackRefusal(pack.party);
  const read = useQuery(trpc.closurePack.entries.queryOptions({ id: pack.id }));
  const { entry } = steps;
  return (
    <Panel open onClose={onClose} title={w.title} sub={interpolate(w.body, { part: m.closure.document.sections.open })} foot={entry.error ? <NotSaved error={entry.error} why={refused(entry.error)} /> : undefined}>
      {read.isPending ? (
        <Loading blocks={[{ kind: 'rows', count: 3 }]} />
      ) : !read.data ? (
        <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
      ) : read.data.length ? (
        <View aria-busy={entry.isPending}>
          <Rows label={w.title}>
            {read.data.map((e) => (
              <Row key={e.id} name={e.title} plain note={e.flagged ? w.ours : undefined} open={{ onPress: () => entry.mutate(e.id, { onSuccess: () => { tell(interpolate(words.told.in, { what: isolateName(locale, e.title) })); onClose(); } }) }} />
            ))}
          </Rows>
        </View>
      ) : (
        <Words tone="mute">{w.none}</Words>
      )}
    </Panel>
  );
}

/** The day an answer is asked by. */
export function ByPanel({ pack, steps, onClose }: PanelOf) {
  const { locale } = useLook();
  const all = closurePaperWords(locale);
  const w = all.by;
  const refused = usePackRefusal(pack.party);
  const tell = useTell();
  const form = useWrittenOver('answerBy', pack.id, pack.version, { on: pack.answerBy }, { on: { label: w.field, said: formatDate(locale, pack.answerBy, 'long') } });
  const typed = form.draft.on;
  const day = parseDay(typed);
  const past = !!day && day < pack.today;
  const { answerBy } = steps;
  const keep = () =>
    day &&
    void answerBy
      .mutateAsync({ on: day, version: form.version, over: form.clashes.length ? null : form.stands.on }, { onError: form.failed, onSuccess: () => { tell(all.told.saved); onClose(); } })
      .then(form.done, () => undefined);
  return (
    <Panel
      open
      onClose={onClose}
      title={interpolate(w.title, { party: isolateName(locale, pack.party) })}
      foot={
        <>
          <Acts>
            <Go waiting={answerBy.isPending} notYet={day && !past ? null : w.first} onPress={keep}>
              {w.keep}
            </Go>
          </Acts>
          {answerBy.error ? <NotSaved error={answerBy.error} why={form.why ?? refused(answerBy.error)} /> : null}
        </>
      }
    >
      <Brought of={form} changed={form.clashes.length > 0} />
      <DayField label={w.field} value={typed} onChange={(on) => form.set({ on })} error={past ? w.past : null} />
      {form.under('on')}
    </Panel>
  );
}

type What = 'pdf' | 'docx' | 'all';
type PackLanguage = ManagerPack['language'];

/** The pack as a file, or the pack and all it hands over in one. Putting that one together takes a moment, and it starts by itself once it is ready. */
export function DownloadPanel({ pack, steps: { reopen }, language: first, onClose, onTaken }: PanelOf & { language: Locale; onTaken: () => void }) {
  const { locale } = useLook();
  const { download: w, told } = closurePaperWords(locale);
  const tell = useTell();
  const client = useTRPCClient();
  const refresh = useClosureRefresh();
  const refused = usePackRefusal(pack.party);
  const languages: readonly PackLanguage[] = pack.language === 'both' ? ['en', 'ar', 'both'] : [pack.language];
  const [what, setWhat] = useState<What>('pdf');
  const [language, setLanguage] = useState<PackLanguage>(languages.includes(first) ? first : languages[0]!);
  /** The one being put together for this press. */
  const [waits, setWaits] = useState<string | null>(null);
  const made = usePackPackages(pack.id, what === 'all');
  const packages = made.data ?? [];
  const wanted = packages.find((x) => x.id === waits);
  // One that was kept may have stopped standing for the pack since the list was read. Read again, the list says so, and the next press asks for a new one.
  const take = useMutation({ meta: asksForFile, mutationFn: openFileLink, onSuccess: onTaken, onError: () => void refresh() });
  const go = useMutation({
    meta: asksForFile,
    mutationFn: async () => {
      if (what === 'all') {
        const ready = packages.find((x) => x.language === language && x.download);
        if (ready) return take.mutateAsync(ready.download!);
        const r = await client.closurePack.requestPackage.mutate({ id: pack.id, language });
        if (!r.ok) throw new ItemChanged(r.item, pack.sheet.items);
        setWaits(r.id);
        await refresh();
        return;
      }
      const r = await client.closurePack.exportLink.mutate({ id: pack.id, format: what, language });
      if (!r.ok) throw new ItemChanged(r.item ?? '', pack.sheet.items);
      await openFileLink(r.url);
      onTaken();
      onClose();
    },
  });
  const ready = wanted?.download ?? null;
  const { mutate: open } = take;
  useEffect(() => {
    if (!ready) return;
    setWaits(null);
    open(ready);
  }, [ready, open]);
  const building = !!waits && (!wanted || wanted.state === 'queued');
  const busy = go.isPending || building;
  const error = go.error ?? take.error;
  const stands = (x: (typeof packages)[number]) => (x.state === 'queued' ? w.building : x.state === 'ready' ? interpolate(w.ready, { date: slipDay({ locale, today: pack.today }, x.until ?? pack.today) }) : x.state === 'expired' ? w.old.stale : (w.old[x.problem ?? 'failed'] ?? w.old.failed));
  return (
    <Panel
      open
      onClose={onClose}
      title={w.title}
      foot={
        <>
          <Acts>
            <Go waiting={busy} onPress={() => go.mutate()}>
              {building ? w.building : go.isPending ? w.preparing : w.go}
            </Go>
          </Acts>
          {error ? <NotSaved asked="file" error={error} why={refused(error)} /> : null}
          {error instanceof ItemChanged && pack.actions.reopen ? (
            <Acts>
              <Act waiting={reopen.isPending} onPress={() => reopen.mutate(undefined, { onSuccess: ({ composed }) => { tell(composed ? told.reopened : told.reopenedAsItWas); onClose(); } })}>
                {w.reopen}
              </Act>
            </Acts>
          ) : null}
          {reopen.error ? <NotSaved error={reopen.error} why={refused(reopen.error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Asked title={w.what}>
          <Choices label={w.what} choices={(['pdf', 'docx', 'all'] as const).map((id) => ({ id, words: w.kinds[id], ...(id === 'all' ? { note: interpolate(w.allNote, { party: isolateName(locale, pack.party) }) } : {}) }))} chosen={what} onChoose={setWhat} />
        </Asked>
        <Asked title={w.language}>
          {languages.length > 1 ? <Choices label={w.language} choices={languages.map((l) => ({ id: l, words: w.languages[l] }))} chosen={language} onChoose={setLanguage} /> : <Words>{w.languages[language]}</Words>}
        </Asked>
        {what === 'all' && packages.length ? (
          <Asked title={w.made}>
            <Rows label={w.made}>
              {packages.map((x) => (
                <Row
                  key={x.id}
                  name={<>{w.languages[x.language]}</>}
                  plain
                  note={stands(x)}
                  end={
                    x.download ? (
                      <Act small said={`${w.go}: ${w.languages[x.language]}`} onPress={() => take.mutate(x.download!)}>
                        {w.go}
                      </Act>
                    ) : undefined
                  }
                />
              ))}
            </Rows>
          </Asked>
        ) : null}
        {what === 'all' ? lostOf(made) : null}
      </View>
    </Panel>
  );
}

/** An answer that came back on paper: signed, with its exceptions, or returned, with what should change. */
export function RecordPanel({ pack, steps, onClose }: PanelOf) {
  const { locale } = useLook();
  const all = closurePaperWords(locale);
  const w = all.record;
  const refused = usePackRefusal(pack.party);
  const tell = useTell();
  const from = pack.sentOn ?? pack.today;
  const { day, field } = useDay({ today: pack.today, from }, { label: w.on, early: interpolate(w.early, { date: slipDay({ locale, today: pack.today }, from) }), chosen: null });
  const [how, setHow] = useState<'signed' | 'returned' | null>(null);
  const [said, setSaid] = useState('');
  const { record } = steps;
  // What it lacks first is the panel's own question, so that isn't asked again beside the button.
  const choice = useId();
  const lacks = !how ? w.title : how === 'returned' && !said.trim() ? w.reasonFirst : day ? null : w.dayFirst;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <>
          <Acts>
            <Go waiting={record.isPending} notYet={lacks} whyAt={how ? undefined : choice} onPress={() => day && how && record.mutate({ signed: how === 'signed', on: day, reason: said.trim() || null }, { onSuccess: () => { tell(all.told.recorded); onClose(); } })}>
              {w.save}
            </Go>
          </Acts>
          {record.error ? <NotSaved error={record.error} why={refused(record.error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 26 }}>
        <View {...domProps({ id: choice })}>
          <Answers label={w.title} answers={[{ id: 'signed', words: w.signed }, { id: 'returned', words: w.returned }]} chosen={how} onAnswer={setHow} />
        </View>
        {how ? (
          <>
            <Field kind="lines" label={how === 'signed' ? w.exceptions : w.reason} {...(how === 'signed' ? { help: w.exceptionsHelp } : {})} value={said} onChange={(x) => setSaid(x.slice(0, 1000))} />
            <Asked title={w.on}>{field}</Asked>
          </>
        ) : null}
      </View>
    </Panel>
  );
}

export function CancelPanel({ pack, steps: { cancel }, onClose }: PanelOf) {
  const { cancel: w, told } = closurePaperWords(useLook().locale);
  const refused = usePackRefusal(pack.party);
  const tell = useTell();
  return <SurePanel {...w} waiting={cancel.isPending} error={cancel.error} why={refused(cancel.error)} onGo={() => cancel.mutate(undefined, { onSuccess: () => { tell(told.cancelled); onClose(); } })} onClose={onClose} />;
}
