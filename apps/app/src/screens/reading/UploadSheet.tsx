import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { formatNumber } from '@almodeer/i18n';
import { DOCUMENT_KINDS, type DocumentKind } from '@almodeer/domain';
import { pickDocument, uploadDocument, type PickedFile } from '../../lib/files';
import { useTRPC } from '../../lib/trpc';
import { useTheme } from '../../theme/ThemeProvider';
import { Button, Icon, RadioGroup, Sheet, Text, TextField, useToast } from '../../ui';
import { FileTextIcon, UploadSimpleIcon } from '../../ui/icons';

type UploadKind = Exclude<DocumentKind, 'answer'>;
const KINDS = DOCUMENT_KINDS.filter((k): k is UploadKind => k !== 'answer');
const MAX_BYTES = 50 * 1024 * 1024;

/** The file name without its folders and extension, as the server would title it. */
function titleFrom(name: string): string {
  return (name.split(/[\\/]/).pop() ?? name).replace(/\.(pdf|docx?)$/i, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
}

function size(locale: 'en' | 'ar', bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${formatNumber(locale, Math.round(mb * 10) / 10)} MB` : `${formatNumber(locale, Math.max(1, Math.round(bytes / 1024)))} KB`;
}

/** Adds a PDF or Word file to the project. The project manager and co-manager only; the server checks again. */
export function UploadSheet({ open, onClose, projectId, hasContract }: { open: boolean; onClose: () => void; projectId: string; hasContract: boolean }) {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const phone = t.layout === 'phone';
  const [file, setFile] = useState<PickedFile | null>(null);
  const [kind, setKind] = useState<UploadKind>(hasContract ? 'annex' : 'contract');
  const [title, setTitle] = useState('');
  // The title last filled in from a file's name: a title the person typed is never replaced by it.
  const fromFile = useRef('');
  const [error, setError] = useState<string | null>(null);
  const [duplicateOf, setDuplicateOf] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setFile(null);
    setKind(hasContract ? 'annex' : 'contract');
    setTitle('');
    fromFile.current = '';
    setError(null);
    setDuplicateOf(null);
    setBusy(false);
  };
  const close = () => {
    reset();
    onClose();
  };

  const choose = async () => {
    const picked = await pickDocument();
    if (!picked) return;
    setDuplicateOf(null);
    setError(picked.size !== null && picked.size > MAX_BYTES ? t.m.upload.tooLarge : null);
    setFile(picked);
    const previous = fromFile.current;
    const next = titleFrom(picked.name);
    fromFile.current = next;
    setTitle((typed) => (typed.trim() === '' || typed === previous ? next : typed));
  };

  const submit = async () => {
    if (!file) {
      setError(t.m.upload.noFile);
      return;
    }
    setBusy(true);
    const result = await uploadDocument(projectId, file, kind, title);
    setBusy(false);
    if (result.ok) {
      await Promise.all([qc.invalidateQueries(trpc.projects.documents.queryFilter()), qc.invalidateQueries(trpc.reading.state.queryFilter())]);
      toast.success(t.m.upload.added);
      close();
      return;
    }
    setDuplicateOf(result.error === 'duplicate' ? (result.documentId ?? null) : null);
    setError(
      {
        no_file: t.m.upload.noFile,
        too_large: t.m.upload.tooLarge,
        unsupported: t.m.upload.unsupported,
        duplicate: t.m.upload.duplicate,
        not_allowed: t.m.common.notAllowed,
        failed: t.m.upload.failed,
      }[result.error],
    );
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={t.m.upload.title}
      description={t.m.upload.body}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={close} block={phone} />
          <Button label={t.m.upload.submit} variant="primary" icon={UploadSimpleIcon} onPress={() => void submit()} loading={busy} block={phone} />
        </>
      }
    >
      <View
        style={{
          flexDirection: phone ? 'column' : 'row',
          alignItems: phone ? 'stretch' : 'center',
          gap: space[3],
          padding: space[4],
          borderRadius: radius.m,
          borderWidth: 1,
          borderStyle: file ? 'solid' : 'dashed',
          borderColor: t.c.controlLine,
          backgroundColor: t.c.surface,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flex: phone ? undefined : 1 }}>
          <Icon icon={FileTextIcon} size={28} color={t.c.ink} weight="duotone" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="body" weight="500" autoDirection numberOfLines={2}>
              {file ? file.name : t.m.upload.none}
            </Text>
            {file?.size ? (
              <Text variant="footnote" tone="muted" tabular>
                {size(t.locale, file.size)}
              </Text>
            ) : null}
          </View>
        </View>
        <Button label={file ? t.m.upload.change : t.m.upload.choose} onPress={() => void choose()} block={phone} />
      </View>
      {error ? (
        <View style={{ gap: space[1] }}>
          <Text variant="footnote" tone="danger" role="alert">
            {error}
          </Text>
          {duplicateOf ? (
            <View style={{ flexDirection: 'row' }}>
              <Button
                label={t.m.upload.openDuplicate}
                variant="quiet"
                size="small"
                onPress={() => {
                  close();
                  router.push(`/plan/documents/${duplicateOf}`);
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      <TextField label={t.m.upload.titleLabel} help={t.m.upload.titleHelp} value={title} onChangeText={setTitle} maxLength={200} />
      <RadioGroup label={t.m.upload.kind} value={kind} options={KINDS.map((k) => ({ value: k, label: t.m.documentKinds[k] }))} onChange={setKind} />
    </Sheet>
  );
}
