/**
 * A file that is kept with the project (docs/ui/pages/paper.md section 7). The sheet is the file itself, every page as it was
 * stored; beside it stands what is known of it: who can see it, what it is, where it is used and how it came here. The
 * managers change those where they stand, until the project is archived.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { contractPaperWords, fileOn, filePageWords, fileSize, formatNumber, interpolate, isolate, pluralise, slipDay } from '@almodeer/i18n';
import { fileUrl, useArchiveFile, useArchiveItems, type ArchiveFile } from '../../archive/data';
import { BackTo, Brief, Go, Loading, NotLoaded, NotShared, Paper, Part, useInFrame, useLook, Words, type Way } from '../../kit';
import { Clause, PaperMore, SheetHeading, SheetTitle, StoredPages } from '../../kit/sheet';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { errorCode } from '../../lib/trpc';
import { useTaskSheet } from '../../plan/TaskSheet';
import { usePeople, useProject } from '../../screens/hooks';
import { PAGE_HREF } from '../../shell/nav';
import { useShut } from '../../state/goOn';
import { InProject, useSession } from '../../state/session';
import { ArrowsOutSimpleIcon, CheckCircleIcon, DownloadSimpleIcon, PencilSimpleIcon } from '../../ui/icons';
import { untilHere, type Asked } from '../../ui/untilHere';
import { isWeb } from '../../ui/web';
import { About, formatOf, type Changing } from './About';
import { OnlyItsName } from './OnlyItsName';
import { DetailsPanel, SeersPanel, StatePanel, TagsPanel, VersionPanel, WordsPanel } from './panels';
import { seersOf } from './seers';
import { useFileSteps } from './useFileSteps';

type Back = Way & { href: string };
const DRAWN = ['image/png', 'image/jpeg', 'application/pdf'];

/** `name`: what it was called on the page that opened it, until it is read. */
export function FilePage({ id, name }: { id: string; name: string }) {
  const { m } = useLook();
  const back = { words: m.nav.documents, href: PAGE_HREF.documents };
  const { project } = useSession();
  const read = useArchiveFile(id);
  const f = read.data;
  if (!f) return <NotHere name={name} back={back} read={read} />;
  // A file of a project other than the one open is read with its own project's people, files and day.
  return (
    <InProject projectId={f.projectId}>
      <Here key={f.id} f={f} elsewhere={f.projectId === project?.id ? undefined : f.projectId} back={back} />
    </InProject>
  );
}

function Here({ f, elsewhere, back }: { f: ArchiveFile; elsewhere: string | undefined; back: Back }) {
  const { locale } = useLook();
  const project = useProject();
  const today = project.data?.today;
  if (!today) return <NotHere name={f.title} back={back} read={project} />;
  if (f.access !== 'content') return <OnlyItsName name={f.title} state={fileOn({ locale, today }, f.lifecycle, f.lifecycleOn ?? today)} back={back} />;
  return <Kept f={f} today={today} elsewhere={elsewhere} back={back} />;
}

function NotHere({ name, back, read }: { name: string; back: Back; read: Asked }) {
  const failed = !!read.error && !read.data;
  useInFrame({ name, back, wide: !failed, alone: !failed, quiet: !failed });
  if (failed) return <Brief name={name} back={<BackTo {...back} />} waiting top={errorCode(read.error) === 'notFound' ? <NotShared back={back} /> : <NotLoaded error={read.error} onRetry={() => void read.refetch()} />} />;
  return (
    <Paper name={name} back={back}>
      <Loading blocks={[{ kind: 'title' }, { kind: 'words', count: 5 }]} />
    </Paper>
  );
}

