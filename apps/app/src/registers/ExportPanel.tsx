/**
 * Exporting a register (docs/spaces-and-registers.md section 14): Excel, Word or PDF, in English or Arabic, from a link
 * the server signs for five minutes after checking who may read it. Where some entries are internal, the project manager
 * may leave them out, and the file says so.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Locale } from '@almodeer/i18n';
import { Answers, Done, Go, NotSaved, Panel, useLook, Words } from '../kit';
import { openFileLink } from '../lib/files';

export type ExportFormat = 'xlsx' | 'docx' | 'pdf';

export interface ExportAsked {
  format: ExportFormat;
  language: Locale;
  /** Only the entries that are safe to share outside. */
  externalOnly: boolean;
}

export interface ExportPanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** What the file holds and what it leaves out, in a sentence or two. */
  holds?: string;
  /** Leaving the internal entries out is offered. */
  external?: boolean;
  /** The kinds of file it comes as; all three where nothing is said. */
  formats?: readonly ExportFormat[];
  /** The language it is offered in first, where that isn't the reader's: the one the page shows it in. */
  language?: Locale;
  link: (asked: ExportAsked) => Promise<{ url: string }>;
}

export function ExportPanel({ open, onClose, title, holds, external = false, formats = ['xlsx', 'docx', 'pdf'], language: first, link }: ExportPanelProps) {
  const { locale, m } = useLook();
  const e = { ...m.registerPages.exports, ...m.exportPanel };
  const [format, setFormat] = useState<ExportFormat>(formats[0]!);
  const [language, setLanguage] = useState<Locale>(first ?? locale);
  const [which, setWhich] = useState<'all' | 'outside'>('all');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  /** It stays open, so the other kind of file, or the same one in the other language, is one more press. */
  const [made, setMade] = useState<ExportFormat | null>(null);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setMade(null);
  }
  const download = async () => {
    setBusy(true);
    setFailed(null);
    setMade(null);
    try {
      await openFileLink((await link({ format, language, externalOnly: external && which === 'outside' })).url);
      setMade(format);
    } catch (error) {
      setFailed(error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel
      open={open}
      onClose={onClose}
      title={title}
      foot={
        <>
          {failed ? <NotSaved asked="file" error={failed} /> : null}
          {made ? (
            <View role="status">
              <Done words={e.made[made]} />
            </View>
          ) : null}
          <Go wide waiting={busy} onPress={() => void download()}>
            {busy ? e.preparing : e.download}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        {holds ? <Words tone="mute">{holds}</Words> : null}
        <Asked name={e.format}>
          <Answers
            label={e.format}
            answers={formats.map((id) => ({ id, words: { xlsx: e.excel, docx: e.word, pdf: e.pdf }[id] }))}
            chosen={format}
            onAnswer={setFormat}
          />
        </Asked>
        <Asked name={e.language}>
          <Answers
            label={e.language}
            answers={[
              { id: 'en', words: e.english },
              { id: 'ar', words: e.arabic },
            ]}
            chosen={language}
            onAnswer={setLanguage}
          />
        </Asked>
        {external ? (
          <Asked name={e.which}>
            <Answers
              label={e.which}
              answers={[
                { id: 'all', words: e.everything },
                { id: 'outside', words: e.externalOnly },
              ]}
              chosen={which}
              onAnswer={setWhich}
            />
            <Words as="small" tone="mute" style={{ marginTop: 8 }}>
              {e.externalHint}
            </Words>
          </Asked>
        ) : null}
      </View>
    </Panel>
  );
}

function Asked({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View>
      <Words as="note" weight="600" style={{ marginBottom: 8 }}>
        {name}
      </Words>
      {children}
    </View>
  );
}
