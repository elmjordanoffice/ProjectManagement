/**
 * Starting a project (docs/delivery-and-agile.md section 4.2; docs/ui/pages/sheets-states.md section 11): the contract, the details
 * it gives, the people, and what waits once the project is there. A page of its own with none of the bars, kept as it is
 * filled in until the app is closed.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { formatNumber, interpolate, newProjectPageWords, pluralise } from '@almodeer/i18n';
import { Alone, AloneHead, Go, Loading, Nothing, NotLoaded, NotSaved, Tool, useInFrame, useLanding, useLook, usePage, Words } from '../kit';
import { useWayBack } from '../kit/parts/wayBack';
import { faultOf } from '../lib/readErrorText';
import { errorCode } from '../lib/trpc';
import { useSaving } from '../lib/useSaving';
import { landingFor } from '../shell/navOrder';
import { useSession } from '../state/session';
import { useSpots } from '../task/spots';
import { CaretLeftIcon, XIcon } from '../ui/icons';
import { ContractClauses } from './clause';
import { ContractStep } from './ContractStep';
import { useNewProjectSetup, useStartProject, type NewProjectSetup } from './data';
import { DetailsStep, detailsLack } from './DetailsStep';
import { keepDraft } from './draft';
import { createInput, peopleProblems } from './form';
import { PeopleStep, useManager } from './PeopleStep';
import { Ready, type Started } from './Ready';
import { SoFar, SoFarLine } from './SoFar';
import { StartProvider, useOwnDraft, useStart } from './start';
import { Steps, STEPS, useStepName } from './Steps';
import { useDropped } from './useDropped';

export function NewProjectPage() {
  const { locale } = useLook();
  const w = newProjectPageWords(locale);
  useInFrame({ name: w.title, back: null, alone: 'always' });
  const { orgRole } = useSession();
  const setup = useNewProjectSetup();
  if (setup.data) return <Offered setup={setup.data} />;
  return (
    <Alone head={<Head title={w.title} close={w.shut} />}>
      {!setup.error ? (
        <Loading blocks={[{ kind: 'large' }, { kind: 'button' }, { kind: 'rows', count: 2 }]} />
      ) : faultOf(setup.error) === 'notAllowed' ? (
        <Nothing words={orgRole === 'guest' ? w.refused.guest : w.refused.notAllowed} />
      ) : (
        <NotLoaded error={setup.error} onRetry={() => void setup.refetch()} />
      )}
    </Alone>
  );
}

/** Goes back to where the person came from, or to where they land when this address was opened by itself. */
function useClose(): () => void {
  const router = useRouter();
  const { projectRole } = useSession();
  return () => (router.canGoBack() ? router.back() : router.replace(landingFor(projectRole) as Href));
}

/** Its line where there are no steps to say. */
function Head({ title, close }: { title?: string; close: string }) {
  const { layout } = useLook();
  const x = <Tool icon={XIcon} label={close} onPress={useClose()} />;
  if (layout !== 'phone') return <AloneHead start={x} />;
  return <AloneHead middle={title ? <Words weight="600">{title}</Words> : null} end={x} />;
}

function Offered({ setup }: { setup: NewProjectSetup }) {
  const { locale } = useLook();
  const { me } = useSession();
  const w = newProjectPageWords(locale);
  // A code of a project this person can't see is only known once the server refuses it.
  const [taken, setTaken] = useState<readonly string[]>([]);
  const codes = useMemo(() => new Set([...setup.codes, ...taken]), [setup.codes, taken]);
  const [started, setStarted] = useState<Started | null>(null);
  if (!started)
    return (
      <StartProvider setup={setup} codes={codes}>
        <ContractClauses>
          <Filling onTaken={(code) => setTaken((all) => [...all, code])} onStarted={setStarted} />
        </ContractClauses>
      </StartProvider>
    );
  const facts = { w, form: started.form, way: started.way, manager: started.manager, me: me.user.name };
  return (
    <Alone head={<Head close={w.shut} />} step="ready" beside={<SoFar {...facts} />}>
      <Narrow>
        <SoFarLine {...facts} />
      </Narrow>
      <Ready w={w} today={setup.today} started={started} onChanged={(made) => setStarted({ ...started, made })} />
    </Alone>
  );
}

