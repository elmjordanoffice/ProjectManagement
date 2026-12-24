/** What a paper is made of beside its frame (`Paper`): its sheet's title, pages, headings and clauses, its outline, and finding words in it; and a file shown as its own first page. */
export { Clause, type ClauseNote, type ClauseProps } from './Clause';
export { Dotted, type DottedProps } from './Dotted';
export { FindField, type FindFieldProps } from './FindField';
export { OnFoot } from './OnFoot';
export { Outline, OutlineChip, type OutlinePart } from './Outline';
export { placesOf, type Hit, type Marked } from './runs';
export { PageStart, SheetHeading, SheetTitle } from './Sheet';
export { useSpots, type Spots } from './spots';
export { Cover, coverHeight, fit, NoCover, type CoverLine, type CoverOf, type CoverProps } from './Cover';
export { Filed, FiledRow, type FiledProps } from './Filed';
export { Chosen, DropPlace, type DropPlaceProps } from './DropPlace';
export { LaidPart, Letterhead, SheetFoot, SheetLead, type LaidBlock } from './Laid';
export { PaperSteps, type PaperStep } from './PaperSteps';
export { Margin, useMargin } from './Margin';
export { OnInk, Typed, type TypedAsk, type TypedProps } from './Typed';
export { PaperMore } from './PaperMore';
export { NoteCard } from './NoteCard';
export { StoredPages, type StoredPage } from './StoredPages';
