import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { approachName, firstContractWords, headlines, interpolate, pluralise } from '@almodeer/i18n';
import { WayPicture } from '../approach/WayPicture';
import { InItsWords, type SourceOf } from '../contract/InItsWords';
import { nextWords, WrittenDates } from '../contract/WrittenDates';
import { WrittenLine } from '../contract/WrittenLine';
import { Act, Acts, Go, Heading, LargeThing, Panel, Row, Rows, useLook, usePage, Words, type Headline } from '../kit';
import { isWeb } from '../ui/web';
import { namedIn } from '../contract/written';
import { ContractFiles, KeptHere } from './ContractFiles';
import { useSaysKeptDate } from './data';
import { clauseAt, sourceOfClause, type KeptContract } from './kept';
import type { Rising } from './rising';
import { useStart } from './start';

/** From this width on the contract's files stand beside its dates, and not over them. */
const BESIDE = 900;
/** As tall as the step is before a file is chosen. */
const LEAST = 360;

/**
 * The first step: the contract, and the dates that come out of it before anything is filled in
 * (docs/delivery-and-agile.md section 4.2). The line of the months to come stands there from the start, and the dates come onto it.
 */
export function ContractStep({ held }: { /** Files are held over the page. */ held: boolean }) {
  const { kept, rising } = useStart();
  const contract = rising.find((f) => f.kind === 'contract');
  // The page keeps its height while a file goes up and is read.
  return (
    <View style={{ minHeight: LEAST }}>
      {kept?.files.some((f) => f.kind === 'contract') ? <Found kept={kept} held={held} /> : contract ? <OnItsWay file={contract} /> : <Before held={held} />}
    </View>
  );
}

/** The one large line, what is said under it, and the line of time. All that a state of this step has is under these. */
function Top({ says, children, days = [], sourceOf }: { says: Headline; children?: ReactNode; days?: KeptContract['days']; sourceOf?: SourceOf }) {
  const { setup } = useStart();
  return (
    <>
      <LargeThing says={says} landing="step" live />
      <View style={{ marginTop: 14, maxWidth: 680, gap: 4 }}>{children}</View>
      <View style={{ marginTop: 36 }}>
        <WrittenLine today={setup.today} days={days} {...(sourceOf && { sourceOf })} />
      </View>
    </>
  );
}

/** Nothing is chosen yet: one button, and a quiet line for whoever has no contract. */
function Before({ held }: { held: boolean }) {
  const { layout, locale, touch } = useLook();
  const { w, template, choose, set, begun, over } = useStart();
  const f = firstContractWords(locale);
  const phone = layout === 'phone';
  return (
    <>
      <Top says={headlines.newProject.start({ locale })}>
        <Words tone="mute">{f.before}</Words>
        {template ? (
          <View>
            <Words>{interpolate(w.contract.fromTemplate, { name: template.name })}</Words>
            <Act onPress={() => set({ template: null })}>{w.contract.noTemplate}</Act>
          </View>
        ) : null}
      </Top>
      <View style={{ marginTop: 32, ...(phone ? { gap: 8 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 8 }) }}>
        <Go wide={phone} onPress={() => choose()}>
          {w.contract.choose}
        </Go>
        {isWeb && !touch ? (
          <Words tone={held ? 'ink' : 'mute'} weight={held ? '600' : '400'}>
            {held ? w.contract.letGo : w.contract.drop}
          </Words>
        ) : null}
      </View>
      <Words as="note" tone="mute" balance style={{ marginTop: 14 }}>
        {w.contract.note}
      </Words>
      <Without>{begun ? <Act onPress={over}>{w.contract.over}</Act> : null}</Without>
    </>
  );
}

/** Going on with no contract, or from what the organisation saved. */
function Without({ children }: { children?: ReactNode }) {
  const { locale } = useLook();
  const { w, setup, set, without } = useStart();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginTop: 40 }}>
      <Acts>
        <Act onPress={without}>{w.contract.blank}</Act>
        {setup.templates.length ? <Act onPress={() => setOpen(true)}>{w.contract.template}</Act> : null}
        {children}
      </Acts>
      <Panel open={open} onClose={() => setOpen(false)} title={w.contract.templates}>
        <Rows label={w.contract.templates}>
          {setup.templates.map((one) => (
            <Row
              key={one.id}
              face={<WayPicture of={one.approach} />}
              name={one.name}
              note={one.line ? <Words record="whole">{one.line}</Words> : approachName(locale, one.approach)}
              open={{
                onPress: () => {
                  set({ template: one.id });
                  setOpen(false);
                },
              }}
            />
          ))}
        </Rows>
      </Panel>
    </View>
  );
}

