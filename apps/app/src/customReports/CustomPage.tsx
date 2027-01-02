/**
 * A report of one's own (docs/reports-and-sponsor.md sections 3 and 12.11): the project's managers ask for it in words, or
 * choose what it counts, read what it says and keep it. Everyone on our side opens the kept ones, each run again under their
 * own access. "What did we tell Qamar in March?" lists what was sent, and to whom (section 12.10).
 */
import { useEffect, useId, useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import type { ReportQueryDraft } from '@almodeer/domain';
import { interpolate, isolateName, keptDroppedText, personName, type RefusalForWords } from '@almodeer/i18n';
import { Act, Acts, BackTo, Field, Go, Loading, NotLoaded, NotSaved, PageHead, Panel, Row, Rows, Second, Tile, TileActs, TilePage, useLook, useTell, useInFrame, Words } from '../kit';
import { whyRefused } from '../lib/readErrorText';
import { useTRPCClient } from '../lib/trpc';
import { REPORTS_PAGE } from '../reports/page/hrefs';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { savedReportHref, useAnswer, useCatalogue, useReadsCustomReports, useRefreshSaved, useRun, useSaved } from './data';
import { QueryForm } from './QueryForm';
import { Refusal, ResultView } from './ResultView';
import { describeQuery, namesOf, type Catalogue } from './words';

const NBSP = '\u00a0';

export function CustomPage() {
  const { m } = useLook();
  const c = m.customReports;
  const reads = useReadsCustomReports();
  const catalogue = useCatalogue();
  const back = { words: m.reports.page.title, href: REPORTS_PAGE };
  useInFrame({ name: c.title, back });
  const manages = catalogue.data?.canManage ?? false;
  return (
    <TilePage head={<PageHead title={c.title} line={!reads ? c.notYours : catalogue.data ? (manages ? c.intro : c.introReader) : undefined} back={<BackTo {...back} />} />}>
      {!reads ? null : catalogue.data ? (
        <>
          {manages ? <Builder catalogue={catalogue.data} /> : null}
          <Kept manages={manages} />
        </>
      ) : (
        <Tile size="full">{catalogue.error ? <NotLoaded error={catalogue.error} onRetry={() => void catalogue.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />}</Tile>
      )}
    </TilePage>
  );
}

/** Asking in words, or choosing what it counts; then what it says, with the way to keep it. */
function Builder({ catalogue }: { catalogue: Catalogue }) {
  const { locale, m } = useLook();
  const c = m.customReports;
  const client = useTRPCClient();
  const { project } = useSession();
  const [request, setRequest] = useState('');
  const why = useId();
  /** The words that the shown report was asked in: they are kept with it after the field changes. */
  const [asked, setAsked] = useState<string | null>(null);
  const [askId, setAskId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReportQueryDraft | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [open, setOpen] = useState<'form' | 'keep' | null>(null);
  const shut = useShut(open, setOpen);
  const answer = useAnswer(askId);
  const run = useRun(draft);
  const answered = answer.data?.state === 'answered' ? answer.data : null;
  // What Deputy chose becomes the report shown, and the step it came from is kept with it.
  useEffect(() => {
    if (!answered) return;
    setDraft(answered.draft);
    setActionId(answered.draft ? answered.actionId : null);
  }, [answered]);
  const ask = useMutation({
    mutationFn: (words: string) => client.customReports.ask.mutate({ projectId: project!.id, request: words }),
    onSuccess: (r, words) => {
      setAsked(words);
      setDraft(null);
      setActionId(null);
      setAskId(r.askId);
    },
    meta: { saysWhy: true },
  });
  const waits = askId !== null && (!answer.data || answer.data.state === 'working');
  const working = ask.isPending || (waits && !answer.isError);
  const failed = !working && (answer.data?.state === 'failed' || !!ask.error);
  // The question was taken, and what became of it couldn't be read.
  const lost = waits && !working && !failed;
  const words = request.trim();
  const send = () => words && !working && ask.mutate(words);
  const choose = () => setOpen('form');
  const refused = answered && !answered.draft && !working;
  // What came back has the way to change what it counts, so the question above it doesn't offer the same again.
  const changes = !!refused || (!!draft && !working && !!run.data);

  return (
    <>
      <Tile size="full" name={catalogue.deputy ? c.ask.title : c.ask.choose} under={catalogue.deputy ? c.ask.hint : c.ask.deputyOff}>
        {catalogue.deputy ? (
          <>
            <Field label={c.ask.label} unlabelled placeholder={c.ask.placeholder} value={request} onChange={(text) => setRequest(text.slice(0, catalogue.questionLimit))} onSubmit={send} />
            {/* The line keeps its place once something is written, so no button moves under the pointer. */}
            <Words as="note" tone="mute" id={why} style={{ marginTop: 6 }}>
              {words ? NBSP : c.ask.needsWords}
            </Words>
          </>
        ) : null}
        <TileActs>
          {catalogue.deputy ? (
            <>
              <Go waiting={working} notYet={words ? null : c.ask.needsWords} whyAt={why} onPress={send}>
                {c.ask.button}
              </Go>
              {changes ? null : <Second onPress={choose}>{c.ask.choose}</Second>}
            </>
          ) : (
            <Go onPress={choose}>{changes ? c.form.change : c.ask.choose}</Go>
          )}
        </TileActs>
        {working ? (
          <View role="status" style={{ marginTop: 12 }}>
            <Words tone="mute">{c.ask.working}</Words>
          </View>
        ) : failed ? (
          <View role="alert" style={{ marginTop: 12 }}>
            <Words>{whyRefused(m, ask.error) ?? c.ask.failed}</Words>
          </View>
        ) : lost ? (
          <NotLoaded error={answer.error} onRetry={() => void answer.refetch()} />
        ) : null}
      </Tile>
      {refused ? <Refusal refusals={answered.refusals as RefusalForWords[]} outdated={false} onChange={choose} /> : null}
      {draft && !working ? (
        run.data ? (
          <ResultView
            outcome={run.data}
            query={draft}
            notes={answered?.dropped ? [keptDroppedText(locale, answered.kept, answered.dropped)] : []}
            demo={answered?.handWritten}
            acts={
              <>
                {run.data.ok ? <Second onPress={() => setOpen('keep')}>{c.save.button}</Second> : null}
                {catalogue.deputy ? <Act onPress={choose}>{c.form.change}</Act> : null}
              </>
            }
            onChange={catalogue.deputy ? choose : undefined}
          />
        ) : (
          <Tile size="full">{run.error ? <NotLoaded error={run.error} onRetry={() => void run.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />}</Tile>
        )
      ) : null}
      {open === 'form' ? (
        <QueryForm
          onClose={shut}
          catalogue={catalogue}
          initial={draft}
          onRun={(next) => {
            setDraft(next);
            setActionId(null);
            setAskId(null);
            setAsked(null);
          }}
        />
      ) : null}
      {open === 'keep' && draft ? <Keep onClose={shut} suggested={asked ?? describeQuery({ m, locale }, draft, namesOf(catalogue), null)} request={asked} draft={draft} actionId={actionId} /> : null}
    </>
  );
}

/** Keeping the report shown, under a name; it then opens for everyone on our side. */
function Keep({ onClose, suggested, request, draft, actionId }: { onClose: () => void; suggested: string; request: string | null; draft: ReportQueryDraft; actionId: string | null }) {
  const { m } = useLook();
  const s = m.customReports.save;
  const client = useTRPCClient();
  const { project } = useSession();
  const refresh = useRefreshSaved();
  const tell = useTell();
  const [name, setName] = useState(suggested.slice(0, 200));
  const save = useMutation({
    mutationFn: () => client.customReports.save.mutate({ projectId: project!.id, name: name.trim(), request, query: draft, actionId }),
    onSuccess: async () => {
      await refresh();
      tell(s.saved);
      onClose();
    },
    meta: { saysWhy: true },
  });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={s.title}
      foot={
        <>
          <Acts>
            <Go waiting={save.isPending} notYet={name.trim() ? null : s.needsName} onPress={() => save.mutate()}>
              {s.button}
            </Go>
          </Acts>
          {save.error ? <NotSaved error={save.error} /> : null}
        </>
      }
    >
      <Field focused label={s.name} value={name} onChange={(text) => setName(text.slice(0, 200))} onSubmit={() => name.trim() && save.mutate()} />
    </Panel>
  );
}

function Kept({ manages }: { manages: boolean }) {
  const { locale, m } = useLook();
  const c = m.customReports.saved;
  const saved = useSaved();
  const list = saved.data?.reports;
  return (
    <Tile size="full" name={c.title} under={list?.length ? c.runs : undefined}>
      {saved.error && !list ? (
        <NotLoaded error={saved.error} onRetry={() => void saved.refetch()} />
      ) : !list ? (
        <Loading blocks={[{ kind: 'rows', count: 2 }]} />
      ) : list.length ? (
        <Rows label={c.title}>
          {list.map((r) => (
            <Row key={r.id} name={r.name} note={[r.request && r.request !== r.name ? interpolate(c.askedAs, { request: isolateName(locale, r.request) }) : null, interpolate(c.by, { name: personName(locale, r.owner) })].filter(Boolean).join('. ')} open={{ href: savedReportHref(r.id) }} caret />
          ))}
        </Rows>
      ) : (
        <Words tone="mute" style={{ marginTop: 6 }}>
          {manages ? c.none : c.noneReader}
        </Words>
      )}
    </Tile>
  );
}
