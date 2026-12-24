import { useState } from 'react';
import { View } from 'react-native';
import { interpolate, organisationPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { useLook, Words } from '../kit';
import { edge } from '../kit/edge';
import { pickDocument } from '../lib/files';
import { uploadOrganisationFile } from '../reports/delivery/data';

interface Refused {
  file: string;
  reasons: readonly string[];
  /** What is wrong stands in the file itself. */
  inFile: boolean;
}

/** Choosing one of the organisation's files and sending it, with every reason the server gives where it doesn't take it. */
export function useUpload(kind: 'templates' | 'logo', types: string[]) {
  const { locale, m } = useLook();
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<Refused | null>(null);
  const upload = async (fields: Record<string, string>, taken: (name: string) => Promise<void>) => {
    const picked = await pickDocument(types);
    if (!picked) return;
    setBusy(true);
    setRefused(null);
    const outcome = await uploadOrganisationFile(kind, picked, fields);
    setBusy(false);
    if (outcome.ok) return taken(outcome.name ?? picked.name);
    if (outcome.reasons) return setRefused({ file: picked.name, reasons: outcome.reasons[locale], inFile: true });
    const why = { too_large: m.reportFiles.templates.tooLarge, not_allowed: m.reportDelivery.organisation.adminsOnly, failed: m.reportDelivery.organisation[kind].failed }[outcome.error];
    setRefused({ file: picked.name, reasons: [why], inFile: false });
  };
  return { busy, refused, upload };
}

/** A file that wasn't taken: every reason in words, and what to do about it. */
export function RefusedFile({ file, reasons, inFile }: Refused) {
  const { c, locale, m } = useLook();
  return (
    <View role="alert" style={[{ gap: 6, padding: 16, borderRadius: corners.choice }, edge(c.late, 2)]}>
      <Words weight="600">{interpolate(m.reportDelivery.organisation.templates.refusedTitle, { file })}</Words>
      {reasons.map((reason) => (
        <Words key={reason} as="note">
          {reason}
        </Words>
      ))}
      {inFile ? (
        <Words as="note" tone="mute">
          {organisationPageWords(locale).reports.fix}
        </Words>
      ) : null}
    </View>
  );
}
