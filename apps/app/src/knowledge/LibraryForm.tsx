/**
 * Adding to the Library, or changing an item (docs/knowledge-and-archive.md section 15): each kind's
 * own fields, its tags, a review date for the kinds kept true by one (a year on when left empty), and
 * links to files the person reads in their projects. A contact holds facts only, and its field says so.
 * A template file is uploaded first and kept as it is: Almodeer never fills it. The server checks each
 * kind again; nothing here is drafted by Deputy.
 */
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { REVIEWED_KINDS, type KnowledgeKind, type KnowledgeLink } from '@almodeer/domain';
import { shownOfLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { API_URL } from '../lib/config';
import { pickDocument } from '../lib/files';
import { faultOf, saveErrorText } from '../lib/readErrorText';
import { httpStatus, orgHeaders, useTRPC } from '../lib/trpc';
import { Chip } from '../plan/TaskSheet';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Text, TextField, useToast } from '../ui';
import { DateField } from '../plan/DatePicker';
import { useLibrary, useRefreshKnowledge, type ItemDetail } from './data';
import { tagsFrom } from './words';

type Stored = { fileKey: string; sha256: string; fileName: string; contentType: string; sizeBytes: number };

const MAX_TEMPLATE_MB = 50;
/** The files offered to link at once. */
const MAX_FILES = 20;

/** Sends a template file to the Library's store; the server refuses a guest and a file over the limit. */
async function uploadTemplate(picked: Awaited<ReturnType<typeof pickDocument>>): Promise<Stored | null> {
  if (!picked) return null;
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  // React Native's FormData reads a file part from a URI.
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  const response = await fetch(`${API_URL}/api/knowledge/files`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders() });
  if (!response.ok) return null;
  return (await response.json()) as Stored;
}

