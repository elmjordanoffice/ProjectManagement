import { useState } from 'react';
import { View } from 'react-native';
import { clauseLabel, dayOffInFull, formatDate, interpolate, isolateName, settingsPageWords } from '@almodeer/i18n';
import { Act, DayField, Facts, Unfolds, useLook, Words } from '../../kit';
import { parseDay } from '../../lib/dates';
import type { PlanSnapshot } from '../../plan/data';
import { PAGE_HREF } from '../../shell/navOrder';
import { Held, Section } from '../Section';
import { AgreedChange } from './AgreedChange';
import { Changing } from './Changing';
import { useProjectChanges, type Project } from './data';
import type { One } from './useOne';

/** The milestone the contract's date is for: the last planned of those due on it, as the forecast picks it. */
export const keyMilestone = (snapshot: PlanSnapshot | undefined, finishesOn: string | null) =>
  finishesOn ? snapshot?.tasks.filter((t) => t.milestone && !t.summary && t.deadline === finishesOn).sort((a, b) => b.finish.localeCompare(a.finish))[0] : undefined;

/** The project's start, and the date in its contract. Neither moves the plan before the person has seen what it moves. */
export function Dates({ project, snapshot, one }: { project: Project; snapshot: PlanSnapshot | undefined; one: One }) {
  const { locale, c } = useLook();
  const { dates: w } = settingsPageWords(locale);
  const { startsOn, keyDate, can } = project;
  const line = { borderTopWidth: 1, borderColor: c.hair } as const;
  // A project that is over has no date left to ask for.
  const over = keyDate?.done ?? false;
  return (
    <Section name={w.title} note={can.editDetails && !over ? w.note : undefined} list>
      <Held
        name={w.start}
        value={startsOn ? formatDate(locale, startsOn, 'long') : w.none}
        end={
          can.editDetails && one.at !== 'start' && (startsOn || !over) ? (
            <Act ends onPress={() => one.open('start')} landing="start" said={`${w.change}: ${w.start}`}>
              {w.change}
            </Act>
          ) : undefined
        }
      />
      {one.said('start')}
      <Unfolds open={one.at === 'start'}>
        {/* While it isn't known whether there is a plan, there is taken to be one: nobody moves it unseen. */}
        <Start project={project} planned={!snapshot || snapshot.tasks.length > 0} one={one} />
      </Unfolds>
      <View style={line}>
        <Contract project={project} snapshot={snapshot} one={one} />
      </View>
      {one.said('finish')}
      <Unfolds open={one.at === 'finish'}>
        <ContractDate project={project} one={one} />
      </Unfolds>
      <Unfolds open={one.at === 'agreed'}>
        <AgreedChange project={project} one={one} />
      </Unfolds>
      {keyDate?.doneOn ? (
        <Words as="note" tone="mute" style={{ paddingTop: 8 }}>
          {interpolate(w.over, { date: formatDate(locale, keyDate.doneOn, 'long') })}
        </Words>
      ) : null}
    </Section>
  );
}

/** The contract's date, named after its milestone, with where the contract says it; or the date both sides agreed to, with the contract's own beside it. */
function Contract({ project: { finishesOn, off, agreedFinish, keyDate, can }, snapshot, one }: { project: Project; snapshot: PlanSnapshot | undefined; one: One }) {
  const { locale } = useLook();
  const { dates: w } = settingsPageWords(locale);
  const key = keyMilestone(snapshot, finishesOn);
  const long = (iso: string) => formatDate(locale, iso, 'long');
  const milestone = key ? isolateName(locale, key.name) : null;
  const name = agreedFinish
    ? interpolate(milestone ? w.finishAgreed : w.finishAgreedPlain, { milestone: milestone ?? '', date: long(agreedFinish.agreedOn) })
    : milestone
      ? interpolate(w.finish, { milestone })
      : w.finishPlain;
  const source = agreedFinish ? agreedFinish.contract.source : (key?.deadlineSource ?? null);
  const note = [agreedFinish ? interpolate(w.contractSays, { date: long(agreedFinish.contract.on) }) : null, source ? clauseLabel(locale, source) : null].filter((said) => said !== null);
  const busy = one.at === 'finish' || one.at === 'agreed';
  return (
    <Held
      name={name}
      value={finishesOn ? (off ? dayOffInFull(locale, off) : long(finishesOn)) : w.none}
      note={
        note.length ? (
          <View>
            <Facts of={note} />
            {agreedFinish ? (
              <Act small href={`${PAGE_HREF.decisions}/${agreedFinish.decisionId}`}>
                {w.decision}
              </Act>
            ) : null}
          </View>
        ) : undefined
      }
      end={
        !can.editDetails || keyDate?.done || busy ? undefined : finishesOn ? (
          <Act ends onPress={() => one.open('agreed')} landing="agreed">
            {w.record}
          </Act>
        ) : (
          <Act ends onPress={() => one.open('finish')} landing="finish">
            {w.set}
          </Act>
        )
      }
    />
  );
}

function Start({ project: { startsOn, finishesOn }, planned, one }: { project: Project; planned: boolean; one: One }) {
  const { locale } = useLook();
  const { dates, start: w, moves } = settingsPageWords(locale);
  const changes = useProjectChanges();
  const [typed, setTyped] = useState('');
  const day = parseDay(typed);
  const late = day && finishesOn && day > finishesOn ? interpolate(w.afterContract, { date: formatDate(locale, finishesOn, 'long') }) : null;
  const notYet = !day || late ? w.needed : day === startsOn ? w.same : null;
  const set = (to: string | null) => () => changes.details({ startsOn: to });
  return (
    <Changing
      place="start"
      name={dates.start}
      trying={!notYet && day ? { startsOn: day } : null}
      planned={planned}
      still={moves.nothingStart}
      act={startsOn ? w.act : w.set}
      notYet={notYet}
      onSave={async () => {
        await set(day)();
        one.made('start', interpolate(w.done, { date: formatDate(locale, day!, 'long') }), { undo: set(startsOn), redo: set(day) });
      }}
      onLeave={one.leave}
    >
      <DayField label={w.label} value={typed} onChange={setTyped} error={late} />
    </Changing>
  );
}

/** The contract's date for a project that has none, or one that was copied wrongly: nobody agreed to anything, so it is only set. */
function ContractDate({ project: { startsOn, finishesOn }, one }: { project: Project; one: One }) {
  const { locale } = useLook();
  const { saved, dates, start, agreed: w } = settingsPageWords(locale);
  const changes = useProjectChanges();
  const [typed, setTyped] = useState('');
  const day = parseDay(typed);
  const early = day && startsOn && day < startsOn ? interpolate(w.beforeStart, { date: formatDate(locale, startsOn, 'long') }) : null;
  const notYet = !day || early ? start.needed : day === finishesOn ? w.sameDate : null;
  const set = (to: string | null) => () => changes.details({ finishesOn: to });
  return (
    <Changing
      place="finish"
      name={dates.finishPlain}
      trying={null}
      planned={false}
      act={finishesOn ? w.correct : dates.set}
      notYet={notYet}
      onSave={async () => {
        await set(day)();
        one.made('finish', finishesOn ? w.corrected : saved, { undo: set(finishesOn), redo: set(day) });
      }}
      onLeave={one.leave}
    >
      <DayField label={dates.finishPlain} value={typed} onChange={setTyped} error={early} />
    </Changing>
  );
}
