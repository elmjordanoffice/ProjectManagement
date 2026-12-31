import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { approachName, formatDate, headlines, interpolate, isolateName, joinList, type Locale } from '@almodeer/i18n';
import { WayPicture } from '../approach/WayPicture';
import { Act, Acts, Go, Heading, LargeThing, Panel, Row, Rows, useLook, Words } from '../kit';
import { Warning } from '../kit/parts/Warning';
import { Icon } from '../ui/Icon';
import { FileTextIcon, PencilSimpleIcon, StackIcon } from '../ui/icons';
import { Spinner } from '../ui/Spinner';
import { isWeb } from '../ui/web';
import { ClauseLink } from './clause';
import type { File } from './draft';
import { DETAIL_KEYS, type DetailKey } from './form';
import { useStart } from './start';
import { APART, Out, Word } from './Word';

/** What a detail found in the contract says, in the reader's own way of writing a day. */
const said = (locale: Locale, key: DetailKey, value: string) => (key === 'startsOn' || key === 'finishesOn' ? formatDate(locale, value, 'long') : value);

/** The first step: the contract, or what to start from without one. */
export function ContractStep({ held }: { /** Files are held over the page. */ held: boolean }) {
  const { layout, locale, touch } = useLook();
  const { w, setup, draft, form, template, unread, choose, drop, go, set, begun, over } = useStart();
  const [templates, setTemplates] = useState(false);
  const phone = layout === 'phone';
  const at = { locale, today: setup.today };
  if (form.files.length)
    return (
      <>
        <LargeThing says={(draft.reading === 'busy' ? headlines.newProject.reading : headlines.newProject.start)(at)} landing="step" />
        <Files />
        <Away />
        <Reading />
        <Acts>
          {unread ? (
            <Act
              onPress={() => {
                drop(unread);
                go('details');
              }}
            >
              {w.contract.blank}
            </Act>
          ) : (
            <Act onPress={() => choose()}>{w.file.annex}</Act>
          )}
          <Act onPress={over}>{w.contract.over}</Act>
        </Acts>
      </>
    );
  return (
    <>
      <LargeThing says={headlines.newProject.start(at)} landing="step" />
      {template ? (
        <View style={{ marginTop: 20 }}>
          <Words>{interpolate(w.contract.fromTemplate, { name: template.name })}</Words>
          <Act onPress={() => set({ template: null })}>{w.contract.noTemplate}</Act>
        </View>
      ) : null}
      <Away />
      <View style={{ marginTop: phone ? 24 : 28, ...(phone ? null : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 8 }) }}>
        <Go wide={phone} onPress={() => choose()}>
          {w.contract.choose}
        </Go>
        {isWeb && !touch ? (
          <Words tone={held ? 'ink' : 'mute'} weight={held ? '600' : '400'}>
            {held ? w.contract.letGo : w.contract.drop}
          </Words>
        ) : null}
      </View>
      <Words as="note" tone="mute" balance style={{ marginTop: 16 }}>
        {w.contract.note}
      </Words>
      <View style={{ marginTop: phone ? 28 : 56 }}>
        <Rows>
          <Row face={<Before icon={PencilSimpleIcon} />} name={<>{w.contract.blank}</>} note={w.contract.blankNote} open={{ onPress: () => go('details') }} caret />
          {setup.templates.length ? <Row face={<Before icon={StackIcon} />} name={<>{w.contract.template}</>} note={w.contract.templateNote} open={{ onPress: () => setTemplates(true) }} caret /> : null}
        </Rows>
      </View>
      {begun ? <Act onPress={over}>{w.contract.over}</Act> : null}
      <Panel open={templates} onClose={() => setTemplates(false)} title={w.contract.templates}>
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
                  setTemplates(false);
                  go('details');
                },
              }}
            />
          ))}
        </Rows>
      </Panel>
    </>
  );
}

function Before({ icon }: { icon: typeof PencilSimpleIcon }) {
  const { c, scale } = useLook();
  return <Icon icon={icon} size={20 * Math.min(scale, 1.6)} color={c.ink} />;
}

