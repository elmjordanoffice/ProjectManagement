/**
 * The shared visual set (docs/design-system.md section 14.6): geometry and layout for each visual,
 * from plain data and a width, with no renderer. The app draws these with react-native-svg; the
 * exports will draw the same layouts as SVG.
 */
export * from './sizes';
export { arcPath, clamp, curve, estimateTextWidth, LABEL_SLACK, labelRoom, mirrorSpan, mirrorX, polar, polyline, round, wrappedLines } from './geometry';
export type { Point } from './geometry';
export { dayNumber, isoOfDay, minutesOf, monthStarts } from './time';
export { layoutArcRing, layoutRing, RING_SEGMENT_LIMIT, workloadRing } from './ring';
export type { RingLayout, RingSegment, WorkloadRing } from './ring';
export { layoutWorkBar, proportionalWidths, WORK_PART_ROLE, WORK_PARTS, workPartVector } from './workBar';
export type { WorkBarLayout, WorkCounts, WorkLabel, WorkLabelGroup, WorkPart, WorkPartKind } from './workBar';
export { LABEL_WRAP, layoutMilestoneList, layoutMilestoneTrack, milestoneLabelRoom, milestoneStates, monthGridlines, monthTicks, packLabels, trackX } from './milestones';
export type { LabelAlign, MilestoneInput, MilestoneMark, MilestoneRow, MilestoneState, MilestoneTrackLayout, MonthTick, PlacedLabel } from './milestones';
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
export { layoutPartsBars } from './partsBars';
export type { BarInput, PartInput, PartsBarsLayout, PlacedBar, PlacedPart } from './partsBars';
export { axisX, dateWindow, DOT, layoutDateDots, layoutLanes } from './dateDots';
export type { DateDotsLayout, DateMark, LaneInput, LanesLayout, PlacedDot, Tick } from './dateDots';
export { layoutStakeholderMap, quarterOf } from './stakeholderMap';
export type { MoreDot, PlacedStakeholder, QuarterKey, StakeholderInput, StakeholderMapLayout, StakeLevel } from './stakeholderMap';
export { layoutStepTracks, STEP_DOT } from './stepTracks';
export type { PlacedStep, PlacedTrack, StepTrackInput, StepTracksLayout } from './stepTracks';
export { layoutBenefitLinks } from './benefitLinks';
export type { BenefitInput, BenefitLinksLayout, PlacedBox } from './benefitLinks';
export { benefitLinksSvg, dateDotsSvg, lanesSvg, partsBarsSvg, riskMapSvg, stakeholderMapSvg, stepTracksSvg } from './svg';
export type { SvgVisual } from './svg';
export { layoutBudgetChart, layoutLineBars } from './budget';
export type { BudgetBarsLayout, BudgetChartLayout, BudgetLabel, ForecastBar, LineBar, LineBarInput, LineBarsLayout, MoneyBar } from './budget';
export { layoutFinishForecast, layoutTrend } from './forecast';
export type { FinishForecastInput, FinishForecastLayout, ForecastState, TrendLayout } from './forecast';
export { budgetForecastSvg, finishForecastSvg, milestoneTrackSvg, wrapWords } from './svgReport';
export type { BudgetForecastWords, FinishForecastWords, TrackMilestoneInput } from './svgReport';
export { DATE_DOT, layoutDateLine } from './dateLine';
export type { DateLineLayout, DateMarkInput, PlacedDateMark } from './dateLine';
export { CHANGE_PART_ROLE, layoutPartsBar } from './partsBar';
export type { PartInput as BarPartInput, PartsBarLayout, PlacedPart as PlacedBarPart } from './partsBar';
export { dateLineSvg, lineBarsSvg, partsBarSvg, roleHex } from './svgMoney';
export { CHECK_MARK, healthRingColumns, layoutHealthRings, RING_LABEL_GAP } from './health';
export type { CheckMark, HealthRingsLayout, PlacedHealthRing } from './health';
export { AGILE_HEIGHTS, layoutBurndown, layoutBurnup, layoutVelocity } from './agile';
export type { BurndownInput, BurndownLabelWidths, BurndownLayout, BurnupInput, BurnupLabelWidths, BurnupLayout, ChartLabel, PlotBox, VelocityInput, VelocityLabelWidths, VelocityLayout } from './agile';
export { burndownSvg, burnupSvg, velocitySvg } from './svgAgile';
export type { BurndownWords, BurnupWords, VelocityWords } from './svgAgile';
