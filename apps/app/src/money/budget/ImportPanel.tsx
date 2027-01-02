import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { COST_COLUMNS, mappingComplete, type CostColumn, type CostMapping, type RowChoice } from '@almodeer/domain';
import { budgetDay, budgetPageWords, formatDate, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { Act, Acts, Facts, Go, Heading, Loading, NotLoaded, NotSaved, Panel, PickField, Row, Rows, Second, useLook, useRest, Words } from '../../kit';
import { whyNotTaken } from '../../lib/readErrorText';
import type { ImportPreview } from '../data';
import type { BudgetActs, BudgetSeen, FinanceFile, OnDone } from './contract';
import { Amount, useSums } from './sums';
import { useSaving } from '../../lib/useSaving';
import { whyNot } from '../why';

interface ImportPanelProps {
  seen: BudgetSeen;
  acts: Pick<BudgetActs, 'readFile' | 'preview' | 'applyImport' | 'undoImport'>;
  onClose: () => void;
  onAddLine: () => void;
  onDone: OnDone;
  /** A file that has been read already. */
  first?: FinanceFile;
}

/** Rows that match a line and need nothing, shown before the rest are only counted. */
const MATCHED = 5;

/**
 * Finance's costs, from its own spreadsheet: which column holds what, every row that needs a decision, and what will be
 * kept. Nothing is saved until it is imported, and an import is undone as one change.
 */
export function ImportPanel({ seen, acts, onClose, onAddLine, onDone, first }: ImportPanelProps) {
  const { locale, m } = useLook();
  const b = m.money.budget;
  const w = budgetPageWords(locale);
  const [file, setFile] = useState<FinanceFile | null>(first ?? null);
  const [mapping, setMapping] = useState<CostMapping>(first?.mapping ?? {});
  const [choices, setChoices] = useState<Record<number, RowChoice>>({});
  const [refused, setRefused] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ of: string; is: ImportPreview | null; error: unknown }>({ of: '', is: null, error: null });
  const [tries, setTries] = useState(0);
  const reading = useSaving();
  const applying = useSaving();
  const complete = !!file && mappingComplete(mapping, file.headings.length);
  const asked = complete ? JSON.stringify([file.file.sha256, mapping, tries]) : '';
  const now = preview.of === asked ? preview : null;
  const { preview: read } = acts;
  useEffect(() => {
    if (!asked || !file) return;
    let here = true;
    read(file, mapping).then(
      (is) => here && setPreview({ of: asked, is, error: null }),
      (error: unknown) => here && setPreview({ of: asked, is: null, error }),
    );
    return () => {
      here = false;
    };
    // `asked` holds the file and its columns.
  }, [asked]);

  const choose = () =>
    reading.save(async () => {
      const result = await acts.readFile();
      if (!result) return;
      setRefused(result.ok ? null : whyNotTaken(m, b.importErrors, result.error, result.refused));
      if (!result.ok) return;
      setFile(result);
      setMapping(result.mapping);
      setChoices({});
    });
  const rows = now?.is?.rows ?? [];
  const open = rows.filter((row) => !row.problem && !row.lineId);
  const undecided = open.filter((row) => !choices[row.index]).length;
  const kept = rows.filter((row) => !row.problem && choices[row.index] !== 'leave' && (row.lineId || choices[row.index])).length;
  const apply = () =>
    applying.save(async () => {
      const { kept: count, undo } = await acts.applyImport(file!, mapping, choices);
      onDone(pluralise(locale, b.imported, count).replace(/\.$/, ''), undo);
    });

  if (!seen.page.lines.length) {
    return (
      <Panel open onClose={onClose} title={b.importTitle} foot={<Go onPress={onAddLine}>{b.addLine}</Go>}>
        <Words>{w.import.needsLines}</Words>
      </Panel>
    );
  }
  return (
    <Panel
      open
      fills={!!file}
      onClose={onClose}
      title={b.importTitle}
      foot={
        file ? (
          <>
            {applying.error ? <NotSaved error={applying.error} why={whyNot(m, applying.error)} /> : null}
            <Go onPress={apply} waiting={applying.busy} notYet={!complete ? b.mappingIncomplete : !now?.is ? b.reading : undecided ? pluralise(locale, b.undecided, undecided) : kept === 0 ? w.import.nothing : null}>
              {kept ? pluralise(locale, b.applyImport, kept) : b.importButton}
            </Go>
          </>
        ) : undefined
      }
    >
      <View style={{ gap: 28 }}>
        <View style={{ gap: 14 }}>
          {file ? (
            <View>
              <Words weight="600">{isolate(file.file.name)}</Words>
              <Acts>
                <Act small onPress={choose} waiting={reading.busy} landing="finance-file">
                  {w.import.another}
                </Act>
              </Acts>
            </View>
          ) : (
            <>
              <Words>{b.importIntro}</Words>
              <Go onPress={choose} waiting={reading.busy} landing="finance-file">
                {reading.busy ? b.reading : b.chooseFile}
              </Go>
            </>
          )}
          {refused ? (
            <Words as="note" weight="600" tone="lateInk">
              {refused}
            </Words>
          ) : reading.error ? (
            <NotSaved error={reading.error} />
          ) : null}
        </View>
        {file ? <Columns file={file} mapping={mapping} onMapping={setMapping} /> : null}
        {file && complete ? (
          now?.error ? (
            <NotLoaded error={now.error} onRetry={() => setTries(tries + 1)} />
          ) : now?.is ? (
            <Preview seen={seen} preview={now.is} kept={kept} choices={choices} onChoice={(row, choice) => setChoices({ ...choices, [row]: choice })} />
          ) : (
            <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} />
          )
        ) : null}
        {file ? null : <Past seen={seen} undo={acts.undoImport} />}
      </View>
    </Panel>
  );
}

