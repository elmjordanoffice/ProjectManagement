/**
 * What a report's reader gets: the one sheet, whoever reads it. Its manager reads it with the same words in the same places,
 * and with what is said about them beside it.
 */
import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';
import type { ReportAudience } from '@almodeer/domain';
import { ar, en, interpolate, isolateName, reportPaperWords, type Locale } from '@almodeer/i18n';
import { Milestones } from '../../drawings/terms/Milestones';
import { useLook } from '../../kit/look';
import { Part, type PartNote } from '../../kit/Paper';
import { Words } from '../../kit/Words';
import { Noted, useSheet } from '../../kit/Paper';
import { Dotted } from '../../kit/sheet/Dotted';
import { LaidPart, Letterhead, SheetFoot, SheetLead } from '../../kit/sheet/Laid';
import { SheetTitle } from '../../kit/sheet/Sheet';
import type { Spots } from '../../kit/sheet/spots';
import { ReportChart } from './Chart';
import { arranged, onLine, type Piece, type SheetLine, type SheetOf, type SheetPart } from './parts';

/** The figures that open where they came from, for whoever may go there. */
export interface Opens {
  can: (figure: string) => boolean;
  open: (figure: string) => void;
}

export interface ReportSheetProps {
  sheet: SheetOf;
  from: string;
  logo?: ComponentProps<typeof Letterhead>['logo'];
  project: string;
  /** Who it is for, in the report's own language. */
  to: string;
  /** Who approved it and when, or that nobody has. */
  foot: string;
  opens?: Opens | undefined;
  noteOf?: ((keys: readonly string[]) => PartNote | undefined) | undefined;
  /** Beside a part's heading: what may be done with it. */
  headOf?: ((part: { key: string; heading: string }) => ReactNode) | undefined;
  /** What a part holds back until a manager says that it goes: the whole of it, or the lines of these records. */
  heldOf?: ((key: string) => Held | null) | undefined;
  /** The parts that are left out are said beside this one, which holds nothing else. */
  asideKeys?: readonly string[];
  spot?: Spots['spot'];
}

export const OPENING = 'opening';

export interface Held {
  whole: boolean;
  entries: readonly { id: string }[];
}

/** Who the sheet says it is for, in its own language. Whoever a client's report was given to knows who they are. */
export function toOf(language: Locale, { party, audience }: { party?: string | null; audience: ReportAudience }): string {
  const { for: to } = reportPaperWords(language).sheet;
  return audience === 'client' ? (party ? interpolate(to.party, { name: isolateName(language, party) }) : '') : to[audience];
}

export function ReportSheet({ sheet, from, logo, project, to, foot, opens, noteOf, headOf, heldOf, asideKeys = [], spot }: ReportSheetProps) {
  const { layout } = useLook();
  const { language, nothing } = sheet;
  const w = reportPaperWords(language).sheet;
  const { owed, rest } = arranged(sheet);
  const [first, ...points] = sheet.opening.summary ? [sheet.opening.summary, ...sheet.opening.points] : sheet.opening.points;
  const opening = noteOf?.([OPENING]);
  const keys = [...nothing.map((n) => n.key), ...asideKeys];
  const shown = { language, opens, headOf, held: null };
  return (
    <>
      <Part first note={first ? undefined : opening}>
        <View ref={first ? undefined : spot?.(OPENING)}>
          <Letterhead from={from} project={project} logo={logo} />
          <SheetTitle quiet={!!first}>{sheet.title}</SheetTitle>
          <Words tone="mute" style={{ marginTop: first ? 0 : 4 }}>
            {sheet.period}
          </Words>
          {to ? (
            <Words tone="mute" record>
              {to}
            </Words>
          ) : null}
          {first ? (
            <Noted ref={spot?.(OPENING)} notes={opening ? [{ key: OPENING, at: 'title', ...opening }] : []}>
              <SheetLead>{first}</SheetLead>
              {points.length ? (
                <View role="list" aria-label={w.points} style={{ rowGap: 8, marginTop: 14 }}>
                  {points.map((point, i) => (
                    <View key={i} role="listitem">
                      <Words record="whole" balance={false}>
                        {point}
                      </Words>
                    </View>
                  ))}
                </View>
              ) : null}
            </Noted>
          ) : null}
        </View>
      </Part>
      {owed.length ? (
        <Part note={noteOf?.(owed.map((p) => p.key))}>
          <Owed of={owed} spot={spot} {...shown} />
        </Part>
      ) : null}
      {rest.map((part) => (
        <Part key={part.key} note={noteOf?.([part.key])}>
          <View ref={spot?.(part.key)}>
            {heldOf?.(part.key)?.whole ? (
              <HeldBack language={language}>
                <Head of={part} headOf={headOf} />
                <Pieces of={part} {...shown} held="whole" />
              </HeldBack>
            ) : (
              <>
                <Head of={part} headOf={headOf} />
                <Pieces of={part} {...shown} held={heldOf?.(part.key)?.entries.map((e) => e.id) ?? null} />
              </>
            )}
          </View>
        </Part>
      ))}
      {keys.length ? (
        <Part note={noteOf?.(keys)}>
          <View ref={spot?.(keys[0]!)} style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 8 }}>
            {nothing.length ? (
              <Words tone="mute" style={{ flexShrink: 1, flexGrow: 1 }}>
                {interpolate(w.nothing, { parts: nothing.map((n) => within(language, n.heading)).join(language === 'ar' ? '، ' : ', ') })}
              </Words>
            ) : null}
          </View>
        </Part>
      ) : null}
      <View style={{ marginTop: layout === 'phone' ? 0 : 8 }}>
        <SheetFoot by={(language === 'ar' ? ar : en).exports.preparedWith}>{foot}</SheetFoot>
      </View>
    </>
  );
}