export function LibraryForm({ kind, item, onDone, onCancel }: { kind: KnowledgeKind; item?: ItemDetail | null; onDone: (id: string) => void; onCancel: () => void }) {
  const t = useTheme();
  const k = t.m.knowledge.library;
  const fl = k.fields;
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshKnowledge();
  const phone = t.layout === 'phone';
  const existing = item?.item ?? null;
  const f = (existing?.fields ?? {}) as Record<string, unknown>;
  const s = (key: string) => (typeof f[key] === 'string' ? (f[key] as string) : '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [english, setEnglish] = useState(s('english'));
  const [arabic, setArabic] = useState(s('arabic'));
  const [organisation, setOrganisation] = useState(s('organisation'));
  const [roleTitle, setRoleTitle] = useState(s('roleTitle'));
  const [email, setEmail] = useState(s('email'));
  const [phoneNumber, setPhoneNumber] = useState(s('phone'));
  const [askAbout, setAskAbout] = useState(s('askAbout'));
  const [client, setClient] = useState(s('client'));
  const [tags, setTags] = useState((existing?.tags ?? []).join(t.locale === 'ar' ? '، ' : ', '));
  const [reviewOn, setReviewOn] = useState<string | null>(existing?.reviewOn ?? null);
  const today = useLibrary().data?.today ?? null;
  const [links, setLinks] = useState<KnowledgeLink[]>(() => (item?.links ?? []).filter((l) => l.reads && l.targetId).map((l) => ({ type: l.type, id: l.targetId! })));
  const [file, setFile] = useState<Stored | null>(null);
  const [uploading, setUploading] = useState(false);
  const [tried, setTried] = useState(false);
  const linkable = useQuery(trpc.knowledge.linkable.queryOptions(undefined, { enabled: kind === 'guide' || kind === 'client_question' }));
  const save = useMutation(
    trpc.knowledge.save.mutationOptions({
      onSuccess: async (r) => {
        await refresh();
        onDone(r.id);
      },
      onError: (e) => toast.error(httpStatus(e) === 409 ? k.changed : faultOf(e) === 'ours' ? k.saveError : saveErrorText(t, e)),
    }),
  );
  const reviewed = REVIEWED_KINDS.includes(kind);
  const name = kind === 'term' ? english.trim() || arabic.trim() : title.trim();
  /** The fields this kind cannot be kept without, as they are written now. */
  const needed: Partial<Record<keyof typeof k.write, string>> = {
    term: { english, arabic, meaning: body },
    guide: { title, body },
    contact: { name: title, organisation, askAbout },
    client_question: { question: title, client, answer: body },
    template_file: { title, file: file?.fileName ?? s('fileName') },
  }[kind];
  const missing = (field: keyof typeof k.write) => (tried && !needed[field]?.trim() ? k.write[field] : null);
  const fields = (): Record<string, unknown> => {
    switch (kind) {
      case 'term':
        return { english: english.trim(), arabic: arabic.trim() };
      case 'contact':
        return { organisation: organisation.trim(), roleTitle: roleTitle.trim() || null, email: email.trim() || null, phone: phoneNumber.trim() || null, askAbout: askAbout.trim() };
      case 'client_question':
        return { client: client.trim() };
      case 'template_file':
        return file ?? (existing ? { ...existing.fields } : {});
      default:
        return {};
    }
  };
  const submit = () => {
    setTried(true);
    if (Object.values(needed).some((v) => !v.trim())) return;
    save.mutate({
      id: existing?.id ?? null,
      version: existing?.version ?? null,
      item: { kind, title: name, body: kind === 'contact' ? '' : body, fields: fields(), tags: tagsFrom(tags), reviewOn: reviewed ? reviewOn : null, links: kind === 'guide' || kind === 'client_question' ? links : [] },
    });
  };
  const choose = async () => {
    setUploading(true);
    try {
      const picked = await pickDocument(['*/*']);
      if (picked && picked.size !== null && picked.size > MAX_TEMPLATE_MB * 1024 * 1024) {
        toast.error(k.sizeLimit);
        return;
      }
      const stored = await uploadTemplate(picked);
      if (picked && !stored) toast.error(k.uploadError);
      if (stored) {
        setFile(stored);
        if (!title.trim()) setTitle(stored.fileName.replace(/\.[a-z0-9]+$/i, ''));
      }
    } catch (e) {
      toast.error(saveErrorText(t, e));
    } finally {
      setUploading(false);
    }
  };
  // The files the item already links come first, so none of them is among those left out.
  const linkedBefore = new Set((item?.links ?? []).map((l) => l.targetId));
  const files = [...(linkable.data?.files ?? [])].sort((a, b) => Number(linkedBefore.has(b.id)) - Number(linkedBefore.has(a.id)));
  const cut = shownOfLine(t.locale, Math.min(files.length, MAX_FILES), linkable.data?.count ?? 0);
  const toggle = (id: string) => setLinks((now) => (now.some((l) => l.id === id) ? now.filter((l) => l.id !== id) : [...now, { type: 'source_document', id }]));
  return (
    <View style={{ gap: space[4] }}>
      {kind === 'term' ? (
        <>
          <TextField label={fl.english} value={english} onChangeText={setEnglish} maxLength={120} error={missing('english')} />
          <TextField label={fl.arabic} value={arabic} onChangeText={setArabic} maxLength={120} error={missing('arabic')} />
          <TextField label={fl.meaning} value={body} onChangeText={setBody} maxLength={500} multiline error={missing('meaning')} />
        </>
      ) : null}
      {kind === 'guide' ? (
        <>
          <TextField label={fl.title} value={title} onChangeText={setTitle} maxLength={300} error={missing('title')} />
          <TextField label={fl.body} help={fl.bodyHint} value={body} onChangeText={setBody} maxLength={8000} multiline error={missing('body')} />
        </>
      ) : null}
      {kind === 'contact' ? (
        <>
          <TextField label={fl.name} value={title} onChangeText={setTitle} maxLength={300} error={missing('name')} />
          <TextField label={fl.organisation} value={organisation} onChangeText={setOrganisation} maxLength={200} error={missing('organisation')} />
          <TextField label={fl.roleTitle} value={roleTitle} onChangeText={setRoleTitle} maxLength={200} />
          <TextField label={fl.email} value={email} onChangeText={setEmail} maxLength={254} keyboardType="email-address" autoCapitalize="none" />
          <TextField label={fl.phone} value={phoneNumber} onChangeText={setPhoneNumber} maxLength={40} keyboardType="phone-pad" />
          <TextField label={fl.askAbout} help={fl.askAboutHint} value={askAbout} onChangeText={setAskAbout} maxLength={200} error={missing('askAbout')} />
        </>
      ) : null}
      {kind === 'client_question' ? (
        <>
          <TextField label={fl.question} value={title} onChangeText={setTitle} maxLength={300} multiline error={missing('question')} />
          <TextField label={fl.client} value={client} onChangeText={setClient} maxLength={200} error={missing('client')} />
          <TextField label={fl.answer} value={body} onChangeText={setBody} maxLength={2000} multiline error={missing('answer')} />
        </>
      ) : null}
      {kind === 'template_file' ? (
        <>
          <View style={{ gap: space[2], alignItems: 'flex-start' }}>
            <Text variant="footnote" weight="600">
              {fl.file}
            </Text>
            {file || existing ? (
              <Text variant="body" autoDirection>
                {file?.fileName ?? s('fileName')}
              </Text>
            ) : null}
            <Button label={fl.chooseFile} variant="secondary" loading={uploading} onPress={() => void choose()} />
            {missing('file') ? (
              <Text variant="footnote" tone="danger">
                {k.write.file}
              </Text>
            ) : null}
          </View>
          <TextField label={fl.title} value={title} onChangeText={setTitle} maxLength={300} error={missing('title')} />
          <TextField label={fl.description} value={body} onChangeText={setBody} maxLength={500} multiline />
        </>
      ) : null}
      <TextField label={t.m.knowledge.tags.label} help={t.m.knowledge.tags.hint} value={tags} onChangeText={setTags} maxLength={440} />
      {/* The review date is chosen on the calendar, as every date in a form is; left empty, the server sets it a year on. */}
      {reviewed && today ? <DateField label={fl.reviewOn} value={reviewOn} onChange={setReviewOn} help={k.reviewEmpty} days={{ today, weekStart: 0 }} /> : null}
      {(kind === 'guide' || kind === 'client_question') && linkable.data ? (
        <View style={{ gap: space[1] }}>
          <Text variant="footnote" weight="600">
            {k.linkFile}
          </Text>
          {files.length === 0 ? (
            <Text variant="footnote" tone="muted">
              {k.noLinkable}
            </Text>
          ) : (
            <>
              <View role="group" aria-label={k.linkFile} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
                {files.slice(0, MAX_FILES).map((d) => (
                  <Chip key={d.id} role="checkbox" label={`${d.title} · ${d.project}`} selected={links.some((l) => l.id === d.id)} onPress={() => toggle(d.id)} />
                ))}
              </View>
              {cut ? (
                <Text variant="footnote" tone="muted">
                  {cut}
                </Text>
              ) : null}
            </>
          )}
        </View>
      ) : null}
      <Text variant="footnote" tone="muted">
        {k.noDeputy}
      </Text>
      <View style={{ flexDirection: phone ? 'column' : 'row', gap: space[2], justifyContent: 'flex-end' }}>
        <Button label={t.m.common.cancel} onPress={onCancel} block={phone} />
        <Button label={k.save} variant="primary" loading={save.isPending} onPress={submit} block={phone} />
      </View>
    </View>
  );
}
