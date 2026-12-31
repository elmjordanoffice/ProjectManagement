/**
 * The points a contract leaves open, each a question with the answers its own clauses give (docs/ui/pages/roles.md section
 * 17). An answer joins the project's sources and can't be taken back, so choosing one shows what it does and a second press
 * records it. One that was answered keeps its place until the page is left.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { contractPageWords, interpolate, ofHundred, questionWords, type QuestionAnswer } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, Answers, Field, Go, NotSaved, Panel, Second, useLook, usePage, useTell, Words } from '../kit';
import { errorCode, useTRPC } from '../lib/trpc';
import { answering, NO_WORDS, type AskedQuestion } from '../matters/questions';
import { PAGE_HREF } from '../shell/nav';
import { useSession } from '../state/session';
import { AskOne } from './AskOne';
import { Clause, type ClauseAt } from './clauses';
import type { ContractData, ContractShare, FactClauses } from './useContract';
import { useRefreshContract } from './useContract';

interface Settled {
  asked: AskedQuestion;
  /** Its place among the points when it was answered. */
  at: number;
  words: string;
  /** It was asked, and there is no answer yet: the point stays open. */
  open: boolean;
}

export interface Answered {
  /** The open points with those settled on this visit, each where it stood. */
  points: { asked: AskedQuestion; settled: Settled | null }[];
  answer: (asked: AskedQuestion, given: { words: string; on?: string | undefined; open?: boolean | undefined; fromClient: boolean; /** Called once the server has it. */ sent?: (() => void) | undefined }) => void;
  saving: string | null;
  failed: { key: string; error: unknown } | null;
}

/** Records answers, and keeps what was settled in its place while the page is open. */
export function useAnswering(asked: readonly AskedQuestion[]): Answered {
  const trpc = useTRPC();
  const { project } = useSession();
  const refresh = useRefreshContract();
  const [kept, setKept] = useState<Record<string, Settled>>({});
  const [failed, setFailed] = useState<Answered['failed']>(null);
  const { locale } = useLook();
  const tell = useTell();
  const save = useMutation(trpc.matters.answer.mutationOptions());
  const points = asked.filter((a) => !a.of.findings.some((f) => Object.values(kept).some((k) => k.asked.key !== a.key && k.asked.of.findings.some((x) => x.id === f.id)))).map((a): Answered['points'][number] => ({ asked: a, settled: kept[a.key] ?? null }));
  for (const settled of Object.values(kept).sort((a, b) => a.at - b.at)) {
    if (!points.some((p) => p.asked.key === settled.asked.key)) points.splice(settled.at, 0, { asked: settled.asked, settled });
  }
  return {
    points,
    saving: save.isPending && save.variables ? save.variables.key : null,
    failed,
    answer: (one, { words, sent, ...given }) => {
      setFailed(null);
      const at = points.findIndex((p) => p.asked.key === one.key);
      const asked = save.mutateAsync(answering(project!.id, one, { answer: words, ...given }), {
        onSuccess: async () => {
          setKept((was) => ({ ...was, [one.key]: { asked: one, at, words, open: given.open ?? false } }));
          tell(given.open ? questionWords(locale).notYetRecorded : questionWords(locale).recorded);
          await refresh();
        },
        onError: (error) => setFailed({ key: one.key, error }),
      });
      void asked.then(sent, () => undefined);
    },
  };
}

/** What a point stands on: the fact that makes it matter, with its clause. */
function Stands({ asked, share, clauses }: { asked: AskedQuestion; share: ContractShare | undefined; clauses: FactClauses }) {
  const { locale } = useLook();
  const w = questionWords(locale);
  const { says, of, by } = asked;
  const quoted: ClauseAt | null = of.quotes[0] ?? null;
  if (by === 'date') {
    return (
      <View style={{ gap: 2 }}>
        {says.about ? (
          <Words as="note" tone="mute" record>
            {says.about}
          </Words>
        ) : null}
        {share?.percentage ? (
          <Words as="note" tone="mute">
            {interpolate(w.why.rests, { percent: ofHundred(locale, share.percentage) }).replace(/\.$/, '')}
            <Clause at={clauses(share.id, share.clause)} />
          </Words>
        ) : null}
      </View>
    );
  }
  if (!says.why) return null;
  return says.record ? (
    <View style={{ gap: 2 }}>
      <Words as="note" tone="mute" record="whole">
        {says.why}
      </Words>
      {quoted ? (
        <Words as="note" tone="mute">
          {of.quotes.map((q, i) => (
            <Clause key={q.passageId} at={q} first={i === 0} after={i < of.quotes.length - 1 ? ',' : undefined} />
          ))}
        </Words>
      ) : null}
    </View>
  ) : (
    <Words as="note" tone="mute">
      {says.why.replace(/\.$/, '')}
      {by === 'file' ? <Clause at={quoted} /> : null}
    </Words>
  );
}

