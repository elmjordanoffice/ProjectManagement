/**
 * What a report's reader gets: the one sheet, whoever reads it, as its files are drawn (docs/reports-and-sponsor.md section 12.4).
 * Its manager reads it with the same words in the same places, and with what is said about them beside it.
 */
import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';
import type { PaperPart, PaperPiece, ReportPaper } from '@almodeer/domain';
import { ar, en, reportPaperWords } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Noted, Part, useSheet, type PartNote } from '../../kit/Paper';
import { LaidPart, Letterhead, SheetFoot, SheetLead } from '../../kit/sheet/Laid';
import { SheetTitle } from '../../kit/sheet/Sheet';
import type { Spots } from '../../kit/sheet/spots';
import { useGrowth } from '../../kit/useGrowth';
import { HEARD, Words } from '../../kit/Words';
import { isWeb } from '../../ui/web';
import { ReportChart } from './Chart';
import { HeldBack, type Held } from './HeldBack';
import { PaperColumns, PaperRows, Said, useColumns, usePaperColumns, type Opens } from './PaperRows';

export type { Opens } from './PaperRows';

export interface ReportSheetProps {
  paper: ReportPaper;
  from: string;
  logo?: ComponentProps<typeof Letterhead>['logo'];
  project: string;
  /** Who approved it and when, or that nobody has. */
  foot: string;
  opens?: Opens | undefined;
  noteOf?: ((keys: readonly string[]) => PartNote | undefined) | undefined;
  /** Beside a part's heading: what may be done with the blocks of the report that it holds. */
  headOf?: ((part: { blocks: readonly string[]; heading: string }) => ReactNode) | undefined;
  /** What a part holds back until a manager says that it goes. */
  heldOf?: ((key: string) => Held | null) | undefined;
  /** The parts that are left out are said beside the last lines, among which they have none. */
  asideKeys?: readonly string[];
  spot?: Spots['spot'];
  /** Where the page has a column, what is said of the sheet stands in it as cards (`Paper`'s `cards`): nothing beside a part, and the way to what must be settled leads to its card. */
  carded?: boolean;
}

export const OPENING = 'opening';

export function ReportSheet({ paper, from, logo, project, foot, opens, noteOf: said, headOf, heldOf, asideKeys = [], spot: at, carded = false }: ReportSheetProps) {
  const { layout } = useLook();
  const { gap } = useSheet();
  const cards = carded && gap !== null;
  const [noteOf, spot] = cards ? [undefined, undefined] : [said, at];
  const columns = usePaperColumns(paper);
  const { head, sub, points } = paper;
  const opening = noteOf?.([OPENING]);
  const last = [...paper.quiet.flatMap((q) => q.blocks), ...asideKeys];
  const spots = (keys: readonly string[]) => (spot ? (node: Node) => keys.forEach((key) => spot(key)(node)) : undefined);
  const beside = { marginStart: columns.at };
  return (
    <PaperColumns value={columns}>
      <Part first note={head ? undefined : opening}>
        <View ref={head ? undefined : spot?.(OPENING)}>
          <Letterhead from={from} project={project} logo={logo} />
          <View style={beside}>
            <SheetTitle quiet={!!head}>{paper.title}</SheetTitle>
            <Words tone="mute">{paper.period}</Words>
            {paper.to ? (
              <Words tone="mute" record>
                {paper.to}
              </Words>
            ) : null}
            {paper.corrected ? <Words weight="600">{paper.corrected}</Words> : null}
          </View>
          {head ? (
            <Noted ref={spot?.(OPENING)} notes={opening ? [{ key: OPENING, at: 'title', ...opening }] : []}>
              <View style={beside}>
                <SheetLead>{head}</SheetLead>
                {sub ? <Words style={{ marginTop: 10 }}>{sub}</Words> : null}
                {points.length ? <Points of={points} /> : null}
              </View>
            </Noted>
          ) : null}
        </View>
      </Part>
      {paper.parts.map((part, i) => {
        const held = heldOf?.(part.blocks[0]!) ?? null;
        const drawn = <OnePart of={part} opens={opens} held={held} headOf={headOf} />;
        // What is said of a part of the report that stands in two on the sheet is said beside the first.
        const own = part.blocks.filter((key) => paper.parts.findIndex((p) => p.blocks.includes(key)) === i);
        return (
          <Part key={i} note={own.length ? noteOf?.(own) : undefined}>
            <View ref={spots(own)}>{held?.whole ? <HeldBack>{drawn}</HeldBack> : drawn}</View>
          </Part>
        );
      })}
      {last.length || paper.notes.length ? (
        <Part note={last.length ? noteOf?.(last) : undefined}>
          <View ref={spots(last)} style={{ ...beside, rowGap: 6 }}>
            {paper.quiet.map((q) => (
              <Said key={q.blocks.join()} of={q.words} opens={opens} tone="mute" balance={false} />
            ))}
            {paper.notes.map((note) => (
              <Words key={note} as="small" weight="400" tone="mute" balance={false}>
                {note}
              </Words>
            ))}
          </View>
        </Part>
      ) : null}
      <View style={{ marginTop: layout === 'phone' ? 0 : 8 }}>
        <SheetFoot by={(paper.language === 'ar' ? ar : en).exports.preparedWith}>{foot}</SheetFoot>
      </View>
    </PaperColumns>
  );
}

