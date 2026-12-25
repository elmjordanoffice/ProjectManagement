/** Approving a plan: what it does and what it doesn't, on one card, for the version as it stood when it was opened. */
import { View } from 'react-native';
import { planGaps } from '@almodeer/domain';
import { interpolate, isolateName, planLacks, planPageWords, pluralise } from '@almodeer/i18n';
import { Act, Acts, Go, NotSaved, Panel, useLook, useTell, Words, useLanding } from '../kit';
import { promised } from './points';
import type { Desk, PlanChanges } from './usePlan';

export interface Approving {
  versionId: string;
  rowVersion: number;
}

export function ApprovePlan({ of, desk, named, changes: { approve }, why, onClose }: { of: Approving; desk: Desk; named: string; changes: PlanChanges; why: (error: unknown) => string; /** Whether it was still open. */ onClose: () => boolean }) {
  const { locale, m } = useLook();
  const words = planPageWords(locale);
  const w = words.approve;
  const tell = useTell();
  const land = useLanding();
  const { review, points, kind } = desk.page;
  const only = promised(points, review?.stale ?? true);
  return (
    <Panel
      open
      onClose={onClose}
      title={interpolate(w.title, { number: String(desk.version.number) })}
      foot={
        <>
          <Acts>
            <Go
              waiting={approve.isPending}
              onPress={() =>
                approve.mutate(
                  { ...of, withoutReview: !review || review.stale },
                  {
                    onSuccess: () => {
                      tell(words.told.approved);
                      if (onClose()) land('about');
                    },
                  },
                )
              }
            >
              {approve.isPending ? w.approving : w.go}
            </Go>
            <Act onPress={onClose}>{words.point.refuse.back}</Act>
          </Acts>
          {approve.error ? <NotSaved error={approve.error} why={why(approve.error)} /> : null}
        </>
      }
    >
      <View style={{ rowGap: 12 }}>
        <Words>{interpolate(w.body, { plan: named })}</Words>
        {kind === 'schedule' ? <Words>{m.plans.approveScheduleBody}</Words> : null}
        <Words weight="600">{w.client}</Words>
        {review ? null : <Words>{[w.unasked, planLacks(locale, planGaps(kind, desk.content))].filter(Boolean).join(' ')}</Words>}
        {review?.stale ? <Words>{w.changed}</Words> : null}
        {only.length ? (
          <View>
            <Words>{pluralise(locale, w.promised, only.length)}</Words>
            <View role="list" style={{ marginTop: 6, rowGap: 6 }}>
              {only.map((p) => (
                <View key={p.id} role="listitem">
                  <Words as="note" record="whole" balance={false}>
                    {p.weakness ?? [p.code ? m.planChecks[p.code] : '', p.subject ? isolateName(locale, p.subject) : ''].filter(Boolean).join(' ')}
                  </Words>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}
