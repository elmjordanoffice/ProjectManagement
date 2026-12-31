import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { ProjectRole } from '@almodeer/domain';
import { archivedOnLine, formatDate, interpolate, isolateName, portfolioBenefitsLine, portfolioPageWords } from '@almodeer/i18n';
import { useArchiveRefresh } from '../archive/data';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, Choices, Facts, Field, Go, Loading, NotLoaded, NotSaved, Panel, Second, useLook, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSaid } from '../plan/said';
import type { ArchivedList, ArchivedRow } from './Archived';

/** The longest reason the server keeps. */
const MOST = 500;

export interface ArchivedPanelProps {
  row: ArchivedRow;
  list: Pick<ArchivedList, 'canRestore' | 'canDelete' | 'today'>;
  /** The reader's own role on the project, which stays readable for whoever was on it; null for anybody else. */
  own: ProjectRole | null;
  /** Makes it the project that is open; `stay` where its own page is gone to next. */
  onEnter: (stay: boolean) => void;
  onClose: () => void;
  /** Reads the archived projects again. */
  onAgain: () => Promise<unknown>;
}

type Step = 'see' | 'restore' | 'delete';

/** One archived project: how long it is kept, what became of its benefits, and what an owner or an admin can do with it. */
export function ArchivedPanel(props: ArchivedPanelProps) {
  const [step, setStep] = useState<Step>('see');
  const back = () => setStep('see');
  if (step === 'restore') return <Restore {...props} onBack={back} />;
  return step === 'delete' ? <Remove {...props} onBack={back} /> : <See {...props} onStep={setStep} />;
}

function See({ row, list: { canRestore, canDelete }, own, onEnter, onClose, onAgain, onStep }: ArchivedPanelProps & { onStep: (step: Step) => void }) {
  const { locale, m } = useLook();
  const client = useTRPCClient();
  const refresh = useArchiveRefresh();
  const say = useSaid();
  const { busy, error, save } = useSaving();
  const w = m.archive.retention;
  const day = (on: string) => formatDate(locale, on, 'long');
  const { deletion } = row;
  const keep = () =>
    save(async () => {
      await client.retention.cancelDeletion.mutate({ projectId: row.id });
      await Promise.all([onAgain(), refresh()]);
      say.success(w.cancelled);
    });
  return (
    <Panel
      open
      step="see"
      onClose={onClose}
      title={row.name}
      named
      sub={<Facts of={[row.code, row.past ? w.past : '']} />}
      foot={
        deletion && canDelete ? (
          <>
            {error ? <NotSaved error={error} /> : null}
            <Go wide waiting={busy} onPress={keep}>
              {w.cancel}
            </Go>
          </>
        ) : canRestore && !deletion ? (
          <Second wide onPress={() => onStep('restore')}>
            {portfolioPageWords(locale).archived.restore}
          </Second>
        ) : undefined
      }
    >
      <View style={{ gap: 14 }}>
        {deletion ? <Words weight="600">{interpolate(deletion.by ? w.requested : w.requestedAlone, { date: day(deletion.on), after: day(deletion.after), ...(deletion.by ? { name: isolateName(locale, deletion.by) } : {}) })}</Words> : null}
        <Words>{archivedOnLine(locale, { on: row.archivedOn, by: row.archivedBy })}</Words>
        {deletion ? null : <Words>{row.keepUntil ? interpolate(row.past ? w.pastOn : w.keepUntil, { date: day(row.keepUntil) }) : w.keptUntilDeleted}</Words>}
        <Words>{portfolioBenefitsLine(locale, row.benefits)}</Words>
        {own || (canDelete && !deletion) || (row.past && canRestore) ? (
          <Acts>
            {own ? <Act onPress={() => onEnter(false)}>{portfolioPageWords(locale).one.ask.open}</Act> : null}
            {row.past && canRestore && !deletion ? <Act href="/organisation/settings">{w.longer}</Act> : null}
            {canDelete && !deletion ? <Act onPress={() => onStep('delete')}>{w.delete}</Act> : null}
          </Acts>
        ) : null}
      </View>
    </Panel>
  );
}

interface StepProps extends ArchivedPanelProps {
  onBack: () => void;
}

