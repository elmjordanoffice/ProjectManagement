/** The line at the head of a plan's page: which version it is, what is rarely needed, and the one action. */
import { View } from 'react-native';
import { interpolate, personName, planPageWords, planVersion, pluralise } from '@almodeer/i18n';
import { Drop, Go, Menu, Second, useLook, Words, type MenuWay } from '../kit';
import type { Desk } from './usePlan';
import { isRunning } from './data';

/** The versions, the newest first. */
export function useVersions(desk: Desk, onShow: (versionId: string | undefined) => void): MenuWay[] {
  const { locale } = useLook();
  const { versions } = desk.page;
  const at = { locale, today: desk.version.updatedOn };
  const first = versions.find((v) => v.status === 'draft') ?? versions.find((v) => v.status === 'approved');
  return versions.map((v) => ({ words: planVersion(at, v), on: v.id === desk.version.id, onPress: () => onShow(v.id === first?.id ? undefined : v.id) }));
}

export function VersionChip({ desk, onShow, start }: { desk: Desk; onShow: (versionId: string | undefined) => void; start: MenuWay | null }) {
  const { locale, layout } = useLook();
  const w = planPageWords(locale);
  const versions = useVersions(desk, onShow);
  const now = planVersion({ locale, today: desk.version.updatedOn }, desk.version);
  const { saving, failed } = desk.written;
  return (
    <>
      {versions.length > 1 || start ? (
        // Its words stand where they would without the way to the others.
        <View style={{ marginStart: -12, marginEnd: -8 }}>
          <Menu
            label={w.version.label}
            button={({ opens, onPress }) => (
              <Drop label={w.version.label} opens={opens} onPress={onPress}>
                {now}
              </Drop>
            )}
            groups={[versions, start ? [start] : []].filter((g) => g.length)}
          />
        </View>
      ) : (
        <Words as="note" weight="500">
          {now}
        </Words>
      )}
      {desk.editable && layout === 'desktop' ? (
        <Words as="note" tone={failed ? 'ink' : 'mute'} weight={failed ? '600' : '400'}>
          {failed ? w.unsaved : saving ? w.saving : w.saves}
        </Words>
      ) : null}
    </>
  );
}

/** Whether there is anything to do with this version as it stands. While Deputy writes it or checks it, that is said beside it and there is nothing to press. */
export const canAct = ({ page, version, closed, drafting }: Desk): boolean =>
  page.canManage && !closed && version.status === 'draft' && version.isCurrent && !drafting && !isRunning(page.review?.status);

/** What waits for a person counts down in the action itself, and what is left then is approving it. */
export function PlanAction({ desk, waits, manager, onSettle, onApprove, opening }: { desk: Desk; waits: number; manager: string | null; onSettle: () => void; onApprove: () => void; /** What was typed is on its way, and the card opens after it. */ opening: boolean }) {
  const { locale, layout } = useLook();
  const words = planPageWords(locale);
  const w = words.go;
  const { page, version } = desk;
  const { review } = page;
  const quiet = (said: string) => (
    <Words as="note" tone="mute">
      {said}
    </Words>
  );
  const wide = layout === 'phone';
  if (waits) {
    return (
      <Go wide={wide} landing="approve" onPress={onSettle}>
        {(review?.total ?? 0) + (page.scheduleOutOfDate ? 1 : 0) === 1 ? w.only : pluralise(locale, w.settle, waits)}
      </Go>
    );
  }
  if (!page.canApprove) return quiet(manager ? interpolate(w.waits, { name: personName(locale, manager) }) : w.waitsAnyone);
  if (!review) {
    return (
      <Second wide={wide} landing="approve" waiting={opening} onPress={onApprove}>
        {w.without}
      </Second>
    );
  }
  return (
    <Go wide={wide} landing="approve" waiting={opening} onPress={onApprove}>
      {interpolate(w.approve, { number: String(version.number) })}
    </Go>
  );
}