type Node = Parameters<ReturnType<Spots['spot']>>[0];

/** The points under the opening, each on its own dash. */
function Points({ of }: { of: readonly string[] }) {
  const { c, letters, locale } = useLook();
  return (
    <View role="list" aria-label={reportPaperWords(locale).sheet.points} style={{ rowGap: 8, marginTop: 14 }}>
      {of.map((point, i) => (
        <View key={i} role="listitem" style={{ flexDirection: 'row', columnGap: 12 }}>
          <View aria-hidden style={{ width: 8, height: 1.5, marginTop: letters('body').lineHeight / 2 - 0.75, backgroundColor: c.control }} />
          <View style={{ flex: 1 }}>
            <Words record="whole" balance={false}>
              {point}
            </Words>
          </View>
        </View>
      ))}
    </View>
  );
}

function OnePart({ of, opens, held, headOf }: { of: PaperPart; opens: Opens | undefined; held: Held | null; headOf: ReportSheetProps['headOf'] }) {
  switch (of.kind) {
    case 'dates':
    case 'rows':
      return (
        <>
          <Heading of={of} cols={of.cols.quiet ? null : { day: of.cols.day, end: of.rows.some((r) => r.end) ? of.cols.end : null }} headOf={headOf} />
          <PaperRows of={of} opens={opens} held={held} />
        </>
      );
    case 'facts':
      return <Facts of={of} opens={opens} headOf={headOf} />;
    case 'pieces':
      return (
        <>
          <Heading of={of} cols={null} headOf={headOf} />
          <Pieces of={of.pieces} opens={opens} held={held} />
        </>
      );
  }
}

