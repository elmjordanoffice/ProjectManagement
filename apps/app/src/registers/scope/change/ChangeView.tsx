/**
 * One request for a change (docs/ui/pages/roles.md section 18): the words as they came are its title, with the day it is to be
 * answered by under them; the answer, given here with its reason, and what follows from it; what the contract says of the scope beside it;
 * then the change request itself as the client will read it, and the way a request goes. For the managers, and all of it
 * works with Deputy off.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { changeStands, interpolate, isolateName, scopePageWords, slipDay, weighTold } from '@almodeer/i18n';
import { SaidOf, useSaidOf } from '../../../conversation/SaidOf';
import { Act, Acts, Band, Brief, Go, Heading, useInFrame, useLook, Words } from '../../../kit';
import { useSaving } from '../../../lib/useSaving';
import { useShut } from '../../../state/goOn';
import { Clause, ClauseSources } from '../../clauses';
import { Refused } from '../../Refused';
import { Subject } from '../../Subject';
import { Two } from '../../Two';
import { useSaid } from '../../useSaid';
import { DayPanel } from '../DayPanel';
import { RequestPanel } from '../RequestPanel';
import { RequestSteps } from '../RequestSteps';
import { AnswerIt, Answered, Earlier } from './Answer';
import type { ChangeActs, ChangeSeen } from './contract';
import { ContractSays } from './ContractSays';
import { DocSheet } from './DocSheet';
import { PaperStands, usePaperPanels, type Attach, type PaperOpen } from './PaperStands';
import { Reading } from './Reading';
import { standingOf, stepOf } from './standing';

export type ChangeOpen = 'words' | 'day' | PaperOpen;

export interface ChangeViewProps {
  seen: ChangeSeen;
  acts: ChangeActs;
  opens?: ChangeOpen;
  attach?: Attach;
}

const CHANGES = '/plan/scope?view=changes';
const NO_CLAUSES = { weighAt: null, signAt: null };

export function ChangeView({ seen, acts, opens = null, attach }: ChangeViewProps) {
  const { locale, m, layout, scale } = useLook();
  const { page, readOnly, edge, language } = seen;
  const { today, request, document } = page;
  const w = scopePageWords(locale);
  const name = interpolate(w.change.name, { label: request.label });
  useInFrame({ name, back: { words: m.registerPages.views.changes, href: CHANGES } });
  const [open, setOpen] = useState<ChangeOpen>(opens);
  const { tell, said } = useSaid('change-said');
  const close = useShut(open, setOpen);
  const done = (words: string) => tell(words, undefined, !close());
  const paper = usePaperPanels({ seen, acts, open: open === 'words' || open === 'day' ? null : open, onClose: close, onDone: done, attach });
  const assessing = request.status === 'assessing';
  // What Deputy makes of it helps the answer, so it comes before one; until it has read it, the answer comes first.
  const readFirst = assessing && !!page.reading;
  const phone = layout === 'phone';
  const talk = useSaidOf({ type: 'change_request', id: request.id });
  const deputy = <Reading page={page} readOnly={readOnly} folds={assessing} onAsk={acts.askDeputy} />;
  const stands = changeStands({ locale, today }, standingOf(page));
  // It came with no day from the contract, and nobody has set one.
  const undated = assessing && !request.assessBy;
  const at = { locale, today };
  const come = [
    request.origin === 'our_side' ? w.ask.ourOwn : null,
    interpolate(request.from ? w.ask.from : w.ask.on, { name: request.from ? isolateName(locale, request.from.name) : '', day: slipDay(at, request.receivedOn) }),
  ];
  return (
    <ClauseSources>
      <Brief
        name={name}
        top={
          <>
            <Subject key={request.version} words={request.request} />
            <View style={{ marginTop: phone ? 10 : 18, gap: phone ? 0 : 2 }}>
              <Words as="name">
                {/* The day and how it stands each keep their line, unless the letters are too large for it. */}
                <Words tone={stands.late ? 'lateInk' : 'ink'} piece={scale < 1.6}>
                  {stands.words}
                </Words>
                {stands.more}
                {assessing ? <Clause at={edge?.weighAt} /> : null}
              </Words>
              <Beside words={come.filter(Boolean).join(' · ')}>
                {assessing && !readOnly ? (
                  <Act small onPress={() => setOpen('words')}>
                    {w.ask.words}
                  </Act>
                ) : null}
              </Beside>
              {undated ? (
                <Beside words={edge && !edge.within ? w.weigh.noRule : w.weigh.noDay}>
                  {readOnly ? null : (
                    <Act small onPress={() => setOpen('day')}>
                      {w.weigh.set}
                    </Act>
                  )}
                </Beside>
              ) : null}
            </View>
            <View style={{ marginTop: phone ? 16 : 36 }}>
              <Two apart={44}>
                <View style={{ gap: phone ? (assessing ? 14 : 28) : 36 }}>
                  {said}
                  {document || request.status === 'drafted' ? <PaperStands seen={seen} acts={acts} onOpen={setOpen} tell={tell} /> : null}
                  {readFirst ? deputy : null}
                  {assessing ? <AnswerIt key={page.currentDecisionId} page={page} readOnly={readOnly} onAnswer={async (option, reason) => (await acts.answer(option, reason), tell(w.change.saved))} /> : <Answered page={page} readOnly={readOnly} onAgain={acts.answerAgain} />}
                  {seen.backlog ? <Backlog of={seen.backlog} readOnly={readOnly} onAdd={async () => (await acts.toBacklog(), tell(m.sprints.request.addedToast))} /> : null}
                  {readFirst ? null : deputy}
                  <Earlier page={page} />
                  {talk ? (
                    <View style={{ gap: 12 }}>
                      <Heading size="name">{talk.w.title}</Heading>
                      <SaidOf of={talk} />
                    </View>
                  ) : null}
                </View>
                <ContractSays page={page} missing={edge?.missing ?? null} asks={assessing && !readOnly} />
              </Two>
            </View>
          </>
        }
      >
        {document ? (
          <Band ground="quiet">
            <DocSheet doc={document.doc} language={language} onLanguage={acts.read} />
          </Band>
        ) : null}
        <Band ground={document ? undefined : 'quiet'}>
          <Heading>{w.change.where}</Heading>
          <View style={{ marginTop: 20 }}>
            <RequestSteps edge={edge ?? NO_CLAUSES} now={stepOf(request.status)} />
          </View>
        </Band>
      </Brief>
      {open === 'words' ? (
        <RequestPanel
          request={request}
          today={today}
          askers={seen.askers}
          onSave={async (input, version) => {
            await acts.reword(version, input);
            done(w.ask.wordsSaved);
          }}
          onClose={close}
        />
      ) : null}
      {open === 'day' ? (
        <DayPanel
          title={w.weigh.setTitle}
          action={w.weigh.keep}
          from={request.receivedOn}
          onSave={async (day) => {
            await acts.setAssessBy(day);
            done(weighTold({ locale, today }, day));
          }}
          onClose={close}
        />
      ) : null}
      {paper}
    </ClauseSources>
  );
}

/** Something said of it, and beside it the way to change that. */
const Beside = ({ words, children }: { words: string; children: ReactNode }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18 }}>
    <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
      {words}
    </Words>
    {children}
  </View>
);

/** Where the work runs in sprints, a request that is in the contract joins the backlog in one press, and then names what it became. */
function Backlog({ of: { added }, readOnly, onAdd }: { of: NonNullable<ChangeSeen['backlog']>; readOnly: boolean; onAdd: () => Promise<void> }) {
  const { locale, m } = useLook();
  const { busy, error, save } = useSaving();
  const w = m.sprints.request;
  let body: ReactNode = null;
  if (added)
    body = (
      <>
        <Words>{interpolate(w.added, { name: isolateName(locale, added.name) })}</Words>
        <Act href={`/plan/backlog?item=${added.id}`}>{m.agile.pages.backlog}</Act>
      </>
    );
  else if (!readOnly)
    body = (
      <>
        <Words tone="mute">{w.offered}</Words>
        <Acts>
          <Go waiting={busy} onPress={() => save(onAdd)}>
            {w.add}
          </Go>
        </Acts>
        {error ? <Refused error={error} /> : null}
      </>
    );
  return body ? <View style={{ gap: 12 }}>{body}</View> : null;
}