/** Only where nothing stands beside the steps. */
function Narrow({ children }: { children: ReactNode }) {
  return usePage().wide ? null : children;
}

function Filling({ onTaken, onStarted }: { onTaken: (code: string) => void; onStarted: (started: Started) => void }) {
  const { layout, locale } = useLook();
  const session = useSession();
  const start = useStart();
  const { w, setup, draft, form, way, sprints, go, add } = start;
  const { key } = useOwnDraft(setup);
  const manager = useManager();
  const nameOf = useStepName();
  const { spot, goTo } = useSpots();
  const { start: create } = useStartProject();
  const { busy, error, save } = useSaving();
  const held = useDropped(draft.step === 'contract', add);
  const phone = layout === 'phone';
  const at = STEPS.indexOf(draft.step);
  const back = STEPS[at - 1];
  const close = useClose();

  // Another step begins at its top, for the eye and for the keyboard.
  const land = useLanding();
  const shown = useRef(draft.step);
  useEffect(() => {
    if (shown.current !== draft.step) land('step');
    shown.current = draft.step;
  }, [draft.step, land]);
  // On a phone the way back goes a step back before it leaves the page.
  useWayBack(phone && at > 0, () => back && go(back));

  const lack = detailsLack(start, locale);
  const wrong = Object.keys(form.managerId === null ? peopleProblems(form, session.me.user) : {}).length;
  const begin = () =>
    save(async () => {
      try {
        const made = await create(createInput(form, setup.templates, locale), form.managerId === null ? form.files : []);
        if (made.joined) session.setProject(made.id, { stay: true });
        onStarted({ made, form, way, sprints, manager });
        keepDraft(key, null);
      } catch (refused) {
        if (errorCode(refused) !== 'codeTaken') throw refused;
        onTaken(form.code);
        go('details');
      }
    });
  const refusal = { notAllowed: w.refused.notAllowed, clientNeeded: w.refused.clientNeeded, duplicate: w.refused.duplicate }[errorCode(error) ?? ''];

  const foot = {
    contract: start.unread ? (
      <Go wide={phone} onPress={() => start.choose(start.unread!)}>
        {w.file.other}
      </Go>
    ) : form.files.length ? (
      <Go wide={phone} onPress={() => go('details')}>
        {w.contract.next}
      </Go>
    ) : null,
    details: (
      <Go wide={phone} notYet={lack?.why ?? null} missing={() => lack && goTo(lack.at)} onPress={() => go('people')}>
        {w.details.next}
      </Go>
    ),
    people: (
      <View style={{ gap: 10 }}>
        {error ? <NotSaved error={refusal ? undefined : error} why={refusal} /> : null}
        <Go wide={phone} waiting={busy} notYet={lack?.why ?? (wrong ? pluralise(locale, w.people.needs, wrong) : null)} missing={() => lack && go('details')} onPress={begin}>
          {w.people.next}
        </Go>
      </View>
    ),
  }[draft.step];
  const facts = { w, form, way, manager, me: session.me.user.name };
  const x = <Tool icon={XIcon} label={start.begun ? w.close : w.shut} onPress={close} />;
  const said = interpolate(at ? w.keptStep : w.stepOf, { step: formatNumber(locale, at + 1) });
  return (
    <Alone
      step={draft.step}
      foot={foot}
      beside={<SoFar {...facts} held={held} />}
      head={
        phone ? (
          <AloneHead
            start={back ? <Tool icon={CaretLeftIcon} directional label={interpolate(w.back, { step: nameOf(back) })} onPress={() => go(back)} /> : undefined}
            middle={
              <>
                <Words weight="600" tight>
                  {at ? nameOf(draft.step) : w.title}
                </Words>
                <Words as="note" tone="mute">
                  {said}
                </Words>
              </>
            }
            end={x}
          />
        ) : (
          <AloneHead start={x} middle={<Steps />} end={at ? <Words as="note" tone="mute">{w.kept}</Words> : null} />
        )
      }
    >
      <Narrow>
        <SoFarLine {...facts} />
      </Narrow>
      {draft.step === 'contract' ? <ContractStep held={held} /> : draft.step === 'details' ? <DetailsStep spot={spot} /> : <PeopleStep />}
    </Alone>
  );
}