/** Restoring one: why, and who manages it from now on, unless whoever restores it does already. */
function Restore({ row, onClose, onAgain, onBack }: StepProps) {
  const { locale, m, layout } = useLook();
  const client = useTRPCClient();
  const refresh = useArchiveRefresh();
  const say = useSaid();
  const { data, error: unread, refetch } = useQuery(useTRPC().archive.restoreSheet.queryOptions({ projectId: row.id }));
  const { busy, error, save } = useSaving();
  const form = useForm('restoreReason', row.id, { why: '', manager: null as string | null });
  const { why, manager } = form.written;
  const w = m.archive.restoring;
  const { why: first } = portfolioPageWords(locale).archived;
  /** Whoever restores it manages it already, and goes on doing so. */
  const keeps = data?.namesManager === false;
  // Whoever manages it is there already chosen. Where nobody of our side is left on it, no one is put on it who wasn't chosen.
  const chosen = data?.managers.find((one) => one.userId === manager)?.userId ?? (data?.managerJoins ? null : data?.managers[0]?.userId) ?? null;
  const note = why.trim();
  const restore = () =>
    save(async () => {
      await client.archive.restore.mutate({ projectId: row.id, note, guests: [], managerId: chosen }).catch(async (refused: unknown) => {
        // Whoever was chosen may have left since: the people are read again before it says that it wasn't saved.
        await refetch();
        throw refused;
      });
      form.letGo();
      say.success(w.restored);
      onClose();
      await Promise.all([refresh(), onAgain()]);
    });
  return (
    <Panel
      open
      step="restore"
      fills={layout === 'phone'}
      onClose={onClose}
      back={{ words: row.name, onPress: onBack }}
      title={w.title}
      about={row.name}
      sub={row.name}
      foot={
        <>
          {error ? <NotSaved error={error} /> : null}
          <Go wide waiting={busy} notYet={!note ? first.reason : !chosen && !keeps ? first.manager : null} onPress={restore}>
            {w.confirm}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Brought of={form} />
        <Field label={w.reason} kind="lines" value={why} onChange={(typed) => form.set({ why: typed.slice(0, MOST) })} />
        {keeps ? null : data ? (
          <View style={{ gap: 8 }}>
            <Words as="note" weight="600" heading={3}>
              {w.manager}
            </Words>
            {data.managerJoins ? <Words as="note">{w.managerJoins}</Words> : null}
            <Choices label={w.manager} choices={data.managers.map(({ userId, name }) => ({ id: userId, words: name }))} chosen={chosen} onChoose={(next) => form.set({ manager: next })} />
            {data.managerJoins ? null : (
              <Words as="note" tone="mute">
                {w.managerHint}
              </Words>
            )}
          </View>
        ) : unread ? (
          <NotLoaded error={unread} onRetry={() => void refetch()} />
        ) : (
          <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />
        )}
      </View>
    </Panel>
  );
}

/** Asking for one to be deleted for good. An owner types its code, and any owner can cancel it for thirty days. */
function Remove({ row, own, onEnter, onClose, onAgain, onBack }: StepProps) {
  const { locale, m, layout } = useLook();
  const client = useTRPCClient();
  const say = useSaid();
  const { busy, error, save } = useSaving();
  const [[why, code], setTyped] = useState(['', '']);
  const w = m.archive.retention;
  const { why: first } = portfolioPageWords(locale).archived;
  const note = why.trim();
  const ask = () =>
    save(async () => {
      await client.retention.requestDeletion.mutate({ projectId: row.id, code: code.trim(), note });
      say.success(w.requestedToast);
      onClose();
      await onAgain();
    });
  return (
    <Panel
      open
      step="delete"
      fills={layout === 'phone'}
      onClose={onClose}
      back={{ words: row.name, onPress: onBack }}
      title={interpolate(w.deleteTitle, { project: row.name })}
      foot={
        <>
          {error ? <NotSaved error={error} /> : null}
          <Go wide waiting={busy} notYet={!note ? first.reason : code.trim().toUpperCase() !== row.code ? first.code : null} onPress={ask}>
            {w.confirmDelete}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <View style={{ gap: 10 }}>
          <Words>{w.deleteNote}</Words>
          {own === 'manager' || own === 'co_manager' ? (
            <Acts>
              <Act href="/plan/documents" before={() => onEnter(true)}>
                {w.exportFirst}
              </Act>
            </Acts>
          ) : (
            <Words weight="600">{w.exportAsk}</Words>
          )}
        </View>
        <Field label={w.reason} kind="lines" value={why} onChange={(typed) => setTyped([typed.slice(0, MOST), code])} />
        <Field label={interpolate(w.typeCode, { code: row.code })} value={code} onChange={(typed) => setTyped([why, typed.slice(0, 10)])} />
      </View>
    </Panel>
  );
}
