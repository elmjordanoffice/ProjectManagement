/**
 * An approved closure pack for whoever holds its link (docs/ui/pages/paper.md, section 4), with no account: what is asked of them
 * and by when, or how it was answered, the pack to download and sign, and the sheet itself, whose files open one by one. Once the
 * project is archived nothing is asked. Its reader is told that openings are counted.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { closurePaperWords, formatDate, interpolate, isolateName, messages, personName, pluralise, type Locale } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Act, Acts, Go, NotSaved, Paper, useLook, Words } from '../../kit';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { useTRPCClient } from '../../lib/trpc';
import { Arriving } from '../../links/Arriving';
import { Gone, OtherLanguage } from '../../links/Gone';
import { Note } from '../../links/giving';
import { useOpenOnce } from '../../links/useOpenOnce';
import { useDocumentTitle } from '../../ui';
import { downloadProblem, whyNoFile } from './fileProblem';
import { packHref } from './Given';
import { PackSheet } from './PackSheet';

type Shown = Extract<AppRouterOutputs['closurePack']['openLink'], { available: true }>;

export function PackLink({ token }: { token: string }) {
  const client = useTRPCClient();
  const { locale } = useLook();
  const { data, failed, waits, again } = useOpenOnce(() => client.closurePack.openLink.mutate({ token }));
  const shown = data?.available ? data : null;
  useDocumentTitle(shown && messages(locale).closure.document.heading, data?.organisation);
  if (waits) return <Arriving />;
  if (!shown) return <Gone organisation={data?.organisation ?? null} failed={failed} onAgain={again} />;
  return <Handed token={token} shown={shown} />;
}

/** The pack's own file, by the key that one of its files can't have. */
const WHOLE = '';

function Handed({ token, shown }: { token: string; shown: Shown }) {
  const client = useTRPCClient();
  const { locale, layout } = useLook();
  const w = closurePaperWords(locale).open;
  const language = (shown.documents.find((d) => d.language === locale) ?? shown.documents[0]!).language as Locale;
  const [failed, setFailed] = useState<Record<string, unknown>>({});
  // An address holds for five minutes and the page stays open longer, so each press asks for a new one.
  const take = useMutation({
    meta: asksForFile,
    mutationFn: async (item: string) => {
      const file = await client.closurePack.linkFile.mutate({ token, language, item: item === WHOLE ? null : item });
      if (!file) return false;
      await openFileLink(file.url);
      return true;
    },
    onMutate: (item) => setFailed(({ [item]: _again, ...rest }) => rest),
    onError: (error, item) => setFailed((was) => ({ ...was, [item]: error })),
  });
  // The link stopped opening while its page was open.
  if (take.data === false) return <Gone organisation={shown.organisation} failed={false} onAgain={() => undefined} />;
  const phone = layout === 'phone';
  const files = shown.items.length;
  const { answer, archived } = shown;
  const date = (day: string) => formatDate(locale, day, 'long');
  const waits = take.isPending && take.variables === WHOLE;
  const download = (
    <Go wide={phone} waiting={waits} landing="download" onPress={() => take.mutate(WHOLE)}>
      {waits ? closurePaperWords(locale).download.preparing : w.go}
    </Go>
  );
  const sender = shown.sheet.manager?.name ?? shown.approvedBy;
  const problem = WHOLE in failed ? <NotSaved asked="file" error={failed[WHOLE]} why={whyNoFile(locale, failed[WHOLE], shown.organisation)} /> : null;
  return (
    <Paper
      alone
      name={messages(language).closure.document.heading}
      language={language}
      end={<OtherLanguage />}
      follows
      aside={
        <View>
          <Words as="name" weight="600" heading={2}>
            {answer ? interpolate(w.answered[answer.outcome], { party: isolateName(locale, shown.party), date: date(answer.on) }) : archived ? w.archived.title : interpolate(shown.sheet.answerBy < shown.today ? w.was : w.title, { date: date(shown.sheet.answerBy) })}
          </Words>
          {answer?.outcome === 'signed' ? null : <Words style={{ marginTop: 6 }}>{interpolate(archived ? w.archived[answer ? 'returned' : 'unanswered'] : answer ? w.another : w.how, { name: personName(locale, sender) })}</Words>}
          <View style={{ marginTop: 16, gap: 10 }}>
            {phone ? null : <Acts>{download}</Acts>}
            {problem}
            {files ? <Note>{pluralise(locale, w.files, files)}</Note> : null}
            <Note>{interpolate(w.until, { date: date(shown.expiresOn) })}</Note>
          </View>
          {answer || archived ? null : (
            <View style={{ marginTop: 14 }}>
              <Acts>
                <Act href={`/sign-in?next=${encodeURIComponent(packHref(shown.id))}`}>{w.sign}</Act>
              </Acts>
            </View>
          )}
        </View>
      }
      foot={phone ? download : undefined}
      below={<Note>{interpolate(w.counted, { organisation: isolateName(locale, shown.organisation) })}</Note>}
    >
      <PackSheet
        sheet={shown.sheet}
        logo={shown.logo}
        covers={shown.covers}
        language={language}
        letter={shown.documents.find((d) => d.language === language)?.letter.sentences.map((s) => s.text) ?? []}
        answer={answer}
        asks={!archived}
        approval={{ by: shown.approvedBy, on: shown.approvedOn }}
        file={(item) => {
          const held = shown.items.find((i) => i.record === item.id);
          return held ? { to: { onPress: () => take.mutate(held.id) }, waits: held.id in failed ? downloadProblem(locale, failed[held.id], shown.organisation) : null } : { to: null, waits: interpolate(w.gone, { organisation: isolateName(locale, shown.organisation) }) };
        }}
      />
    </Paper>
  );
}