/** The contract is on its way, or can't be read. What it is called and how far it is stands with it. */
function OnItsWay({ file }: { file: Rising }) {
  const { locale } = useLook();
  const { w, choose, again } = useStart();
  const f = firstContractWords(locale);
  const says = headlines.newProject[file.state === 'refused' ? file.why! : file.state === 'waiting' ? 'sending' : file.state];
  return (
    <>
      <Top says={says({ locale })}>
        {file.state === 'refused' ? <Words tone="mute">{f.refused[file.why!]}</Words> : file.state === 'lost' || file.state === 'failed' ? <Words tone="mute">{f[file.state]}</Words> : <Words tone="mute">{f.before}</Words>}
      </Top>
      <View style={{ marginTop: 32, maxWidth: 560 }}>
        <ContractFiles />
      </View>
      {file.state === 'refused' ? (
        <>
          <View style={{ marginTop: 20 }}>
            <Go onPress={() => choose(file)}>{w.file.other}</Go>
          </View>
          <Without />
        </>
      ) : file.state === 'lost' || file.state === 'failed' ? (
        <View style={{ marginTop: 20 }}>
          <Go onPress={() => again(file)}>{file.state === 'lost' ? f.now : f.again}</Go>
        </View>
      ) : null}
    </>
  );
}

/** The way on from the dates. */
export function OnToDetails({ wide = true }: { wide?: boolean }) {
  const { w, go } = useStart();
  return (
    <Go wide={wide} onPress={() => go('details')}>
      {w.contract.next}
    </Go>
  );
}

/** The contract's own dates: on their line, and under it each in its sentence, with its clause. */
function Found({ kept, held }: { kept: KeptContract; held: boolean }) {
  const { locale, layout } = useLook();
  const { width } = usePage();
  const { setup } = useStart();
  const f = firstContractWords(locale);
  const { today } = setup;
  const at = { locale, today };
  const sourceOf: SourceOf = (l, place) => sourceOfClause(l, clauseAt(kept, place));
  const says = useSaysKeptDate();
  const n = namedIn(kept);
  const lone = kept.hijri.length;
  const phone = layout === 'phone';
  const beside = !phone && width >= BESIDE && n + lone > 0;
  const files = (
    <View style={beside ? { width: 304, gap: 20 } : { marginTop: 28, gap: 24 }}>
      {phone ? null : <OnToDetails wide={beside} />}
      <View>
        <ContractFiles held={held} />
        <KeptHere />
      </View>
    </View>
  );
  const dates = n ? (
    <WrittenDates written={kept} today={today} sourceOf={sourceOf} says={says} />
  ) : lone ? (
    <View>
      <Heading>{f.hijri.title}</Heading>
      <View style={{ marginTop: 10, gap: 14 }}>
        {kept.hijri.map((place) => (
          <InItsWords key={`${place.passageId} ${place.start}`} place={place} sourceOf={sourceOf} />
        ))}
      </View>
    </View>
  ) : null;
  return (
    <>
      <Top says={n ? headlines.contract.names(at, { n }) : lone ? headlines.newProject.hijri(at) : headlines.newProject.noDate(at)} days={kept.days} sourceOf={sourceOf}>
        {n ? (
          <>
            <Words>{nextWords(locale, today, kept, sourceOf)}</Words>
            <Words tone="mute">{setup.deputy ? f.later : f.alone}</Words>
          </>
        ) : lone ? (
          <Words>{`${pluralise(locale, f.hijri.said, lone)} ${f.hijri.yours}`}</Words>
        ) : (
          <Words>{`${pluralise(locale, f.none.said, kept.files.reduce((sum, one) => sum + one.clauses, 0))} ${f.none.annex}`}</Words>
        )}
      </Top>
      {beside ? (
        <View style={{ marginTop: 36, flexDirection: 'row', columnGap: 48, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, minWidth: 0 }}>{dates}</View>
          {files}
        </View>
      ) : (
        <>
          {files}
          {dates ? <View style={{ marginTop: 36 }}>{dates}</View> : null}
        </>
      )}
    </>
  );
}
