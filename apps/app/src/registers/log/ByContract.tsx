import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { RiskPageWords } from '@almodeer/i18n';
import { Stone } from '../../drawings';
import { Heading, Row, Rows, useLook, Words } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { contractDuties } from './duties';

/**
 * What the contract says beside the log, for the managers: the points it leaves open beside the issues, and what the client and
 * others owe by it beside the dependencies. They are read here and settled where the contract is, never copied into the log.
 */
export function ByContract({ of, today, w }: { of: 'issue' | 'dependency'; today: string; w: RiskPageWords }) {
  const trpc = useTRPC();
  const { layout } = useLook();
  const { project } = useSession();
  const at = { projectId: project?.id ?? '' };
  const found = useQuery(trpc.reading.findings.queryOptions(at, { enabled: !!project && of === 'issue' }));
  const dates = useQuery(trpc.dates.view.queryOptions(at, { enabled: !!project && of === 'dependency' }));
  const rows =
    of === 'issue'
      ? (found.data ?? []).filter((x) => x.status === 'open').map((x) => ({ id: x.id, name: x.title, note: null, state: 'open' as const, href: '/plan/documents/review?tab=issues' }))
      : contractDuties(Object.values(dates.data?.groups ?? {}).flat(), today).map((d) => ({
          id: d.key,
          name: d.label,
          note: d.mark === 'late' ? `${w.log.duty.late}: ${w.day(d.on!)}` : [d.on ? w.day(d.on) : w.log.duty.none, d.mark ? w.log.duty[d.mark] : null].filter(Boolean).join(' · '),
          state: d.mark === 'late' ? ('late' as const) : d.mark ? ('done' as const) : ('open' as const),
          href: '/plan/contract?view=dates',
        }));
  if (!rows.length) return null;
  const [title, body] = of === 'issue' ? [w.log.left.open, w.log.left.openNote] : [w.log.left.owed, w.log.left.owedNote];
  return (
    <View style={{ marginTop: layout === 'phone' ? 36 : 44, maxWidth: 720 }}>
      <Heading size="name">{title}</Heading>
      <Words as="note" tone="mute" style={{ marginTop: 2, marginBottom: 6 }}>
        {body}
      </Words>
      <Rows label={title}>
        {rows.map((r) => (
          <Row key={r.id} mark={<Stone state={r.state} />} name={r.name} plain note={r.note ?? undefined} open={{ href: r.href }} caret />
        ))}
      </Rows>
    </View>
  );
}
