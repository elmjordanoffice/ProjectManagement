/**
 * The seven areas of a project's health as rings, for the project manager and the co-manager only (docs/reports-and-sponsor.md
 * section 5.1): Report's home shows them, and each opens its own area in Project health.
 */
import { useRouter, type Href } from 'expo-router';
import { ringsShowMore } from '@almodeer/i18n';
import { VisualCard } from '../overview/TodayVisuals';
import { useTheme } from '../theme/ThemeProvider';
import { HealthRings } from '../visuals';
import type { HealthRing } from './data';

/** The rings' card, titled with how many need attention. */
export function RingsCard({ rings }: { rings: HealthRing[] }) {
  const t = useTheme();
  const router = useRouter();
  const title = ringsShowMore(t.locale, rings.filter((r) => r.attention > 0).length);
  return (
    <VisualCard title={title} titleTestID="rings-title">
      <HealthRings rings={rings} title={title} onRing={(d) => router.push(`/report/health?ring=${d}` as Href)} />
    </VisualCard>
  );
}
