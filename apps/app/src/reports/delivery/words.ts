/**
 * What the delivery sheets work out before they show it (docs/reports-and-sponsor.md sections 12.5 to
 * 12.8): each live link's history line, the organisation templates offered for the format and
 * language chosen, a recipient's label and why a role cannot read a report. Pure, so each is tested.
 */
import { shareChoices, templateFits, type ReportFormat, type ReportLanguage, type RoleRefusal, type ShareRole, type TemplateType } from '@almodeer/domain';
import { formatDate, interpolate, pluralise, shareRefusalLine, type Locale, type Messages } from '@almodeer/i18n';
import { isolate, personName } from '../../plan/format';

export interface LinkHistory {
  madeBy: string;
  madeOn: string;
  expiresOn: string;
  revokedOn: string | null;
  state: 'live' | 'expired' | 'revoked';
  opens: number;
  lastOpenedOn: string | null;
}

const long = (locale: Locale, day: string) => formatDate(locale, day, 'long');

/**
 * "Link made by Layla Haddad on 10 March 2027, expires 17 March 2027; opened 2 times, last on 10 March
 * 2027." Before the first open it ends "not opened yet"; an expired or revoked link says so.
 */
export function linkLine(locale: Locale, m: Messages, link: LinkHistory): string {
  const w = m.reportDelivery.links;
  const opens = link.opens > 0 && link.lastOpenedOn ? pluralise(locale, w.opens, link.opens, { last: long(locale, link.lastOpenedOn) }) : w.notOpened;
  const name = personName(locale, link.madeBy);
  const made = long(locale, link.madeOn);
  if (link.state === 'revoked' && link.revokedOn) return interpolate(w.line.revoked, { name, made, revoked: long(locale, link.revokedOn), opens });
  return interpolate(link.state === 'expired' ? w.line.expired : w.line.live, { name, made, expires: long(locale, link.expiresOn), opens });
}

export interface TemplateOption {
  id: string;
  name: string;
  type: TemplateType;
  language: ReportLanguage;
}

/** The organisation templates offered for a format and language, the one the report was prepared with first. */
export function templatesFor(templates: readonly TemplateOption[], choice: { format: ReportFormat; language: ReportLanguage }, preparedWith: string | null): TemplateOption[] {
  const fit = templates.filter((t) => templateFits(t, choice));
  return [...fit.filter((t) => t.id === preparedWith), ...fit.filter((t) => t.id !== preparedWith)];
}

/** "sarab-report (Word)", the name in its own direction. */
export function templateLabel(locale: Locale, m: Messages, template: Pick<TemplateOption, 'name' | 'type'>): string {
  return interpolate(m.reportDelivery.export.templateOption, { name: isolate(locale, template.name), kind: m.reportDelivery.export.templateKind[template.type] });
}

/** "Salma Rahman, Qamar Health Cluster". */
export function recipientLabel(locale: Locale, m: Messages, recipient: { name: string; party: string }): string {
  return interpolate(m.reportDelivery.send.recipient, { name: personName(locale, recipient.name), party: isolate(locale, recipient.party) });
}

/** Each role that may be ticked to read the report in the app, with the words of each reason it is refused for. */
export function shareTicks(locale: Locale, refusals: readonly RoleRefusal[]): { role: ShareRole; reasons: string[] }[] {
  return shareChoices(refusals).map((c) => ({
    role: c.role,
    reasons: c.role === 'sponsor' ? [] : c.refused.map((r) => shareRefusalLine(locale, c.role as 'team' | 'observer', r)),
  }));
}

/** The ticks still allowed once the refused ones are taken out, so a refused role is never sent. */
export function allowedShare(selected: readonly ShareRole[], refusals: readonly RoleRefusal[]): ShareRole[] {
  return selected.filter((role) => !refusals.some((r) => r.role === role));
}

/** A report's title in the reader's language when it is written in it, otherwise its document's own title. */
export function titleIn(locale: Locale, report: { title: string; titles: { en?: string; ar?: string } | null }): string {
  return report.titles?.[locale] ?? report.title;
}
