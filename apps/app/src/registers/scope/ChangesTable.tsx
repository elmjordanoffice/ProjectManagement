import { useMemo, useState } from 'react';
import { useRouter, type Href } from 'expo-router';
import { clauseLabel, interpolate, isolateName, joinList, pluralise, scopePageWords, slipDay } from '@almodeer/i18n';
import { Stones } from '../../drawings';
import { Act, FullTable, useInFrame, useLook, Workbench, Words, type Column } from '../../kit';
import { BackTo } from '../../kit/parts/BackTo';
import type { ChangeItem } from '../../money/data';
import { ExportPanel } from '../ExportPanel';
import { requestHref, useRequestFacts } from './ChangesView';
import { requestStones } from './compose';
import type { ChangesActs, ChangesSeen } from './contract';

/** Every request with everything that is kept of it, a row each. */
export function ChangesTable({ seen: { today, log, edge }, acts, back }: { seen: ChangesSeen; acts: Pick<ChangesActs, 'exportLink'>; back: string }) {
  const { locale, m, layout } = useLook();
  const router = useRouter();
  const facts = useRequestFacts(today);
  const [exporting, setExporting] = useState(false);
  const words = scopePageWords(locale);
  const c = m.money.changes;
  const name = pluralise(locale, words.list.title, log.length);
  const home = { words: words.table.back, href: back };
  useInFrame({ name, back: home });
  const columns = useMemo<Column<ChangeItem>[]>(() => {
    const note = (says: string | null | undefined, late = false) => (
      <Words as="note" weight={late ? '600' : '400'} tone={late ? 'lateInk' : 'ink'}>
        {says ?? ''}
      </Words>
    );
    const day = (on: string) => slipDay({ locale, today }, on, true);
    const effects = (one: ChangeItem) => (one.document ? joinList(locale, [one.document.effects.scope, one.document.effects.dates, one.document.effects.fee].filter(Boolean)) : null);
    return [
      { id: 'request', title: c.columns.request, width: 'rest', cell: (one) => one.request, sort: (one) => one.request },
      { id: 'number', title: c.columns.number, width: 80, cell: (one) => note(one.label), sort: (one) => one.number },
      { id: 'status', title: c.columns.status, width: 190, cell: (one) => note(words.list.stands[one.status]), sort: (one) => words.list.stands[one.status] },
      { id: 'received', title: c.columns.receivedOn, width: 110, cell: (one) => note(day(one.receivedOn)), sort: (one) => one.receivedOn },
      {
        id: 'by',
        title: c.columns.assessBy,
        width: 150,
        cell: (one) => note(one.assessBy ? `${day(one.assessBy)}${one.assessRule?.clause ? ` · ${clauseLabel(locale, one.assessRule.clause)}` : ''}` : edge.within ? words.weigh.noDay : c.noRule, one.status === 'assessing' && !!one.assessBy && one.assessBy < today),
        sort: (one) => one.assessBy,
      },
      { id: 'from', title: c.columns.from, width: 150, cell: (one) => note(one.from && isolateName(locale, one.from.name)), sort: (one) => one.from?.name ?? null },
      { id: 'origin', title: c.columns.origin, width: 110, cell: (one) => note(c.origins[one.origin]), sort: (one) => one.origin },
      { id: 'decision', title: c.columns.decision, width: 220, cell: (one) => note(one.decision?.reason) },
      { id: 'effects', title: c.columns.effects, width: 240, cell: (one) => note(effects(one)) },
    ];
  }, [words, c, locale, today, edge]);
  return (
    <>
      <Workbench
        name={name}
        back={<BackTo {...home} />}
        end={
          <Act small={layout === 'phone'} onPress={() => setExporting(true)}>
            {words.table.export}
          </Act>
        }
      >
        <FullTable
          label={name}
          columns={columns}
          rows={log}
          idOf={idOf}
          entry={(one) => ({ note: facts(one), end: <Stones of={requestStones(one, today)} said={interpolate(words.state.steps, { done: String(requestStones(one, today).filter((stone) => stone === 'done').length) })} /> })}
          onOpen={(one) => router.push(requestHref(one.id) as Href)}
        />
      </Workbench>
      <ExportPanel open={exporting} onClose={() => setExporting(false)} title={c.exportTitle} link={acts.exportLink} />
    </>
  );
}

const idOf = (one: ChangeItem) => one.id;
