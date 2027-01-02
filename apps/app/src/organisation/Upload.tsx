import { useState } from 'react';
import { View } from 'react-native';
import { interpolate, organisationPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { useLook, Words } from '../kit';
import { edge } from '../kit/edge';
import { pickDocument } from '../lib/files';
import { saveErrorText, whyNotTaken } from '../lib/readErrorText';
import { uploadOrganisationFile, useRefreshDelivery } from '../reports/delivery/data';
import { useGoOn } from '../state/goOn';
import { saidOf } from '../state/useLost';

interface Refused {
  file: string;
  reasons: readonly string[];
  /** What is wrong stands in the file itself. */
  inFile: boolean;
  /** No answer came, so it may have been added after all. */
  unsure?: boolean;
}

/** Choosing one of the organisation's files and sending it, with every reason the server gives where it doesn't take it. Somebody who has closed the panel by then is told in a message. */
export function useUpload(kind: 'templates' | 'logo', types: string[]) {
  const { locale, m } = useLook();
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<Refused | null>(null);
  const atPress = useGoOn();
  const refresh = useRefreshDelivery();
  const upload = async (fields: Record<string, string>, taken: (name: string) => Promise<void>) => {
    const picked = await pickDocument(types);
    if (!picked) return;
    const goOn = atPress();
    const refuse = (why: Omit<Refused, 'file'>) => goOn(() => setRefused({ file: picked.name, ...why }), saidOf(locale, picked.name, why.reasons.join(' ')), 'error');
    setBusy(true);
    setRefused(null);
    const outcome = await uploadOrganisationFile(kind, picked, fields);
    setBusy(false);
    if (outcome.ok) return taken(outcome.name ?? picked.name);
    if (outcome.reasons) return refuse({ reasons: outcome.reasons[locale], inFile: true });
    if (outcome.unanswered) {
      refuse({ reasons: [saveErrorText({ m }, outcome.unanswered)], inFile: false, unsure: true });
      // Whether it is there shows on the page.
      return void refresh();
    }
    const why = whyNotTaken(m, { too_large: m.reportFiles.templates.tooLarge, not_allowed: m.reportDelivery.organisation.adminsOnly, failed: m.reportDelivery.organisation[kind].failed }, outcome.error, outcome.refused);
    refuse({ reasons: [why], inFile: false });
  };
  return { busy, refused, upload };
}

/** A file that wasn't taken: every reason in words, and what to do about it, where the reason doesn't say that itself. */
export function RefusedFile({ file, reasons, inFile, unsure = false }: Refused) {
  const { c, locale, m } = useLook();
  const { pdf, macros, encrypted, tooLarge, unsupported, unreadable, noFields } = m.reportFiles.templates;
  const told = new Set([pdf, macros, encrypted, tooLarge, unsupported, unreadable, noFields]);
  return (
    <View role="alert" style={[{ gap: 6, padding: 16, borderRadius: corners.choice }, edge(c.late, 2)]}>
      <Words weight="600" record={unsure ? 'whole' : undefined}>
        {unsure ? file : interpolate(m.reportDelivery.organisation.templates.refusedTitle, { file })}
      </Words>
      {reasons.map((reason) => (
        <Words key={reason} as="note">
          {reason}
        </Words>
      ))}
      {inFile && !reasons.every((reason) => told.has(reason)) ? (
        <Words as="note" tone="mute">
          {organisationPageWords(locale).reports.fix}
        </Words>
      ) : null}
    </View>
  );
}