/** A part's heading, with what its columns hold on the same line where the sheet has two of them, and under it where it hasn't. */
function Heading({ of, cols, headOf }: { of: PaperPart; cols: { day: string; end: string | null } | null; headOf: ReportSheetProps['headOf'] }) {
  const { title, words } = useSheet();
  const { days, gap, at, over } = useColumns();
  const { heading, lead } = of;
  const grows = useGrowth(words - at, [{ words: heading, as: 'name' }]);
  const more = headOf?.(of);
  const wide = at > 0;
  // They are told where the columns start, so here they are for the eye alone.
  const col = (text: string, end = false) => (
    <Words as="small" weight="400" tone="mute" hidden align={end ? 'end' : 'start'}>
      {text}
    </Words>
  );
  const beside = wide && !lead ? cols : null;
  const under = beside || over ? null : cols;
  return (
    <View style={{ marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        {wide ? <View style={{ width: at, paddingEnd: gap, paddingBottom: 3 }}>{beside ? col(beside.day) : null}</View> : null}
        <View style={{ flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
          <Words as="name" heading={title === 1 ? 2 : 3} landing grows={grows} style={{ flexShrink: 1 }}>
            {heading}
          </Words>
          {more ? <View style={{ marginVertical: -10 }}>{more}</View> : null}
        </View>
        {beside?.end ? <View style={{ flexShrink: 1, maxWidth: '50%', paddingStart: gap, paddingBottom: 3 }}>{col(beside.end, true)}</View> : null}
      </View>
      {lead ? (
        <Words style={{ marginTop: 4, marginStart: at }} balance={false}>
          {lead}
        </Words>
      ) : null}
      {under ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', columnGap: gap, marginTop: 6 }}>
          <View style={{ minWidth: days }}>{col(under.day)}</View>
          {wide && under.end ? <View style={{ flexShrink: 1 }}>{col(under.end, true)}</View> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Two or three facts said large, side by side where there is room; one that has no other beside it stands over them. */
function Facts({ of, opens, headOf }: { of: Extract<PaperPart, { kind: 'facts' }>; opens: Opens | undefined; headOf: ReportSheetProps['headOf'] }) {
  const { c } = useLook();
  const { title } = useSheet();
  const { at } = useColumns();
  const two = at > 0 && of.facts.length > 1;
  const more = headOf?.(of);
  return (
    <View style={{ borderTopWidth: 2, borderColor: c.ink, paddingTop: 14 }}>
      {isWeb ? (
        <Words as="small" heading={title === 1 ? 2 : 3} style={HEARD}>
          {of.heading}
        </Words>
      ) : null}
      {more ? <View style={{ position: 'absolute', end: 0, top: 4, zIndex: 1 }}>{more}</View> : null}
      {of.lead ? (
        <Words style={{ marginBottom: 14 }} balance={false}>
          {of.lead}
        </Words>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 32, rowGap: 24 }}>
        {of.facts.map((fact, i) => (
          <View key={fact.label} style={two && !(of.facts.length % 2 && i === 0) ? { flexGrow: 1, flexShrink: 1, flexBasis: '42%', minWidth: 0 } : { width: '100%' }}>
            <Words as="note" tone="mute" heading={title === 1 ? 3 : 4} balance={false}>
              {fact.label}
            </Words>
            <Said of={fact.value} opens={opens} as="name" balance={false} style={{ marginTop: 2, marginBottom: 6 }} />
            {fact.note ? <Said of={fact.note} opens={opens} as="note" tone="mute" balance={false} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

/** What a part says sentence by sentence, with its tables and its drawings, which take the whole of the sheet's width. */
function Pieces({ of, opens, held }: { of: readonly PaperPiece[]; opens: Opens | undefined; held: Held | null }) {
  const { locale } = useLook();
  const { at } = useColumns();
  return (
    <View style={{ rowGap: 14 }}>
      {grouped(of).map((piece, i) => {
        if (Array.isArray(piece)) return <Lines key={i} of={piece} opens={opens} held={held} />;
        switch (piece.kind) {
          case 'figures':
            return (
              <View key={i} style={{ marginStart: at }}>
                <LaidPart heading="" blocks={[{ type: 'figures', rows: piece.rows.map((r) => ({ label: r.label, value: r.value.text, note: r.note })) }]} />
              </View>
            );
          case 'table':
            return (
              <View key={i} style={{ rowGap: 6 }}>
                {piece.title ? (
                  <Words weight="600" record="whole" balance={false}>
                    {piece.title}
                  </Words>
                ) : null}
                <LaidPart heading="" blocks={[{ type: 'table', header: [...piece.header], rows: piece.rows.map((r) => [...r]) }]} />
              </View>
            );
          case 'chart':
            return <ReportChart key={i} chart={piece.chart} language={locale} />;
        }
      })}
    </View>
  );
}

type Line = Extract<PaperPiece, { kind: 'line' }>;
type Grouped = Exclude<PaperPiece, Line> | Line[];

/** Lines that follow each other are one list. */
function grouped(pieces: readonly PaperPiece[]): Grouped[] {
  const out: Grouped[] = [];
  for (const p of pieces) {
    const last = out.at(-1);
    if (p.kind !== 'line') out.push(p);
    else if (Array.isArray(last)) last.push(p);
    else out.push([p]);
  }
  return out;
}

function Lines({ of, opens, held }: { of: readonly Line[]; opens: Opens | undefined; held: Held | null }) {
  const { c } = useLook();
  const { at } = useColumns();
  return (
    <View role="list" style={{ marginStart: at }}>
      {of.map(({ lead, words, id }, i) => {
        const own = !!held && !held.whole && held.entries.some((e) => e.id === id);
        const said = (
          <Words balance={false}>
            {lead ? <Words weight="600">{lead}</Words> : null}
            <Said of={words} opens={opens} />
          </Words>
        );
        return (
          <View key={i} role="listitem" style={{ paddingVertical: 10, borderTopWidth: 1, borderColor: c.hair }}>
            {own ? <HeldBack>{said}</HeldBack> : said}
          </View>
        );
      })}
    </View>
  );
}
