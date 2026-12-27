/**
 * The backlog (docs/delivery-and-agile.md section 6): what the team will do, in the order it will be done, its epics and
 * its releases. A client's or a vendor's representative reads only what is shared with their party.
 */
import { useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { dropDraft } from '../drafts/store';
import { useDraftName } from '../drafts/useDraft';
import { useInFrame } from '../kit/frame/FrameTop';
import { useLook } from '../kit/look';
import { Go, Loading, Menu, NotLoaded, NotShared, Tool } from '../kit/parts';
import type { MenuWay } from '../kit/parts/contract';
import { Filter } from '../kit/parts/Choosing';
import { Workbench } from '../kit/Workbench';
import { useManagesProject } from '../money/data';
import { usePlanLive } from '../plan/data';
import { useHeard } from '../plan/said';
import { SaidBar } from '../schedule/Bars';
import { useAgileNav } from '../shell/nav';
import { ItemPanel } from '../shell/parts';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { DotsThreeIcon, DownloadSimpleIcon, PencilSimpleIcon, PlusIcon, UploadSimpleIcon } from '../ui/icons';
import { BacklogList } from './BacklogList';
import { useBacklog, useReadsShared, type BacklogItem, type BacklogPage } from './data';
import { AddEpicPanel, EpicsView } from './EpicsView';
import { GivePanel } from './GivePanel';
import { JiraBanner, JiraPanel } from './JiraImport';
import { AddItemPanel } from './Panels';
import { ReleasePanel } from './ReleasePanels';
import { ReleasesView } from './ReleasesView';
import { SharedBacklogScreen } from './SharedBacklogScreen';
import { useExport } from './useExport';
import { useSprintWords } from './useWork';

const VIEWS = ['backlog', 'epics', 'releases'] as const;
type Seen = (typeof VIEWS)[number];

export default function BacklogScreen() {
  usePlanLive();
  return useReadsShared() ? <SharedBacklogScreen /> : <Team />;
}

function Team() {
  const { m, layout } = useLook();
  const nav = useAgileNav();
  const page = useBacklog();
  const w = useSprintWords(page.data?.today ?? '');
  useInFrame({ name: w.backlog.title });
  if (page.data) return <Desk page={page.data} />;
  return (
    <Workbench name={w.backlog.title} flow>
      {nav && !nav.backlog ? (
        <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
      ) : page.isError ? (
        <NotLoaded error={page.error} onRetry={() => void page.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: layout === 'phone' ? 6 : 10, boxed: true }]} />
      )}
    </Workbench>
  );
}

