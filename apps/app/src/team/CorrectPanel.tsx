import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { emailInput } from '@almodeer/domain';
import type { TeamPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Field, Go, NotSaved, Panel, useLook, Words } from '../kit';
import { asItStood } from '../lib/asItStood';
import { errorCode } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { useWrittenOver, type WrittenOver } from '../registers/Stands';
import { useGoOn } from '../state/goOn';
import { useDid } from '../state/history';
import { useSpots } from '../task/spots';
import { useCrewActs } from './useTeam';
import type { Invitation, Member, Party } from './view';

interface CorrectingProps<D extends object> {
  title: string;
  /** Whose it is, by name. */
  about: string;
  form: WrittenOver<D>;
  w: TeamPageWords;
  error: unknown;
  waiting: boolean;
  /** What isn't right yet, and where it is written. */
  missing: string | null;
  onMissing: () => void;
  onSave: () => void;
  onClose: () => void;
  /** To what it was opened from, by its name. */
  back?: { words: string; onPress: () => void };
  children: ReactNode;
}

function Correcting<D extends object>({ title, about, form, w, error, waiting, missing, onMissing, onSave, onClose, back, children }: CorrectingProps<D>) {
  const same = !Object.keys(form.changed).length;
  return (
    <Panel
      open
      fills
      step="correct"
      onClose={onClose}
      {...(back ? { back } : null)}
      title={title}
      about={about}
      foot={
        <>
          {error ? <NotSaved error={error} why={form.why} /> : null}
          <Go wide waiting={waiting} notYet={missing ?? (same ? w.correcting.nothing : null)} {...(missing ? { missing: onMissing } : null)} onPress={onSave}>
            {w.correcting.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
        {children}
      </View>
    </Panel>
  );
}

/**
 * Puts right what is written of somebody: their name, what they do and their address. Whoever has an account has the name and
 * the address from there, and they are theirs to change.
 */
export function CorrectPanel({ person, sent, w, onBack, onOff, onClose }: { person: Member; /** Their open invitation, which is for the address that they have. */ sent: Invitation | null; w: TeamPageWords; /** To their facts, where it was opened. */ onBack: () => void; /** To taking them off the project, for whoever may. */ onOff: (() => void) | null; onClose: () => void }) {
  const { m } = useLook();
  const a = w.adding;
  const k = w.correcting;
  const now = { name: person.name, roleTitle: person.roleTitle ?? '', email: person.email ?? '' };
  const form = useWrittenOver('person', person.id, person.version, now, {
    name: { label: a.name, said: person.name },
    roleTitle: { label: a.job, said: person.roleTitle },
    email: { label: w.person.email, said: person.email },
  });
  const { draft, set } = form;
  const { spot, goTo } = useSpots();
  const { correct } = useCrewActs();
  const say = useSaid();
  const did = useDid();
  const qc = useQueryClient();
  const atPress = useGoOn();
  const written = draft.email.trim();
  const email = written ? emailInput.safeParse(written) : null;
  const missing = !draft.name.trim() ? { at: 'name', words: a.needsName } : email && !email.success ? { at: 'email', words: w.asking.invalid } : null;
  const taken = errorCode(correct.error) === 'duplicate';
  const change = (part: Partial<typeof now>) => {
    set(part);
    if (correct.error) correct.reset();
  };
  const save = () => {
    if (missing) return goTo(missing.at);
    if (!Object.keys(form.changed).length || correct.isPending) return;
    const goOn = atPress();
    const put = (of: typeof now, version: number) => correct.mutateAsync({ personId: person.id, version, name: of.name.trim(), roleTitle: of.roleTitle.trim() || null, email: of.email.trim() || null });
    const [to, was] = [draft, form.stands];
    const stands = asItStood(qc, [person.id]);
    void put(to, form.version).then(
      ({ version, withdrew }) => {
        form.done();
        // Taking it back would leave them with an address whose invitation no longer works.
        if (withdrew) say.success(k.moved);
        else {
          let at = version;
          const turn = (of: typeof now) => async () => {
            at = (await put(of, at)).version;
            stands([{ id: person.id, version: at }]);
          };
          const words = w.savedOf(to.name.trim());
          say.success(words, { label: m.plan.undo, run: did(words, turn(was), turn(to)) });
        }
        goOn(onBack);
      },
      (error: unknown) => form.failed(error),
    );
  };
  return (
    <Correcting title={k.title} about={person.name} back={{ words: person.name, onPress: onBack }} form={form} w={w} error={taken ? null : correct.error} waiting={correct.isPending} missing={missing?.words ?? null} onMissing={save} onSave={save} onClose={onClose}>
      {person.hasAccount ? (
        <Words>{k.theirOwn}</Words>
      ) : (
        <View ref={spot('name')}>
          <Field label={a.name} value={draft.name} onChange={(name) => change({ name })} onSubmit={save} focused help={form.help('name')} />
          {form.under('name', true)}
        </View>
      )}
      <View>
        <Field label={a.job} value={draft.roleTitle} onChange={(roleTitle) => change({ roleTitle })} onSubmit={save} focused={person.hasAccount} help={form.help('roleTitle')} />
        {form.under('roleTitle', true)}
      </View>
      {person.hasAccount ? null : (
        <View ref={spot('email')}>
          <Field label={w.person.email} kind="email" value={draft.email} onChange={(to) => change({ email: to })} onSubmit={save} error={taken ? a.taken : null} help={form.help('email') ?? (sent ? w.movesOf(sent.email) : undefined)} />
          {form.under('email', true)}
        </View>
      )}
      {onOff ? (
        <Acts>
          <Act onPress={onOff}>{w.off.act}</Act>
        </Acts>
      ) : null}
    </Correcting>
  );
}

/** Puts a company's name right. */
export function RenamePanel({ party, w, onClose }: { party: Party; w: TeamPageWords; onClose: () => void }) {
  const { m } = useLook();
  const k = w.correcting;
  const form = useWrittenOver('company', party.id, party.version, { name: party.name }, { name: { label: k.company, said: party.name } });
  const { spot, goTo } = useSpots();
  const { rename } = useCrewActs();
  const say = useSaid();
  const did = useDid();
  const qc = useQueryClient();
  const atPress = useGoOn();
  const name = form.draft.name.trim();
  const taken = errorCode(rename.error) === 'companyHere';
  const save = () => {
    if (!name) return goTo('name');
    if (!Object.keys(form.changed).length || rename.isPending) return;
    const goOn = atPress();
    const put = (to: string, version: number) => rename.mutateAsync({ partyId: party.id, version, name: to });
    const was = form.stands.name;
    const stands = asItStood(qc, [party.id]);
    void put(name, form.version).then(
      ({ version }) => {
        form.done();
        let at = version;
        const turn = (to: string) => async () => {
          at = (await put(to, at)).version;
          stands([{ id: party.id, version: at }]);
        };
        const words = w.savedOf(name);
        say.success(words, { label: m.plan.undo, run: did(words, turn(was), turn(name)) });
        goOn(onClose);
      },
      (error: unknown) => form.failed(error),
    );
  };
  return (
    <Correcting title={k.rename} about={party.name} form={form} w={w} error={taken ? null : rename.error} waiting={rename.isPending} missing={name ? null : w.adding.needsCompany} onMissing={save} onSave={save} onClose={onClose}>
      <View ref={spot('name')}>
        <Field
          label={k.company}
          value={form.draft.name}
          onChange={(to) => {
            form.set({ name: to });
            if (rename.error) rename.reset();
          }}
          onSubmit={save}
          focused
          help={form.help('name')}
          error={taken ? k.taken : null}
        />
        {form.under('name', true)}
      </View>
    </Correcting>
  );
}
