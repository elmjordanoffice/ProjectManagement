/**
 * An approved report for whoever holds its link (docs/ui/pages/paper.md, section 2), with no account: the sheet that was
 * approved, its other language and its file, and nothing else of the project. Its reader is told that openings are counted.
 */
import { useMutation } from '@tanstack/react-query';
import { formatDate, interpolate, isolateName, personName, reportPaperWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useLook } from '../../kit/look';
import { Paper } from '../../kit/Paper';
import { Act } from '../../kit/parts/Buttons';
import { NotSaved } from '../../kit/parts/States';
import { Words } from '../../kit/Words';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { useTRPCClient } from '../../lib/trpc';
import { Arriving } from '../../links/Arriving';
import { Gone, OtherLanguage } from '../../links/Gone';
import { useOpenOnce } from '../../links/useOpenOnce';
import { useDocumentTitle } from '../../ui/web';
import { sheetOfLink } from './parts';
import { ReportSheet, toOf } from './ReportSheet';

type Shown = Extract<AppRouterOutputs['liveLink']['open'], { available: true }>;

export function LivePage({ token }: { token: string }) {
  const client = useTRPCClient();
  const { locale } = useLook();
  const { data, failed, waits, again } = useOpenOnce(() => client.liveLink.open.mutate({ token }));
  const shown = data?.available ? data : null;
  const version = shown && (shown.versions.find((v) => v.language === locale) ?? shown.versions[0]);
  useDocumentTitle(version?.title, data?.organisation);
  if (waits) return <Arriving />;
  if (!shown || !version) return <Gone organisation={data?.organisation ?? null} failed={failed} onAgain={again} />;
  return <Report token={token} shown={shown} version={version} />;
}

function Report({ token, shown, version }: { token: string; shown: Shown; version: Shown['versions'][number] }) {
  const client = useTRPCClient();
  const { locale } = useLook();
  const w = reportPaperWords(locale);
  const { language } = version;
  const take = useMutation({
    meta: asksForFile,
    mutationFn: async () => {
      const file = await client.liveLink.file.mutate({ token, language });
      if (!file) return false;
      await openFileLink(file.url);
      return true;
    },
  });
  // The link stopped opening while its page was open.
  if (take.data === false) return <Gone organisation={shown.organisation} failed={false} onAgain={() => undefined} />;
  return (
    <Paper
      alone
      name={version.title}
      language={language}
      end={
        <>
          <Act waiting={take.isPending} onPress={() => take.mutate()}>
            {take.isPending ? w.download.preparing : w.menu.download}
          </Act>
          <OtherLanguage />
        </>
      }
      above={take.error ? <NotSaved error={take.error} why={w.download.failed} /> : undefined}
      below={
        <Words as="note" tone="mute">
          {interpolate(w.open.counted, { organisation: isolateName(locale, shown.organisation) })}
        </Words>
      }
    >
      <ReportSheet
        sheet={sheetOfLink(version)}
        from={shown.organisation}
        logo={shown.logo}
        project={shown.project}
        to={toOf(language, shown)}
        foot={interpolate(reportPaperWords(language).sheet.approved, { name: personName(language, shown.approvedBy), date: formatDate(language, shown.approvedOn, 'long') })}
      />
    </Paper>
  );
}