/** The files that are added, what each is, and why one can't be read. */
function Files() {
  const { m } = useLook();
  const { w, draft, form, choose, drop, kindOf } = useStart();
  const several = form.files.length > 1;
  const kinds = (file: File) => (['contract', 'annex'] as const).map((kind) => ({ words: w.file.kinds[kind], on: file.kind === kind, onPress: () => kindOf(file, kind) }));
  return (
    <View style={{ marginTop: 28 }}>
      <Rows label={w.file.list}>
        {form.files.map((file) => {
          const why = draft.refused[file.key];
          return (
            <Row
              key={file.key}
              // On its name's own line: what is said of a file that can't be read is several lines long.
              mark={
                <View style={{ top: 3 }}>
                  <Before icon={FileTextIcon} />
                </View>
              }
              name={file.name}
              note={
                <View style={{ gap: 4, paddingTop: several ? APART : 0 }}>
                  {several ? (
                    <Word said={interpolate(w.file.kind, { name: file.name })} groups={[kinds(file)]}>
                      {w.file.kinds[file.kind]}
                    </Word>
                  ) : (
                    <Words as="note" tone="mute">
                      {w.file.kinds[file.kind]}
                    </Words>
                  )}
                  {why ? <Said wrong>{m.documents.refusals[why]}</Said> : null}
                  {why && file.kind === 'annex' ? (
                    <Act small onPress={() => choose(file)}>
                      {w.file.other}
                    </Act>
                  ) : null}
                </View>
              }
              end={<Out label={interpolate(w.file.remove, { name: file.name })} onPress={() => drop(file)} />}
            />
          );
        })}
      </Rows>
    </View>
  );
}

/** The files that were here when the app was closed. */
function Away() {
  const { locale } = useLook();
  const { w, draft } = useStart();
  if (!draft.away.length) return null;
  return (
    <View style={{ marginTop: 20 }}>
      <Words>{interpolate(w.file.away, { list: joinList(locale, draft.away.map(({ name }) => isolateName(locale, name))) })}</Words>
    </View>
  );
}

function Said({ wrong = false, children }: { wrong?: boolean; children: string }) {
  return (
    <View role={wrong ? 'alert' : undefined} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
      {wrong ? <Warning beside="note" size={16} /> : null}
      <Words as="note" tone={wrong ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
        {children}
      </Words>
    </View>
  );
}

/** How the reading of the contract stands, and what it found. */
function Reading() {
  const { locale } = useLook();
  const { w, setup, draft, form, readAgain } = useStart();
  const part = (children: ReactNode) => <View style={{ marginTop: 20, marginBottom: 12, gap: 4 }}>{children}</View>;
  if (!setup.deputy) return part(<Said>{w.file.off}</Said>);
  if (draft.reading === 'busy') return part(<BeingRead />);
  if (draft.reading === 'stopped' || draft.reading === 'failed')
    return part(
      <>
        <Said wrong={draft.reading === 'failed'}>{w.file[draft.reading]}</Said>
        <Act onPress={readAgain}>{draft.reading === 'failed' ? w.file.again : w.file.read}</Act>
      </>,
    );
  if (draft.reading !== 'done') return null;
  const found = DETAIL_KEYS.flatMap((key) => (form.fromContract[key] ? [{ key, at: form.fromContract[key] }] : []));
  const names: Record<DetailKey, string> = { name: w.details.name, client: w.client, startsOn: w.start, finishesOn: w.finish };
  return part(
    found.length ? (
      <>
        <Heading size="name">{w.file.found}</Heading>
        <Rows>
          {found.map(({ key, at }) => (
            <Row key={key} name={<Words record="whole">{said(locale, key, at.value)}</Words>} note={names[key]} end={<ClauseLink of={at} />} />
          ))}
        </Rows>
      </>
    ) : (
      <Said>{w.file.nothing}</Said>
    ),
  );
}

/** The contract is being read, whichever step the person is on. */
export function BeingRead() {
  const { w, stopReading } = useStart();
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
          <Spinner label={null} />
          <Words weight="500" style={{ flexShrink: 1 }}>
            {w.file.reading}
          </Words>
        </View>
        <Act onPress={stopReading}>{w.file.stop}</Act>
      </View>
      <Said>{w.file.keeps}</Said>
    </>
  );
}
