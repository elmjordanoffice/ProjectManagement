export * from './format';
export * from './clauseLabel';
export * from './arabicJoin';
export * from './registerWords';
export { en, type Messages } from './messages/en';
export { ar } from './messages/ar';
import { en } from './messages/en';
import { ar } from './messages/ar';
import type { Locale } from './format';

export function messages(locale: Locale) {
  return locale === 'ar' ? ar : en;
}
export { openCountsText, openIssuesText, reviewDoneText } from './readinessWords';
export { budgetAmount, budgetDriverText, budgetSentence, codeOptionText, decisionQuestion, changeSentence, decisionSentence, type ChangeStatusKey, type DecisionReader } from './moneyWords';
export * from './reportingWords';
export * from './sinceWords';
export * from './sponsorWords';
export * from './agileWords';
export * from './jiraWords';
export * from './flowWords';
export * from './knowledgeWords';
export * from './askWords';
export * from './archiveWords';
export * from './foresightWords';
export * from './rehearsalWords';
export * from './reviewWords';
export * from './portfolioWords';
export * from './benefitWords';
export * from './closureWords';
export * from './todayAllWords';
export * from './keptWords';
export * from './names';
export * from './troubleWords';
export * from './finishWords';
export * from './planWords';
