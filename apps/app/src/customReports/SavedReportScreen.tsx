/**
 * A report that was kept (docs/reports-and-sponsor.md section 12.11, step 6): run again each time it is opened, under the
 * reader's own access. It says the words it was asked in. The project manager and co-manager rename and remove it.
 */
import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { interpolate, isolateName } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Act, Acts, BackTo, Field, Go, Loading, NotLoaded, NotSaved, NotShared, PageHead, Panel, Second, Tile, TilePage, useLook, useTell, useTilesInFrame, Words } from '../kit';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { PaperMore } from '../kit/sheet';
import { useWrittenOver } from '../registers/Stands';
import { CUSTOM_PAGE } from '../reports/page/hrefs';
import { useGoOn, useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { useOpened, useRefreshSaved, type OpenedReport } from './data';
import { Refusal, ResultView } from './ResultView';

export default function SavedReportScreen() {
  const { locale, m } = useLook();
  const c = m.customReports.saved;
  const { id } = useLocalSearchParams<{ id: string }>();
  const opened = useOpened(id ?? '');
  const [open, setOpen] = useState<'rename' | 'remove' | null>(null);
  const shut = useShut(open, setOpen);
  // Once it is removed there is nothing here to stay for, whether or not the panel that asked still stands.
  const atPress = useGoOn();
  const back = { words: c.back, href: CUSTOM_PAGE };
  const of = opened.data;
  useTilesInFrame({ name: of?.report.name ?? c.back, back });
  if (!of) {
    const missing = opened.error && ['notFound', 'NOT_FOUND', 'forbidden'].includes(errorCode(opened.error) ?? '');
    return (
      <TilePage head={<PageHead title={c.back} back={<BackTo {...back} />} />}>
        <Tile size="full">{missing ? <NotShared back={back} /> : opened.error ? <NotLoaded error={opened.error} onRetry={() => void opened.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />}</Tile>
      </TilePage>
    );
  }
  const { report, canManage, run } = of;
  const asked = report.request && report.request !== report.name ? interpolate(c.askedAs, { request: isolateName(locale, report.request) }) : null;
  return (
    <>
      <TilePage
        head={
          <PageHead
            title={report.name}
            line={[asked, c.runs].filter(Boolean).join('. ')}
            back={<BackTo {...back} />}
            end={
              canManage ? (
                <PaperMore
                  groups={[
                    [{ words: c.rename, onPress: () => setOpen('rename') }],
                    [{ words: c.remove, onPress: () => setOpen('remove') }],
                  ]}
                />
              ) : undefined
            }
          />
        }
      >
        {report.query ? <ResultView outcome={run} query={report.query} /> : <Refusal refusals={[]} outdated />}
      </TilePage>
      {open === 'rename' ? <Rename of={report} onClose={shut} /> : null}
      {open === 'remove' ? <Remove of={report} atPress={atPress} onClose={shut} /> : null}
    </>
  );
}

function Rename({ of, onClose }: { of: OpenedReport['report']; onClose: () => void }) {
  const { m } = useLook();
  const { saved: c, save: s } = m.customReports;
  const client = useTRPCClient();
  const { project } = useSession();
  const refresh = useRefreshSaved();
  const tell = useTell();
  const form = useWrittenOver('savedReport', of.id, of.version, { name: of.name }, { name: { label: s.name, said: of.name } });
  const { name } = form.draft;
  const rename = useMutation({
    mutationFn: () => client.customReports.rename.mutate({ projectId: project!.id, id: of.id, name: name.trim(), version: form.version }),
    onError: (error) => (form.failed(error), void refresh()),
    onSuccess: async () => {
      await refresh();
      tell(c.renamed);
      onClose();
    },
    meta: { saysWhy: true },
  });
  const go = () => name.trim() && void rename.mutateAsync().then(form.done, () => undefined);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={c.renameTitle}
      about={of.name}
      foot={
        <>
          <Acts>
            <Go waiting={rename.isPending} notYet={name.trim() ? null : s.needsName} onPress={go}>
              {c.rename}
            </Go>
          </Acts>
          {rename.error ? <NotSaved error={rename.error} why={form.why} /> : null}
        </>
      }
    >
      <Brought of={form} changed={form.clashes.length > 0} />
      <Field focused label={s.name} help={form.help('name')} value={name} onChange={(text) => form.set({ name: text.slice(0, 200) })} onSubmit={go} />
      {form.under('name', true)}
    </Panel>
  );
}

/** It leaves the list for everyone, so it asks first. */
function Remove({ of, atPress, onClose }: { of: OpenedReport['report']; atPress: ReturnType<typeof useGoOn>; onClose: () => void }) {
  const { m } = useLook();
  const c = m.customReports.saved;
  const client = useTRPCClient();
  const router = useRouter();
  const { project } = useSession();
  const refresh = useRefreshSaved();
  const tell = useTell();
  const remove = useMutation({
    mutationFn: () => client.customReports.remove.mutate({ projectId: project!.id, id: of.id }),
    onMutate: atPress,
    onSuccess: async (_gone, _given, goOn) => {
      goOn(() => {
        tell(c.removed);
        router.replace(CUSTOM_PAGE);
      }, c.removed);
      await refresh();
    },
    meta: { saysWhy: true },
  });
  return (
    <Panel
      open
      onClose={onClose}
      title={c.removeTitle}
      about={of.name}
      foot={
        <>
          <Acts>
            <Second waiting={remove.isPending} onPress={() => remove.mutate()}>
              {c.remove}
            </Second>
            <Act onPress={onClose}>{c.keep}</Act>
          </Acts>
          {remove.error ? <NotSaved error={remove.error} /> : null}
        </>
      }
    >
      <Words>{c.removeBody}</Words>
    </Panel>
  );
}