function Columns({ file, mapping, onMapping }: { file: FinanceFile; mapping: CostMapping; onMapping: (mapping: CostMapping) => void }) {
  const { m } = useLook();
  const b = m.money.budget;
  const headings = file.headings.map((words, i) => ({ id: String(i), words: words || String(i + 1), record: true }));
  const set = (column: CostColumn, id: string) => onMapping({ ...mapping, [column]: id === 'none' ? undefined : Number(id) });
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <Heading size="name">{b.mapping}</Heading>
        <Words as="note" tone="mute">
          {b.mappingHelp}
        </Words>
      </View>
      {COST_COLUMNS.map((column) => (
        <PickField
          key={column}
          label={b.columnFor[column]}
          chosen={mapping[column] === undefined ? (column === 'reference' ? 'none' : null) : String(mapping[column])}
          onChoose={(id) => set(column, id)}
          none={b.noColumn}
          groups={column === 'reference' ? [[{ id: 'none', words: b.noColumn }], headings] : [headings]}
        />
      ))}
    </View>
  );
}

interface PreviewProps {
  seen: BudgetSeen;
  preview: ImportPreview;
  kept: number;
  choices: Readonly<Record<number, RowChoice>>;
  onChoice: (row: number, choice: RowChoice) => void;
}

/** Every row as it will be read: the ones that need a line first, then the ones that can't be read, then the rest. */
function Preview({ seen: { page, today }, preview, kept, choices, onChoice }: PreviewProps) {
  const { locale, m } = useLook();
  const b = m.money.budget;
  const w = budgetPageWords(locale);
  const sums = useSums(page);
  const [all, setAll] = useState(false);
  const rest = useRest();
  const { rows, alreadyImported: before } = preview;
  const nameOf = (id: string) => page.lines.find((line) => line.id === id)?.name ?? '';
  const facts = (row: ImportPreview['rows'][number]) => [row.on ? budgetDay(locale, row.on, today) : null, row.amountMinor ? sums.exact(row.amountMinor) : null].filter((one): one is string => !!one);
  const open = rows.filter((row) => !row.problem && !row.lineId);
  const unread = rows.filter((row) => row.problem);
  const matched = rows.filter((row) => !row.problem && row.lineId);
  const shown = all || matched.length <= MATCHED + 1 ? matched : matched.slice(0, MATCHED);
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 2 }}>
        <Heading size="name">{b.previewTitle}</Heading>
        <Words as="note" tone="mute">
          {pluralise(locale, b.readsKeeps, rows.length, { kept: String(kept) })}
        </Words>
        {before ? (
          <Words as="note" weight="600">
            {interpolate(b.alreadyImported, { date: formatDate(locale, before.on, 'long'), name: isolate(before.by) })}
          </Words>
        ) : null}
      </View>
      {open.map((row) => {
        const choice = choices[row.index];
        return (
          <PickField
            key={row.index}
            label={row.description ? isolate(row.description) : row.lineName}
            chosen={choice === 'leave' ? 'leave' : (choice?.lineId ?? null)}
            onChoose={(id) => onChoice(row.index, id === 'leave' ? 'leave' : { lineId: id })}
            none={b.giveLine}
            help={[...facts(row), interpolate(b.noMatch, { name: isolate(row.lineName) })].join(' · ')}
            groups={[page.lines.map((line) => ({ id: line.id, words: line.name, record: true })), [{ id: 'leave', words: b.leaveOut }]]}
          />
        );
      })}
      {unread.length || shown.length ? (
        <View>
          <Rows label={b.previewTitle}>
            {unread.map((row) => (
              <Row key={row.index} name={row.description || row.lineName || '—'} plain note={<Facts of={[...facts(row), b.problems[row.problem!]]} />} />
            ))}
            {shown.map((row) => (
              <Row key={row.index} landing={`cost-row:${row.index}`} name={row.description ?? ''} plain note={<Facts of={[isolate(nameOf(row.lineId!)), ...facts(row).slice(0, 1)]} />} end={<Amount>{sums.exact(row.amountMinor ?? '0')}</Amount>} />
            ))}
          </Rows>
          {shown.length < matched.length ? (
            <Act small onPress={() => rest(`cost-row:${matched[shown.length]!.index}`, () => setAll(true))}>
              {pluralise(locale, w.import.more, matched.length - shown.length)}
            </Act>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** The files imported before, each undone as one change after a question. */
function Past({ seen: { page, today, readOnly }, undo }: { seen: BudgetSeen; undo: BudgetActs['undoImport'] }) {
  const { locale, m } = useLook();
  const b = m.money.budget;
  const w = budgetPageWords(locale);
  const sums = useSums(page);
  const [asking, setAsking] = useState<string | null>(null);
  const { busy, error, save } = useSaving();
  if (!page.imports.length) return null;
  return (
    <View>
      <Heading size="name">{w.import.past}</Heading>
      <Rows label={w.import.past}>
        {page.imports.map((one) => (
          <View key={one.id} style={{ paddingVertical: 12, gap: 2 }}>
            <Words record weight="600">
              {one.fileName}
            </Words>
            <Words as="note" tone="mute">
              {interpolate(w.import.kept, { kept: String(one.rowsKept), read: String(one.rowsRead), total: sums.exact(one.totalMinor) })}
            </Words>
            <Words as="note" tone="mute">
              {interpolate(b.importBy, { name: isolate(one.importedBy), date: budgetDay(locale, one.importedOn, today) })}
            </Words>
            {readOnly ? null : asking === one.id ? (
              <View style={{ gap: 4, marginTop: 6 }}>
                <Words as="note">{interpolate(b.undoBody, { count: String(one.rowsKept) })}</Words>
                {error ? <NotSaved error={error} why={whyNot(m, error)} /> : null}
                <Acts>
                  <Second onPress={() => save(() => undo(one.id))} waiting={busy} landing={`undo:${one.id}`}>
                    {b.undoImport}
                  </Second>
                  <Act small onPress={() => setAsking(null)}>
                    {m.common.cancel}
                  </Act>
                </Acts>
              </View>
            ) : (
              <Act small said={`${w.import.undo}: ${one.fileName}`} onPress={() => setAsking(one.id)} landing={`undo:${one.id}`}>
                {w.import.undo}
              </Act>
            )}
          </View>
        ))}
      </Rows>
    </View>
  );
}
