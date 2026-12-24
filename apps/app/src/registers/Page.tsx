/** What a proposed change to a register needs wherever it is shown: where it came from, and the reason it is set aside. */
import { useState } from 'react';
import type { Messages } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Sheet, TextField } from '../ui';

/** Where a proposal came from, in words. */
export function proposalOrigin(m: Messages, origin: 'deputy' | 'code' | 'plan'): string {
  return { deputy: m.registerPages.proposals.fromDeputy, code: m.registerPages.proposals.fromCode, plan: m.registerPages.proposals.fromPlan }[origin];
}

/**
 * Asks for the reason a confirmed row is set aside (1 to 500 characters), saying what setting aside
 * does, before anything is changed (section 8).
 */
export function ReasonSheet({
  open,
  title,
  body,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const [reason, setReason] = useState('');
  const ready = reason.trim().length > 0;
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      title={title}
      description={body}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onCancel} block={phone} />
          <Button label={confirmLabel} variant="destructive" disabled={!ready} loading={busy} block={phone} onPress={() => ready && onConfirm(reason.trim())} />
        </>
      }
    >
      <TextField label={t.m.registerPages.sheet.reason} value={reason} onChangeText={setReason} maxLength={500} multiline />
    </Sheet>
  );
}