/** A part's heading inside a sentence. */
const within = (language: Locale, heading: string) => (language === 'en' ? heading.charAt(0).toLowerCase() + heading.slice(1) : heading);

interface Shown {
  language: Locale;
  opens: Opens | undefined;
  headOf: ReportSheetProps['headOf'];
  held: 'whole' | readonly string[] | null;
}

/** What its reader doesn't get until a manager says so: in grey, within the dashes of what isn't there. */
function HeldBack({ language, children }: { language: Locale; children: ReactNode }) {
  const { c } = useLook();
  return (
    <View style={{ marginHorizontal: -14, paddingHorizontal: 13, paddingVertical: 11, borderWidth: 1, borderStyle: 'dashed', borderColor: c.planned, borderRadius: 8 }}>
      {children}
      <Words as="note" weight="600" tone="mute" style={{ marginTop: 6 }}>
        {reportPaperWords(language).sheet.held}
      </Words>
    </View>
  );
}

function Head({ of, headOf }: { of: SheetPart; headOf: Shown['headOf'] }) {
  const { title } = useSheet();
  const end = headOf?.(of);
  if (!of.heading) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, marginBottom: 10 }}>
      <Words as="name" heading={title === 1 ? 2 : 3} landing style={{ flexShrink: 1 }}>
        {of.heading}
      </Words>
      {end ? <View style={{ marginVertical: -10 }}>{end}</View> : null}
    </View>
  );
}

/** A sentence, its figures dotted where they open. */
function Sentence({ of, opens, language, apart = false, late = false, grey = false }: Pick<Shown, 'opens' | 'language'> & { of: SheetLine; /** The name stands over the rest, not before it. */ apart?: boolean; late?: boolean; /** Not in the report yet. */ grey?: boolean }) {
  const { locale } = useLook();
  const said = (words: string) => interpolate(reportPaperWords(locale).sheet.opens, { words });
  const marks = opens ? of.marks.filter((m) => opens.can(m.id)) : [];
  if (!apart || !of.lead) return <Dotted lead={of.lead} text={of.text} marks={marks} onOpen={opens?.open} opens={said} {...(grey ? { tone: 'mute' as const } : of.lead ? {} : { tone: 'ink' as const })} />;
  const skip = /^[:.]?\s*/.exec(of.text)![0].length;
  const rest = of.text.slice(skip);
  return (
    <>
      <Words weight="600" record="whole" balance={false}>
        {of.lead}
      </Words>
      {rest ? (
        <Dotted
          as="note"
          tone={late ? 'lateInk' : 'mute'}
          text={language === 'en' ? rest.charAt(0).toUpperCase() + rest.slice(1) : rest}
          marks={marks.map((m) => ({ ...m, start: m.start - skip, end: m.end - skip }))}
          onOpen={opens?.open}
          opens={said}
        />
      ) : null}
    </>
  );
}

