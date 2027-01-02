import { useMemo } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { calendarDaysBetween } from '@almodeer/domain';
import { formatDate, interpolate, isolateName, pluralise, settingsPageWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Act, Acts, Choices, DayField, Field, Go, Loading, NotSaved, useLook, Words } from '../../kit';
import { Label } from '../../approach/Label';
import { dayIn, parseDay } from '../../lib/dates';
import { useSaving } from '../../lib/useSaving';
import { errorCode, useTRPC } from '../../lib/trpc';
import { FromChange, useSignedChange, type SignedChange } from '../../registers/scope/change/carry';
import { useWhatIfPlan } from '../../whatIf/data';
import { Card } from './Changing';
import { useProjectChanges, type Project } from './data';
import { landsOn } from './moves';
import type { One } from './useOne';

const SOMEONE = 'someone';

/** What it was opened for from elsewhere: the day a task was to have, or the signed change that gives another one. */
export interface AskedFor {
  day: string | null;
  change: string | null;
}

/**
 * A new date for the contract, by what both sides agreed: the date, who agreed for the client, and what was agreed and where.
 * It is kept as a decision, with the contract's own date in it, so it isn't undone with a press.
 */
export function AgreedChange({ project, one, asked }: { project: Project; one: One; asked: AskedFor }) {
  const { locale } = useLook();
  const { change, coming } = useSignedChange(asked.change, 'dates');
  const { title, note } = settingsPageWords(locale).agreed;
  if (coming)
    return (
      <Card place="agreed" name={title} note={note}>
        <Loading blocks={[{ kind: 'rows', count: 3 }]} />
      </Card>
    );
  return <Agreeing key={change?.id ?? asked.day ?? ''} project={project} one={one} day={change ? dayIn(change.words) : asked.day} change={change} />;
}

/** From a signed change, the day its words name and the words themselves are written already; who agreed for the client isn't in them, and is asked. */
function Agreeing({ project: { id, clientName, startsOn, finishesOn }, one, day: asked, change }: { project: Project; one: One; day: string | null; change: SignedChange | null }) {
  const { locale } = useLook();
  const { agreed: w, moves, changedElsewhere } = settingsPageWords(locale);
  const trpc = useTRPC();
  const changes = useProjectChanges();
  const { busy, error, save } = useSaving();
  const read = useQuery(trpc.projects.people.queryOptions({ projectId: id }));
  const people = read.data?.parties.filter((p) => p.kind === 'client').flatMap((p) => p.people) ?? [];
  const form = useForm('agreedChange', change || asked ? `${id} ${change?.id ?? asked}` : id, {
    typed: asked ? formatDate(locale, asked) : '',
    who: null as string | null,
    name: '',
    said: change ? `${change.says}: ${change.words}` : '',
  });
  const { typed, who, name, said } = form.written;
  const day = parseDay(typed);
  const wrong = day && day === finishesOn ? w.sameDate : day && startsOn && day < startsOn ? interpolate(w.beforeStart, { date: formatDate(locale, startsOn, 'long') }) : null;
  const named = !people.length || who === SOMEONE;
  const by = named ? (name.trim() ? { name: name.trim() } : null) : who ? { personId: who } : null;
  const code = errorCode(error) ?? '';
  const why = code === 'changedElsewhere' ? changedElsewhere : code === 'finished' || code === 'personNotFound' ? w.refused[code] : undefined;
  if (!clientName) {
    return (
      <Card place="agreed" name={w.title} note={w.noClient}>
        <Leave one={one} />
      </Card>
    );
  }
  const askWho = interpolate(w.who, { client: isolateName(locale, clientName) });
  return (
    <Card place="agreed" name={w.title} note={w.note}>
      <FromChange change={change} />
      <Brought of={form} />
      <DayField label={w.date} value={typed} onChange={(day) => form.set({ typed: day })} error={wrong} />
      {day && !wrong ? <Lands on={day} /> : null}
      <View>
        {read.isLoading ? <Loading blocks={[{ kind: 'rows', count: 2 }]} /> : null}
        {people.length ? (
          <>
            <Label>{askWho}</Label>
            <Choices
              label={askWho}
              choices={[...people.map((p) => ({ id: p.id, words: isolateName(locale, p.name), note: p.roleTitle ?? undefined })), { id: SOMEONE, words: w.someone }]}
              chosen={who}
              onChoose={(id) => form.set({ who: id })}
            />
          </>
        ) : null}
        {named && !read.isLoading ? (
          <View style={{ marginTop: people.length ? 14 : 0 }}>
            <Field label={people.length ? w.name : askWho} value={name} onChange={(words) => form.set({ name: words.slice(0, 200) })} />
          </View>
        ) : null}
      </View>
      <Field label={w.said} kind="lines" value={said} onChange={(words) => form.set({ said: words.slice(0, 2000) })} />
      {error ? <NotSaved error={error} why={why} /> : null}
      <Acts>
        <Go
          waiting={busy}
          notYet={day && !wrong && by && said.trim() ? null : w.needs}
          onPress={() =>
            save(async () => {
              await changes.agree({ finishesOn: day!, agreedBy: by!, said: said.trim(), ...(change ? { changeId: change.id } : {}), language: locale });
              form.letGo();
              one.made('finish', w.done);
            })
          }
        >
          {w.act}
        </Go>
        <Act onPress={one.leave} landing="agreed" leaves>
          {moves.leave}
        </Act>
      </Acts>
      <Acts>
        <Words as="note" tone="mute">
          {w.wrong}
        </Words>
        <Act small onPress={() => one.open('finish')} landing="finish" leaves>
          {w.correct}
        </Act>
      </Acts>
    </Card>
  );
}

function Leave({ one }: { one: One }) {
  const { locale } = useLook();
  return (
    <Act onPress={one.leave} landing="agreed" leaves>
      {settingsPageWords(locale).moves.leave}
    </Act>
  );
}

/** What the new date means for the forecast, which it doesn't move. */
function Lands({ on }: { on: string }) {
  const { locale } = useLook();
  const { agreed: w } = settingsPageWords(locale);
  const plan = useWhatIfPlan().data?.plan;
  const key = useMemo(() => (plan?.schedule.tasks.length ? landsOn(plan) : null), [plan]);
  if (!key) return null;
  const late = calendarDaysBetween(on, key.on);
  const words = { milestone: isolateName(locale, key.name), date: formatDate(locale, key.on, 'long') };
  return (
    <View role="status">
      <Words tone={late > 0 ? 'lateInk' : 'ink'}>{late > 0 ? pluralise(locale, w.lands.late, late, words) : interpolate(w.lands.kept, words)}</Words>
    </View>
  );
}