/** `elsewhere`: the file's project, where it isn't the one open. */
function Kept({ f, today, elsewhere, back }: { f: ArchiveFile; today: string; elsewhere: string | undefined; back: Back }) {
  const { locale, layout } = useLook();
  const w = filePageWords(locale);
  const phone = layout === 'phone';
  const router = useRouter();
  const task = useTaskSheet();
  const [sides, files] = [usePeople(), useArchiveItems()];
  const [people, index] = [sides.data, files.data];
  const steps = useFileSteps(f);
  const [open, setOpen] = useState<Changing | null>(null);
  const own = useShut(open, setOpen);
  const shut = () => {
    // What another panel is saving, or failed with, is its own.
    if (own()) steps.reset();
  };
  useInFrame({ name: f.title, back, wide: true, alone: true, quiet: true });
  // The link was signed for a few minutes, so it can be refused, and on the web that is known only once the file is fetched.
  const take = useMutation({ mutationFn: openFileLink, meta: asksForFile });
  const { links } = f;
  const download = links?.download ? () => take.mutate(links.download!) : null;

  const at = { locale, today };
  const num = (n: number) => formatNumber(locale, n);
  const k = f.versions.findIndex((v) => v.id === f.id) + 1 || 1;
  const n = Math.max(1, f.versions.length);
  const newest = f.versions.at(-1);
  const older = newest && newest.id !== f.id ? newest : null;
  const day = f.lifecycleOn ?? f.addedOn ?? today;
  const state = older
    ? interpolate(w.older, { k: num(k), n: num(n), date: slipDay(at, day) })
    : [fileOn(at, f.lifecycle, day), n > 1 ? interpolate(w.version, { k: num(k), n: num(n) }) : null].filter(Boolean).join(locale === 'ar' ? '، ' : ', ');

  const changes = f.manages && !f.archived && f.purpose === 'archive';
  const seers = f.sharing && people && index ? seersOf(locale, people.parties, index.parties, f.sharing) : null;
  const pictures = links?.view ? [links.view] : (links?.pages ?? []);
  const alone = isWeb && pictures[0] ? fileUrl(pictures[0]) : null;
  const menu = (
    <PaperMore
      groups={[
        [
          ...(alone ? [{ words: w.menu.alone, icon: ArrowsOutSimpleIcon, onPress: () => window.open(alone, '_blank', 'noopener') }] : []),
          ...(older && download ? [{ words: w.download, icon: DownloadSimpleIcon, onPress: download }] : []),
        ],
        changes
          ? [
              { words: w.menu.rename, icon: PencilSimpleIcon, onPress: () => setOpen('details') },
              // What another version replaced stays replaced.
              ...(f.lifecycle === 'replaced' ? [] : [{ words: w.menu.state, icon: CheckCircleIcon, onPress: () => setOpen('state') }]),
            ]
          : [],
      ]}
    />
  );
  const action = older ? (
    <Go wide={phone} href={`/plan/documents/${older.id}`}>
      {w.current}
    </Go>
  ) : download ? (
    <Go wide={phone} waiting={take.isPending} onPress={download}>
      {w.download}
    </Go>
  ) : null;

  const lost = take.error ? (
    <View role="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 }}>
      <Words as="note" weight="600">
        {w.lost}
      </Words>
    </View>
  ) : null;
  const words = f.contentType?.includes('wordprocessingml') && f.passages.length > 0;
  const more = f.pageCount && pictures.length && f.pageCount > pictures.length ? pluralise(locale, w.shown, pictures.length, { shown: num(pictures.length), count: num(f.pageCount) }) : null;
  const said = words ? contractPaperWords(locale).textOnly : more;
  const above =
    lost || said ? (
      <View style={{ gap: 8 }}>
        {lost}
        {said ? (
          <Words as="note" tone="mute">
            {said}
          </Words>
        ) : null}
      </View>
    ) : null;

  return (
    <>
      <Paper
        name={f.title}
        state={state}
        back={back}
        language={words ? f.language : undefined}
        end={
          phone ? (
            menu
          ) : (
            <>
              {menu}
              {action}
            </>
          )
        }
        foot={phone ? action : undefined}
        above={above}
        stored={pictures.length > 0}
        after
        aside={(beside) => <About f={f} seers={seers} noSeers={f.sharing ? untilHere([sides, files], 3) : null} today={today} two={!beside && !phone} onChange={changes ? setOpen : null} onTask={(taskId) => task.open(taskId, elsewhere)} />}
      >
        {pictures.length ? (
          <StoredPages
            language={f.language}
            pages={pictures.map((uri, i) => ({ uri: fileUrl(uri), said: links?.view && f.description ? f.description : interpolate(f.textState === 'scan' ? w.scanned : w.page, { name: isolate(f.title), n: num(i + 1), count: num(f.pageCount ?? pictures.length) }) }))}
          />
        ) : words ? (
          <InWords f={f} />
        ) : (
          <Part first>
            <SheetTitle>{f.title}</SheetTitle>
            <Words style={{ marginTop: 12 }}>{[w.formats[formatOf(f.contentType)], f.size === null ? null : fileSize(locale, f.size)].filter(Boolean).join(locale === 'ar' ? '، ' : ', ')}</Words>
            <View role="status" style={{ marginTop: 4 }}>
              <Words tone="mute">{DRAWN.includes(f.contentType ?? '') ? w.drawing : w.noPreview}</Words>
            </View>
          </Part>
        )}
      </Paper>
      {open === 'seers' && seers ? <SeersPanel f={f} seers={seers} steps={steps} onClose={shut} /> : null}
      {open === 'words' ? <WordsPanel f={f} steps={steps} onClose={shut} /> : null}
      {open === 'tags' ? <TagsPanel f={f} tags={{ project: [...new Set((index?.items ?? []).flatMap((i) => i.tags))], organisation: index?.orgTags ?? [] }} steps={steps} onClose={shut} /> : null}
      {open === 'details' ? <DetailsPanel f={f} steps={steps} onClose={shut} /> : null}
      {open === 'state' ? <StatePanel f={f} steps={steps} onClose={shut} /> : null}
      {open === 'version' ? <VersionPanel f={f} onAdded={(id) => router.replace(`/plan/documents/${id}`)} onClose={shut} /> : null}
    </>
  );
}

/** A Word file, whose words are all that can be shown of it here. */
function InWords({ f }: { f: ArchiveFile }) {
  const [first] = f.passages;
  return (
    <>
      <Part first>
        <SheetTitle>{first?.heading && !first.text ? first.heading : f.title}</SheetTitle>
      </Part>
      {f.passages.map((p, i) => (
        <View key={p.id}>
          {p.heading && p.heading !== f.title && p.heading !== f.passages[i - 1]?.heading ? <SheetHeading>{p.heading}</SheetHeading> : null}
          {p.text ? <Clause no={p.clauseRef} text={p.text} /> : null}
        </View>
      ))}
    </>
  );
}