/** The ways to answer one point: what its clauses give, or its file, or the person's own words. Once it is answered, what was said. */
export function AnswerWays({ point, of, readOnly, small = false, beside }: {
  point: Answered['points'][number];
  of: Answered;
  readOnly: boolean;
  /** Beside a paper, where the clauses are in sight already: the answers alone, on small buttons. */
  small?: boolean;
  /** What stands on the answers' own line, after them. */
  beside?: ReactNode;
}) {
  const { locale } = useLook();
  const w = questionWords(locale);
  const { asked, settled } = point;
  const [picked, setPicked] = useState<QuestionAnswer | null>(null);
  const [writing, setWriting] = useState(false);
  const saving = of.saving === asked.key;
  const failed = of.failed?.key === asked.key ? of.failed.error : null;
  const place = `point:${asked.key}`;
  const record = (given: Parameters<Answered['answer']>[1]) => of.answer(asked, given);
  const choose = (id: string) => setPicked(picked?.id === id ? null : (asked.answers.find((a) => a.id === id) ?? null));

  let ways: ReactNode;
  if (settled) {
    ways = (
      <Words weight="600" landing>
        {settled.open ? w.notYetRecorded : settled.words}
        {settled.open ? null : (
          <Words as="note" weight="400" tone="mute">
            {` ${w.recorded}`}
          </Words>
        )}
      </Words>
    );
  } else if (readOnly) {
    ways = null;
  } else if (asked.answers.length) {
    ways = (
      <View style={{ gap: 10 }}>
        {small ? (
          <View role="group" aria-label={asked.says.title} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8 }}>
            {asked.answers.map((a) => (
              <Second key={a.id} small on={picked?.id === a.id} onPress={() => choose(a.id)}>
                {a.words}
              </Second>
            ))}
            {beside}
          </View>
        ) : (
          <Answers
            label={asked.says.title}
            answers={asked.answers.map((a) => ({ id: a.id, words: a.words, ...(a.clause ? { does: a.clause } : {}) }))}
            chosen={picked?.id ?? null}
            onAnswer={choose}
          />
        )}
        {picked ? (
          <View style={{ gap: 8 }}>
            <Words as="note" tone="mute">
              {picked.does}
            </Words>
            <Acts>
              <Second small={small} waiting={saving} landing={place} onPress={() => record({ words: picked.records, on: picked.on, open: picked.open, fromClient: false })}>
                {w.record}
              </Second>
            </Acts>
          </View>
        ) : null}
      </View>
    );
  } else {
    ways = (
      <Acts>
        {asked.by === 'file' ? (
          <Second small={small} href={`${PAGE_HREF.documents}?${new URLSearchParams({ add: asked.words.file ?? '1' })}`} said={`${w.addFile}: ${asked.says.short}`}>
            {w.addFile}
          </Second>
        ) : (
          <Second small={small} onPress={() => setWriting(true)} landing={place} said={`${w.write}: ${asked.says.title}`}>
            {w.write}
          </Second>
        )}
        {beside}
      </Acts>
    );
  }
  return (
    <>
      {ways}
      {failed ? <NotSaved error={failed} why={errorCode(failed) === 'changedElsewhere' ? contractPageWords(locale).answeredElsewhere : undefined} /> : null}
      {/* Recorded, it is done with: the point says the answer in its place. */}
      {writing && !settled ? <WriteAnswer asked={asked} saving={saving} failed={failed} onClose={() => setWriting(false)} onRecord={(words, fromClient, sent) => record({ words, fromClient, sent })} /> : null}
    </>
  );
}

