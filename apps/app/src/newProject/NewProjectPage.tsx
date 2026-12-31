/**
 * Starting a project (docs/delivery-and-agile.md section 4.2; docs/ui/pages/sheets-states.md section 11): the contract, the details
 * it gives, the people, and what waits once the project is there. A page of its own with none of the bars, kept as a draft
 * while it is filled in.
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
import { ContractStep, OnToDetails } from './ContractStep';
import { useNewProjectSetup, type NewProjectSetup } from './data';
import { DetailsStep, detailsLack } from './DetailsStep';
import { peopleProblems } from './form';
import type { Started } from './going';
import { useKeptContract, type KeptContract } from './kept';
import { PeopleStep, useManager } from './PeopleStep';
import { SoFar, SoFarLine } from './SoFar';
import { StartProvider, useStart } from './start';
import { Steps, STEPS, useStepName } from './Steps';
import { Theirs } from './Theirs';
import { useBegin } from './useBegin';
import { useDropped } from './useDropped';

export function NewProjectPage() {
  const { locale } = useLook();
  const w = newProjectPageWords(locale);
  useInFrame({ name: w.title, back: null, alone: 'always' });
  const { orgRole } = useSession();
  const setup = useNewProjectSetup();
  const kept = useKeptContract();
  if (setup.data && kept.data !== undefined) return <Offered setup={setup.data} kept={kept.data} />;
  const error = setup.error ?? kept.error;
  return (
    <Alone head={<Head title={w.title} close={w.shut} />}>
      {!error ? (
        <Loading blocks={[{ kind: 'large' }, { kind: 'button' }, { kind: 'rows', count: 2 }]} />
      ) : faultOf(error) === 'notAllowed' ? (
        <Nothing words={orgRole === 'guest' ? w.refused.guest : w.refused.notAllowed} />
      ) : (
        <NotLoaded error={error} onRetry={() => void Promise.all([setup.refetch(), kept.refetch()])} />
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

function Offered({ setup, kept }: { setup: NewProjectSetup; kept: KeptContract | null }) {
  return (
    <StartProvider setup={setup} kept={kept}>
      <ContractClauses>
        <Stands />
      </ContractClauses>
    </StartProvider>
  );
}

function Stands() {
  const { going } = useStart();
  return going?.state === 'theirs' ? <Begun started={going.started} /> : <Filling />;
}

/** It has started, for somebody else to manage. */
function Begun({ started }: { started: Started }) {
  const { w, setup } = useStart();
  const { me } = useSession();
  const facts = { w, form: started.form, way: started.way, manager: started.manager, me: me.user.name };
  return (
    <Alone head={<Head close={w.shut} />} step="ready" beside={<SoFar {...facts} />}>
      <Narrow>
        <SoFarLine {...facts} />
      </Narrow>
      <Theirs w={w} today={setup.today} started={started} />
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
    // Where there is no foot to hold it, it stands beside the first of the dates, before anybody has to scroll.
    contract: phone && start.hasContract ? <OnToDetails /> : null,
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
      // What the project has so far stands beside the steps that fill it in. The contract's dates have the whole width.
      beside={draft.step === 'contract' ? undefined : <SoFar {...facts} />}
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
      {draft.step === 'contract' ? null : (
        <Narrow>
          <SoFarLine {...facts} />
        </Narrow>
      )}
      {draft.step === 'contract' ? <ContractStep held={held} /> : draft.step === 'details' ? <DetailsStep spot={spot} /> : <PeopleStep />}
    </Alone>
  );
}