function Desk({ page }: { page: BacklogPage }) {
  const { layout, m } = useLook();
  const router = useRouter();
  const { projectRole, project } = useSession();
  const params = useLocalSearchParams<{ view?: string; item?: string; open?: string }>();
  const w = useSprintWords(page.today);
  const b = w.backlog;
  const manages = useManagesProject();
  const view: Seen = VIEWS.find((v) => v === params.view) ?? 'backlog';
  const [open, setOpen] = useState<{ kind: 'item'; name: string } | { kind: 'give'; item: BacklogItem } | { kind: 'epic' | 'release' | 'jira' } | null>(params.open === 'jira' && page.can.importJira ? { kind: 'jira' } : null);
  /** The line where items are typed one after another is open. */
  const [typing, setTyping] = useState(false);
  const line = useDraftName('typedLine', 'backlog next');
  const [area, setArea] = useState<ComponentRef<typeof View> | null>(null);
  const itemOpen = params.item ?? null;
  const [said, hush] = useHeard(!itemOpen);
  const exports = useExport();
  const phone = layout === 'phone';
  const nothing = page.sentence.case === 'empty';
  const left = page.groups.notInSprint.length + (page.groups.next?.items.length ?? 0) + (page.groups.current?.items.length ?? 0);
  const adds = page.can.add.length > 0;
  const onlyBugs = page.can.add.length === 1;
  const openItem = (id: string | null) => router.setParams({ item: id ?? undefined });
  const shut = useShut(open, setOpen);
  const close = () => {
    if (shut() && params.open) router.setParams({ open: undefined });
  };
  const mayExport = !nothing && (page.can.estimate || projectRole === 'sponsor');
  const ways: MenuWay[][] = [
    adds ? [{ words: onlyBugs ? b.addBug : b.menu.whole, icon: PencilSimpleIcon, onPress: () => setOpen({ kind: 'item', name: '' }) }] : [],
    [
      ...(mayExport ? [{ words: b.menu.export, icon: DownloadSimpleIcon, onPress: exports }] : []),
      ...(page.can.importJira ? [{ words: b.menu.jira, icon: UploadSimpleIcon, onPress: () => setOpen({ kind: 'jira' }) }] : []),
    ],
  ].filter((group) => group.length);
  const add = {
    epics: page.can.addEpic ? { words: b.addEpic, go: () => setOpen({ kind: 'epic' }) } : null,
    releases: page.can.setRelease ? { words: b.addRelease, go: () => setOpen({ kind: 'release' }) } : null,
    backlog: adds ? { words: onlyBugs ? b.addBug : b.add, go: () => setTyping(true) } : null,
  }[view];
  const empty = view === 'epics' ? !page.epics.length : view === 'releases' ? !page.releases.length : nothing;
  // A view that holds nothing begins from its own middle, and while names are typed the button that opened the line has done its work.
  const go = empty || (view === 'backlog' && typing) ? null : add;
  return (
    <Workbench
      name={b.title}
      count={nothing ? undefined : left ? w.count(b.count, left) : b.allDone}
      views={
        <Filter
          label={w.views.label}
          kinds={VIEWS.map((id) => ({ id, words: id === 'backlog' ? b.view : m.agile.backlogViews[id] }))}
          chosen={view}
          onChoose={(id: Seen) => router.push(`/plan/backlog?view=${id}` as Href)}
        />
      }
      end={
        <>
          {ways.length ? (
            <View>
              <Menu label={w.more} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} groups={ways} />
            </View>
          ) : null}
          {!go ? null : phone ? (
            <Tool icon={PlusIcon} label={go.words} landing="add" onPress={go.go} />
          ) : (
            <View style={{ marginStart: 10 }}>
              <Go landing="add" onPress={go.go}>
                {go.words}
              </Go>
            </View>
          )}
        </>
      }
      foot={said ? <SaidBar said={said} w={w.schedule} onGone={hush} onBack={() => undefined} /> : undefined}
      flow
    >
      {page.can.importJira && project ? <JiraBanner projectId={project.id} /> : null}
      <View ref={setArea}>
        {view === 'epics' ? (
          <EpicsView page={page} w={w} area={area} onOpen={openItem} onAdd={add?.go} />
        ) : view === 'releases' ? (
          <ReleasesView page={page} w={w} onAdd={add?.go} />
        ) : (
          <BacklogList page={page} w={w} onOpen={openItem} onGive={manages ? (item) => setOpen({ kind: 'give', item }) : undefined} typing={typing} onTyping={setTyping} onWhole={(name) => setOpen({ kind: 'item', name })} />
        )}
      </View>

      {itemOpen ? <ItemPanel key={itemOpen} itemId={itemOpen} onClose={() => openItem(null)} /> : null}
      {open?.kind === 'item' && project ? <AddItemPanel key={open.name ?? 'new'} w={w} projectId={project.id} backlog={page} name={open.name} onClose={close} onAdded={() => open.name && dropDraft(line)} /> : null}
      {open?.kind === 'give' && project ? <GivePanel key={open.item.id} items={[open.item]} projectId={project.id} w={w} onClose={close} /> : null}
      {open?.kind === 'epic' ? <AddEpicPanel page={page} w={w} onClose={close} /> : null}
      {open?.kind === 'release' ? <ReleasePanel w={w} milestones={page.milestones} release={null} nextNumber={Math.max(0, ...page.releases.map((r) => r.number)) + 1} onClose={close} /> : null}
      {open?.kind === 'jira' ? <JiraPanel onClose={close} /> : null}
    </Workbench>
  );
}