/** One point: its question, and beside it the ways to answer it. */
export function Point({ point, of, data, clauses, readOnly, last, level = 2 }: { point: Answered['points'][number]; of: Answered; data: ContractData; clauses: FactClauses; readOnly: boolean; last: boolean; /** Its question's place among the page's headings. */ level?: 2 | 3 }) {
  const { c } = useLook();
  const { wide } = usePage();
  const { asked, settled } = point;
  const share = asked.of.dated ? data.view.shares.find((s) => s.taskId === asked.of.dated!.taskId) : undefined;
  return (
    <View
      role="group"
      aria-label={asked.says.title}
      style={{ flexDirection: wide ? 'row' : 'column', columnGap: 32, rowGap: 14, paddingVertical: 16, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.hair, alignItems: wide ? 'center' : 'stretch' }}
    >
      <View style={wide ? { flex: 41, minWidth: 0 } : null}>
        {asked.says.record ? (
          <Words as="name" heading={level} landing tone={settled ? 'mute' : 'ink'} record="whole">
            {asked.says.title}
          </Words>
        ) : (
          <Words as="name" heading={level} landing tone={settled ? 'mute' : 'ink'}>
            {asked.says.title}
          </Words>
        )}
        {settled && !settled.open ? null : <Stands asked={asked} share={share} clauses={clauses} />}
      </View>
      <View style={wide ? { flex: 56, minWidth: 0 } : null}>
        {/* A file that isn't here is asked of the client as often as it is found. */}
        <AnswerWays point={point} of={of} readOnly={readOnly} beside={asked.by === 'file' && !settled ? <AskOne asked={asked} data={data} /> : undefined} />
      </View>
    </View>
  );
}

/** An answer in the person's own words, or the client's. */
export function WriteAnswer({ asked, saving, failed, onClose, onRecord }: { asked: AskedQuestion; saving: boolean; failed: unknown; onClose: () => void; onRecord: (words: string, fromClient: boolean, sent: () => void) => void }) {
  const { locale } = useLook();
  const w = questionWords(locale);
  const form = useForm('clientAnswer', asked.key, NO_WORDS);
  const { words, from } = form.written;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.write}
      foot={
        <>
          {failed ? <NotSaved error={failed} /> : null}
          <Acts>
            <Go waiting={saving} notYet={words.trim() && from ? null : w.needs} onPress={() => onRecord(words.trim(), from === 'client', form.letGo)}>
              {w.record}
            </Go>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Words record="whole" weight="600">
          {asked.says.title}
        </Words>
        <Brought of={form} />
        <Field label={w.field} help={w.fieldHelp} kind="lines" value={words} onChange={(next) => form.set({ words: next })} focused />
        <View style={{ gap: 8 }}>
          <Words as="note" weight="600">
            {w.fromClient.label}
          </Words>
          <Answers
            label={w.fromClient.label}
            answers={[
              { id: 'client', words: w.fromClient.client },
              { id: 'us', words: w.fromClient.us },
            ]}
            chosen={from}
            onAnswer={(next) => form.set({ from: next })}
          />
        </View>
      </View>
    </Panel>
  );
}

/** What was settled, once nothing is open: each point on one line. */
export function SettledPoints({ rows }: { rows: readonly { id: string; /** What it was, by its short name. */ name: string; answer: string; end: string | null; change: (() => void) | null }[] }) {
  const { c, locale, layout } = useLook();
  const w = contractPageWords(locale);
  return (
    <View role="list" aria-label={w.settled} style={{ marginTop: layout === 'phone' ? 10 : 18 }}>
      {rows.map((row, i) => (
        <View key={row.id} role="listitem" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 16, rowGap: 2, paddingVertical: 11, borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderBottomColor: c.hair }}>
          {/* Each is a record in its own language, so each reads in its own direction. */}
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240, flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 }}>
            <Words weight="600" record="whole" balance={false} style={{ flexShrink: 1 }}>
              {row.name}
            </Words>
            <Words record="whole" balance={false} style={{ flexShrink: 1 }}>
              {row.answer}
            </Words>
          </View>
          {row.end ? (
            <Words as="note" tone="mute">
              {row.end}
            </Words>
          ) : null}
          {row.change ? (
            <View style={{ marginVertical: -12 }}>
              <Act small onPress={row.change} said={`${w.change}: ${row.name}`}>
                {w.change}
              </Act>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}