/** What each side waits for, beside the other where there is room: that is what a client reads first. */
function Owed({ of, spot, ...shown }: Shown & { of: readonly SheetPart[]; spot: Spots['spot'] | undefined }) {
  const { c, scale } = useLook();
  const { words } = useSheet();
  const across = of.length > 1 && words >= 460 * scale;
  return (
    <View style={{ flexDirection: across ? 'row' : 'column', columnGap: 32, rowGap: 32 }}>
      {of.map((part) => (
        <View key={part.key} ref={spot?.(part.key)} style={across ? { flex: 1, minWidth: 0 } : undefined}>
          <Head of={part} headOf={shown.headOf} />
          <View role="list" aria-label={part.heading}>
            {part.pieces.map((piece, i) =>
              piece.kind !== 'line' ? null : (
                <View key={i} role="listitem" style={{ paddingVertical: 10, borderTopWidth: 1, borderColor: c.hair }}>
                  {piece.of.lead ? (
                    <Sentence of={piece.of} apart {...shown} />
                  ) : (
                    <Words as="note" tone="mute">
                      {piece.of.text}
                    </Words>
                  )}
                </View>
              ),
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

/** What a part says, in its own order. Its milestones stand on one line of days, each with the sentence that says it whole. */
function Pieces({ of, ...shown }: Shown & { of: SheetPart }) {
  const { words } = useSheet();
  const { language, opens, held } = shown;
  const w = reportPaperWords(language).sheet;
  const chart = of.pieces.flatMap((p) => (p.kind === 'chart' && p.chart.kind === 'milestones' ? [p.chart] : []))[0];
  const line = chart ? onLine(chart, of.pieces.flatMap((p) => (p.kind === 'line' ? [p.of] : []))) : null;
  const pieces = line ? of.pieces.filter((p) => p.kind !== 'line' && !(p.kind === 'chart' && p.chart === chart)) : of.pieces;
  return (
    <View style={{ rowGap: 14 }}>
      {line && chart ? (
        <Milestones
          said={w.said}
          today={chart.today}
          now={chart.words.today}
          width={words}
          of={line.marks.map(({ mark, line: says }) => ({
            id: mark.id,
            day: mark.date,
            done: mark.done,
            words: (
              <View>
                <Sentence apart late={!!mark.late && !mark.done} of={says ?? { lead: mark.name, text: mark.dateText, marks: [], id: mark.id }} {...shown} />
              </View>
            ),
          }))}
        />
      ) : null}
      {line?.rest.length ? <Lines of={line.rest} {...shown} /> : null}
      {grouped(pieces).map((piece, i) => {
        if (Array.isArray(piece)) return <Lines key={i} of={piece} {...shown} />;
        switch (piece.kind) {
          case 'said':
            return <LaidPart key={i} heading="" blocks={[{ type: 'paragraph', text: piece.text, sources: null }]} />;
          case 'figures':
            return <LaidPart key={i} heading="" blocks={[{ type: 'figures', rows: piece.rows }]} />;
          case 'table':
            return <LaidPart key={i} heading="" blocks={[{ type: 'table', header: [...piece.header], rows: piece.rows.map((r) => [...r]) }]} />;
          case 'chart':
            return <ReportChart key={i} chart={piece.chart} language={language} />;
          case 'line':
            return <Sentence key={i} of={piece.of} opens={opens} language={language} grey={!!held} />;
        }
      })}
    </View>
  );
}

/** Lines that follow each other are one list. */
function grouped(pieces: readonly Piece[]): (Piece | SheetLine[])[] {
  const out: (Piece | SheetLine[])[] = [];
  for (const p of pieces) {
    const last = out.at(-1);
    if (p.kind !== 'line') out.push(p);
    else if (Array.isArray(last)) last.push(p.of);
    else out.push([p.of]);
  }
  return out;
}

function Lines({ of, opens, language, held }: Pick<Shown, 'opens' | 'language' | 'held'> & { of: readonly SheetLine[] }) {
  return (
    <View role="list" style={{ rowGap: 10 }}>
      {of.map((line, i) => (
        <View key={i} role="listitem">
          {held !== 'whole' && line.id && held?.includes(line.id) ? (
            <HeldBack language={language}>
              <Sentence of={line} opens={opens} language={language} grey />
            </HeldBack>
          ) : (
            <Sentence of={line} opens={opens} language={language} grey={held === 'whole'} />
          )}
        </View>
      ))}
    </View>
  );
}
