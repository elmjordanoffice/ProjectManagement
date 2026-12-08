/**
 * The shared visual set (docs/design-system.md section 14.6): geometry and layout for each visual,
 * from plain data and a width, with no renderer. The app draws these with react-native-svg; the
 * exports will draw the same layouts as SVG.
 */
export * from './sizes';
export { arcPath, clamp, curve, estimateTextWidth, mirrorSpan, mirrorX, polar, polyline, round } from './geometry';
export type { Point } from './geometry';
export { dayNumber, isoOfDay, minutesOf, monthStarts } from './time';
export { layoutArcRing, layoutRing, RING_SEGMENT_LIMIT, workloadRing } from './ring';
export type { RingLayout, RingSegment, WorkloadRing } from './ring';
export { layoutWorkBar, proportionalWidths, WORK_PART_ROLE, WORK_PARTS, workPartVector } from './workBar';
export type { WorkBarLayout, WorkCounts, WorkLabel, WorkLabelGroup, WorkPart, WorkPartKind } from './workBar';
export { layoutMilestoneList, layoutMilestoneTrack, milestoneStates, monthTicks, packLabels, trackX } from './milestones';
export type { MilestoneInput, MilestoneMark, MilestoneRow, MilestoneState, MilestoneTrackLayout, PlacedLabel } from './milestones';
export { assignLanes, dayWindow, groupByDay, layoutTimeBlocks } from './timeBlocks';
export type { DayWindow, PlacedBlock, TimeBlocksLayout, TimeEvent } from './timeBlocks';
export { chainLevels, layoutChain, longestChain } from './chain';
export type { ChainLayout, ChainLinkInput, PlacedChainLink, PlacedChainNode } from './chain';
export { layoutLifecycle, stageStates } from './lifecycle';
export type { LifecycleLayout, LifecycleStage, StageState } from './lifecycle';
export { foldLevel, layoutRiskMap, spreadMarkers } from './riskMap';
export type { RiskCell, RiskInput, RiskMapLayout, RiskMarker, RiskScale } from './riskMap';
export { layoutPeople, orderPeople } from './people';
export type { PeopleLayout, PersonInput, PlacedPerson } from './people';
export { layoutThumbnails, PAGE_RATIO } from './thumbnails';
export type { ThumbnailGridLayout } from './thumbnails';
export { layoutBudgetBars, layoutLineBars } from './budget';
export type { BudgetBarsLayout, LineBar, LineBarInput, LineBarsLayout, MoneyBar } from './budget';
export { DATE_DOT, layoutDateLine } from './dateLine';
export type { DateLineLayout, DateMarkInput, PlacedDateMark } from './dateLine';
export { layoutPartsBar } from './partsBar';
export type { PartInput, PartsBarLayout, PlacedPart } from './partsBar';
export { budgetBarsSvg, dateLineSvg, lineBarsSvg, partsBarSvg, roleHex } from './svg';
