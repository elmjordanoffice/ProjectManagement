/**
 * What the pack says to whoever it was handed to: one question while it waits for them, and what they answered since. What they
 * type under Exceptions stands on the certificate as they type it.
 */
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { closurePaperWords, interpolate, isolateName, personName, pluralise, slipDay, type Locale } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import type { Form } from '../../drafts/useDraft';
import { Act, Acts, Answers, Field, Go, NotSaved, useLanding, useLook, useTell, Words } from '../../kit';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { useTRPCClient } from '../../lib/trpc';
import { Block, Note } from '../../links/giving';
import { useSession } from '../../state/session';
import { useClosureRefresh, type SharedPack } from '../data';
import { usePackRefusal } from '../refusals';

export interface Typed {
  choice: 'accept' | 'return' | null;
  exceptions: string;
  reason: string;
}

/** The most that is kept of an exception, or of what should change. */
const MOST = 1000;

interface AnsweringProps {
  pack: SharedPack;
  language: Locale;
  /** What is typed under each answer, and which of them was chosen. */
  form: Form<Typed>;
}

export function Answering(props: AnsweringProps) {
  const { pack } = props;
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const w = words.answer;
  const { today, answer } = pack;
  const date = (day: string) => slipDay({ locale, today }, day);
  if (pack.canAnswer) return <Ask {...props} />;
  if (!answer)
    return (
      <Block first title={pack.isParty ? interpolate(pack.answerBy < today ? words.open.was : words.open.title, { date: date(pack.answerBy) }) : interpolate(words.has.title, { party: isolateName(locale, pack.party) })}>
        <Note>{pack.isParty && pack.archived ? w.archived : interpolate(w.waits, { party: isolateName(locale, pack.party), date: date(pack.answerBy) })}</Note>
        <Download {...props} />
      </Block>
    );
  const mine = pack.isParty && answer.via === 'app' && answer.by === pack.me?.name;
  const said = answer.reason ? isolateName(locale, answer.reason) : '';
  const day = date(answer.on);
  const sender = pack.sheet.manager?.name;
  if (answer.outcome !== 'signed')
    return (
      <Block first title={mine ? w.returned : w.theyReturned} place="answered">
        <Note>{interpolate(w.returnedOn, { date: day, what: said })}</Note>
        {pack.isParty ? (
          <View style={{ marginTop: 10 }}>
            <Note>{w.next}</Note>
          </View>
        ) : null}
        <Download {...props} />
      </Block>
    );
  return (
    <Block first title={mine ? w.accepted : answer.via === 'app' ? w.theyAccepted : w.signed} place="answered">
      <Note>{said ? interpolate(w.acceptedWith, { date: day, what: said }) : interpolate(w.acceptedOn, { date: day })}</Note>
      {mine && sender ? (
        <View style={{ marginTop: 10 }}>
          <Note>{interpolate(w.onCertificate, { name: personName(locale, sender) })}</Note>
        </View>
      ) : null}
      <Download signed {...props} />
    </Block>
  );
}

/** One question, two answers of the same weight, and what each of them needs. */
function Ask({ pack, language, form }: AnsweringProps) {
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const w = words.answer;
  const client = useTRPCClient();
  const refresh = useClosureRefresh();
  const refused = usePackRefusal(pack.party);
  const { project } = useSession();
  const tell = useTell();
  const land = useLanding();
  const { choice, exceptions, reason } = form.written;
  const accepts = choice === 'accept';
  const said = (accepts ? exceptions : reason).trim();
  const answer = useMutation({
    meta: { saysWhy: true },
    mutationFn: () => client.closurePack.answer.mutate({ projectId: project!.id, id: pack.id, accept: accepts, reason: said || null }),
    onSuccess: async () => {
      await refresh();
      tell(accepts ? words.told.accepted : words.told.returned);
      land('answered');
    },
  });
  const send = () => void answer.mutateAsync().then(form.letGo, () => undefined);
  const date = slipDay({ locale, today: pack.today }, pack.answerBy);
  const sender = pack.sheet.manager?.name;
  const lost = pack.items.filter((i) => i.state !== 'ready').length;
  const failed = answer.error ? <NotSaved error={answer.error} why={refused(answer.error)} /> : null;
  return (
    <View testID="pack-question">
      <Words as="name" weight="600" heading={2} landing>
        {w.ask}
      </Words>
      <Note>{interpolate(pack.answerBy < pack.today ? w.was : w.by, { date })}</Note>
      {lost ? (
        <View style={{ marginTop: 8 }}>
          <Note ink>{pluralise(locale, w.lacks, lost, { organisation: isolateName(locale, pack.organisation) })}</Note>
        </View>
      ) : null}
      <View style={{ marginTop: 16 }}>
        <Answers
          label={w.label}
          answers={[
            { id: 'accept', words: w.accept },
            { id: 'return', words: w.return },
          ]}
          chosen={choice}
          onAnswer={(next) => form.set({ choice: next })}
        />
      </View>
      <Brought of={form} sends />
      {accepts ? (
        <View style={{ marginTop: 18, gap: 16 }}>
          <Note>{w.signs}</Note>
          <Field kind="lines" label={w.exceptions} value={exceptions} onChange={(x) => form.set({ exceptions: x.slice(0, MOST) })} />
          <Acts>
            <Go waiting={answer.isPending} landing="answer" onPress={send}>
              {w.acceptGo}
            </Go>
          </Acts>
          {failed}
          <Note>{w.acceptSaid}</Note>
        </View>
      ) : choice === 'return' ? (
        <View style={{ marginTop: 18, gap: 16 }}>
          <Field kind="lines" focused label={w.reason} help={sender ? interpolate(w.reasonHelp, { name: personName(locale, sender) }) : w.reasonHelpAnyone} value={reason} onChange={(x) => form.set({ reason: x.slice(0, MOST) })} />
          <Acts>
            <Go waiting={answer.isPending} landing="answer" notYet={said ? null : w.reasonFirst} onPress={send}>
              {w.returnGo}
            </Go>
          </Acts>
          {failed}
        </View>
      ) : null}
      <Download pack={pack} language={language} />
    </View>
  );
}

/** The pack as its PDF, in the language that is being read. */
function Download({ pack, language, signed = false }: { pack: SharedPack; language: Locale; signed?: boolean }) {
  const { locale } = useLook();
  const words = closurePaperWords(locale);
  const file = pack.files.find((f) => f.language === language) ?? pack.files[0];
  const take = useMutation({ meta: asksForFile, mutationFn: openFileLink });
  if (!file) return null;
  return (
    <View style={{ marginTop: 14 }}>
      <Acts>
        <Act waiting={take.isPending} landing="download" onPress={() => take.mutate(file.url)}>
          {take.isPending ? words.download.preparing : signed ? words.answer.downloadSigned : words.answer.download}
        </Act>
      </Acts>
      {take.error ? <NotSaved error={take.error} what={words.download.didnt} /> : null}
    </View>
  );
}
