/**
 * The shared visual set (docs/design-system.md section 14.6): geometry and layout for each visual,
 * from plain data and a width, with no renderer. The app draws these with react-native-svg; the
 * exports will draw the same layouts as SVG.
 */
export * from './sizes';
export { clamp, curve, estimateTextWidth, LABEL_SLACK, labelRoom, mirrorSpan, mirrorX, polyline, round } from './geometry';
export type { Point } from './geometry';
export { dayNumber, isoOfDay, monthStarts } from './time';
export { proportionalWidths, WORK_PARTS } from './workBar';
export type { WorkPartKind } from './workBar';
export { LABEL_WRAP, layoutMilestoneList, layoutMilestoneTrack, milestoneLabelRoom, milestoneStates, monthGridlines, monthTicks, packLabels, trackX } from './milestones';
export type { LabelAlign, MilestoneInput, MilestoneMark, MilestoneRow, MilestoneState, MilestoneTrackLayout, MonthTick, PlacedLabel } from './milestones';
export { foldLevel, layoutRiskMap, spreadMarkers } from './riskMap';
export type { RiskCell, RiskInput, RiskMapLayout, RiskMarker, RiskScale } from './riskMap';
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
export { layoutFinishForecast, likelyRadius } from './forecast';
export type { FinishForecastInput, FinishForecastLayout, ForecastState } from './forecast';
export { budgetForecastSvg, finishForecastSvg, milestoneTrackSvg, wrapWords } from './svgReport';
export type { BudgetForecastWords, FinishForecastWords, TrackMilestoneInput } from './svgReport';
export { DATE_DOT, layoutDateLine } from './dateLine';
export type { DateLineLayout, DateMarkInput, PlacedDateMark } from './dateLine';
export { CHANGE_PART_ROLE, layoutPartsBar } from './partsBar';
export type { PartInput as BarPartInput, PartsBarLayout, PlacedPart as PlacedBarPart } from './partsBar';
export { dateLineSvg, lineBarsSvg, partsBarSvg, roleHex } from './svgMoney';
export { AGILE_HEIGHTS, layoutBurndown, layoutBurnup, layoutVelocity } from './agile';
export type { BurndownInput, BurndownLabelWidths, BurndownLayout, BurnupInput, BurnupLabelWidths, BurnupLayout, ChartLabel, PlotBox, VelocityInput, VelocityLabelWidths, VelocityLayout } from './agile';
export { burndownSvg, burnupSvg, velocitySvg } from './svgAgile';
export type { BurndownWords, BurnupWords, VelocityWords } from './svgAgile';
export { flowDaysShown, FLOW_HEIGHTS, FLOW_WEEKS, flowRoles, layoutFlowOverTime } from './flow';
export type { FlowOverTimeInput, FlowOverTimeLayout } from './flow';
export * from './draw';
export * from './draw/tile';
