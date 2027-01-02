import { View } from 'react-native';
import { canInviteToProject, emailInput, ROLES_FROM, type PartyKind, type ProjectRole } from '@almodeer/domain';
import type { TeamPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Answers, Choices, Field, Go, NotSaved, Panel, useLook, Words, type PanelProps } from '../kit';
import { errorCode } from '../lib/trpc';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { Asks } from '../stakeholders/panelParts';
import { useSpots } from '../task/spots';
import { useAdding, type Added, type Adding } from './useAdding';
import { sideWords } from './useTeam';
import { namesakeOf, type Party } from './view';

const ANOTHER = 'another';
const JOINING = ['vendor', 'partner'] as const;

interface Written {
  name: string;
  job: string;
  /** The party they come from, or another company. */
  side: string | null;
  company: string;
  kind: (typeof JOINING)[number];
  signs: boolean;
  email: string;
  role: ProjectRole | null;
}
const NONE: Written = { name: '', job: '', side: null, company: '', kind: 'vendor', signs: false, email: '', role: null };

/** What of the form the server's refusal is about. */
const ABOUT: Record<string, 'company' | 'email'> = { companyHere: 'company', duplicate: 'email', alreadyMember: 'email', alreadyInvited: 'email', guestNeedsParty: 'email', representsThem: 'email' };

/**
 * Puts somebody on the project: their name and the side they come from, which may be a company that comes onto it with them.
 * Whoever will sign in is invited here as well, and is on the project before they accept, so they can be given work at once.
 */
export function AddPanel({ parties, from = null, named = '', within, w, onClose, onAdded }: {
  parties: readonly Party[];
  /** The side they come from, where the page is that side's own. */
  from?: Party | null;
  /** The name they were looked for by. */
  named?: string;
  /** What it stands in, where it is one part of another panel. */
  within?: Pick<PanelProps, 'back' | 'sub'>;
  w: TeamPageWords;
  onClose: () => void;
  onAdded: (made: Added) => void;
}) {
  const { m } = useLook();
  const { orgRole, projectRole, project } = useSession();
  const a = w.adding;
  const form = useForm<Written>('newPerson', from?.id ?? null, { ...NONE, name: named });
  const { written: now } = form;
  const { spot, goTo } = useSpots();
  const { adding, save } = useAdding(project!.id, w);
  const atPress = useGoOn();
  const another = !from && now.side === ANOTHER;
  const party = from ?? parties.find((p) => p.id === now.side) ?? null;
  const kind: PartyKind | null = another ? now.kind : (party?.kind ?? null);
  const roles = kind ? ROLES_FROM[kind].filter((r) => canInviteToProject({ orgRole, projectRole }, r)) : [];
  const role = now.role && roles.includes(now.role) ? now.role : (roles[0] ?? null);
  const email = emailInput.safeParse(now.email);
  const namesake = namesakeOf(now.name, parties);
  const set = (part: Partial<Written>) => {
    form.set(part);
    if (adding.error) adding.reset();
  };

  const code = errorCode(adding.error) ?? '';
  const refused = code in ABOUT ? { at: ABOUT[code]!, words: { companyHere: a.here, duplicate: a.taken, alreadyMember: w.asking.member, alreadyInvited: w.asking.already, guestNeedsParty: w.asking.guest, representsThem: w.asking.represents }[code]! } : null;
  const missing: { at: string; words: string } | null = !now.name.trim()
    ? { at: 'name', words: a.needsName }
    : !kind
      ? { at: 'side', words: w.asking.choose }
      : another && !now.company.trim()
        ? { at: 'company', words: a.needsCompany }
        : now.signs && !email.success
          ? { at: 'email', words: now.email.trim() ? w.asking.invalid : w.asking.missing }
          : null;
  const press = () => {
    if (missing) return goTo(missing.at);
    if (!kind || adding.isPending) return;
    const goOn = atPress();
    const of: Adding = {
      name: now.name.trim(),
      roleTitle: now.job.trim() || null,
      from: another ? { company: now.company.trim(), kind: now.kind } : { partyId: party!.id },
      invited: now.signs && role && email.success ? { email: email.data, role } : null,
    };
    void save(of).then(
      (made) => {
        form.letGo();
        goOn(() => onAdded(made));
      },
      () => undefined,
    );
  };
  return (
    <Panel
      open
      fills
      step="add"
      onClose={onClose}
      title={a.title}
      sub={from ? <Words record>{from.name}</Words> : undefined}
      {...within}
      foot={
        <View style={{ gap: 10 }}>
          {adding.error && !refused ? <NotSaved error={adding.error} /> : null}
          <Go wide waiting={adding.isPending} notYet={missing?.words ?? null} missing={press} onPress={press}>
            {now.signs ? a.invite : a.add}
          </Go>
          {now.signs ? (
            <Words as="small" tone="mute">
              {w.asking.note}
            </Words>
          ) : null}
        </View>
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        <Brought of={form} />
        <View ref={spot('name')}>
          <Field label={a.name} value={now.name} onChange={(name) => set({ name })} onSubmit={press} help={namesake ? w.namesakeOf(namesake.name, namesake.from) : undefined} focused />
        </View>
        <Field label={a.job} value={now.job} onChange={(job) => set({ job })} onSubmit={press} />
        {from ? null : (
          <View ref={spot('side')}>
            <Asks label={w.asking.company}>
              <Choices
                whole
                label={w.asking.company}
                choices={[...parties.map((p) => ({ id: p.id, words: p.name, note: sideWords(w, p, parties, false) })), { id: ANOTHER, words: a.another }]}
                chosen={now.side}
                onChoose={(side) => set({ side, role: null })}
              />
            </Asks>
          </View>
        )}
        {another ? (
          <>
            <View ref={spot('company')}>
              <Field label={a.company} value={now.company} onChange={(company) => set({ company })} onSubmit={press} error={refused?.at === 'company' ? refused.words : null} />
            </View>
            <Asks label={a.kind}>
              <Answers label={a.kind} answers={JOINING.map((id) => ({ id, words: w.others[id] }))} chosen={now.kind} onAnswer={(to) => set({ kind: to, role: null })} />
            </Asks>
          </>
        ) : null}
        {kind && roles.length ? (
          <Asks label={a.signs} {...(now.signs ? null : { help: a.noAccount })}>
            <Answers
              label={a.signs}
              answers={[
                { id: 'no', words: a.ways.no },
                { id: 'yes', words: a.ways.yes },
              ]}
              chosen={now.signs ? 'yes' : 'no'}
              onAnswer={(way) => set({ signs: way === 'yes' })}
            />
          </Asks>
        ) : null}
        {kind && now.signs ? (
          <>
            <View ref={spot('email')}>
              <Field label={w.asking.email} kind="email" value={now.email} onChange={(to) => set({ email: to })} onSubmit={press} help={w.asking.emailFor} error={refused?.at === 'email' ? refused.words : null} />
            </View>
            {roles.length > 1 ? (
              <Asks label={w.asking.role}>
                <Choices whole label={w.asking.role} choices={roles.map((r) => ({ id: r, words: m.projectRoles[r], note: w.seesOf(r, another ? now.company.trim() || null : party!.name) }))} chosen={role} onChoose={(to) => set({ role: to })} />
              </Asks>
            ) : null}
          </>
        ) : null}
      </View>
    </Panel>
  );
}
