/**
 * Starting a project (docs/delivery-and-agile.md section 4.2; docs/ui/pages/sheets-states.md section 11): the contract, the details
 * it gives, the people, and what waits once the project is there. A page of its own with none of the bars, kept as it is
 * filled in until the app is closed.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { formatNumber, interpolate, newProjectPageWords, pluralise } from '@almodeer/i18n';
import { Alone, AloneHead, Go, Loading, Nothing, NotLoaded, NotSaved, Tool, useInFrame, useLanding, useLook, usePage, Words } from '../kit';
import { useWayBack } from '../kit/parts/wayBack';
import { faultOf } from '../lib/readErrorText';
import { landingFor } from '../shell/navOrder';
import { useSession } from '../state/session';
import { useSpots } from '../task/spots';
import { CaretLeftIcon, XIcon } from '../ui/icons';
import { ContractClauses } from './clause';
import { ContractStep } from './ContractStep';
import { useNewProjectSetup, type NewProjectSetup } from './data';
import { DetailsStep, detailsLack } from './DetailsStep';
import { draftKey } from './draft';
import { peopleProblems } from './form';
import { keepGoing, type Started } from './going';
import { PeopleStep, useManager } from './PeopleStep';
import { Ready } from './Ready';
import { SoFar, SoFarLine } from './SoFar';
import { StartProvider, useStart } from './start';
import { Steps, STEPS, useStepName } from './Steps';
import { useBegin } from './useBegin';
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
  const name = title ? <Words weight="600">{title}</Words> : null;
  return layout === 'phone' ? <AloneHead middle={name} end={x} /> : <AloneHead start={x} middle={name} />;
}

function Offered({ setup }: { setup: NewProjectSetup }) {
  return (
    <StartProvider setup={setup}>
      <ContractClauses>
        <Stands />
      </ContractClauses>
    </StartProvider>
  );
}

function Stands() {
  const { going } = useStart();
  return going?.state === 'started' ? <Begun started={going.started} /> : <Filling />;
}

/** It has started. Whoever left meanwhile and comes back finds here what didn't follow it. */
function Begun({ started }: { started: Started }) {
  const { w, setup } = useStart();
  const { me, org, setProject } = useSession();
  const { made } = started;
  // This page and all it leads to are about the new one, so it is the project open from here on, and not before.
  useEffect(() => {
    if (made.joined) setProject(made.id, { stay: true });
  }, [made.id]);
  const facts = { w, form: started.form, way: started.way, manager: started.manager, me: me.user.name };
  return (
    <Alone head={<Head close={w.shut} />} step="ready" beside={<SoFar {...facts} />}>
      <Narrow>
        <SoFarLine {...facts} />
      </Narrow>
      <Ready w={w} today={setup.today} started={started} onChanged={(now) => keepGoing(draftKey(org.id, me.user.id), { state: 'started', started: { ...started, made: now } })} />
    </Alone>
  );
}

/** Only where nothing stands beside the steps. */
function Narrow({ children }: { children: ReactNode }) {
  return usePage().wide ? null : children;
}

function Filling() {
  const { layout, locale } = useLook();
  const session = useSession();
  const start = useStart();
  const { w, draft, form, way, go, add } = start;
  const manager = useManager();
  const nameOf = useStepName();
  const { spot, goTo } = useSpots();
  const { busy, refusal, error, begin } = useBegin(manager);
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
        {error ? <NotSaved error={refusal ? undefined : error} why={refusal ?? undefined} /> : null}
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
