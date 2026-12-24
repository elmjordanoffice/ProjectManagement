/**
 * What giving a report away works out before it shows it (docs/reports-and-sponsor.md sections 12.5 to 12.8): the
 * organisation's templates for the format and language chosen, and why a role can't read a report. Pure, so each is tested.
 */
import { shareChoices, templateFits, type ReportFormat, type ReportLanguage, type RoleRefusal, type ShareRole, type TemplateType } from '@almodeer/domain';
import { interpolate, shareRefusalLine, type Locale, type Messages } from '@almodeer/i18n';
import { isolate } from '../../plan/format';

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
