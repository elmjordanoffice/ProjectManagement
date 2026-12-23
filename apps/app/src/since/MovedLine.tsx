/**
 * The line under a visual's title saying what moved since the reader last opened that space
 * (docs/design-system.md section 14.5; docs/reports-and-sponsor.md section 13): on Plan's home, the
 * changes to the milestones its timeline draws; on Run's home, the commitments that became overdue,
 * which its work bar counts as late. It opens what is behind it, in a sheet, where each change clears
 * once opened and the rest with "Mark all as seen". On a first visit, or with nothing new, there is no
 * line and the visual is drawn as it stands: no earlier figure is known, so no mark moves.
 */
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Sheet, Text } from '../ui';
import { movedLine, type SinceOpen } from './lines';
import { SinceList, useSinceGo } from './SinceList';

export function MovedLine({ projectId, space }: { projectId: string; space: 'plan' | 'run' }) {
  const t = useTheme();
  const trpc = useTRPC();
  const go = useSinceGo();
  const list = useQuery(trpc.since.list.queryOptions({ projectId, space }));
  const [open, setOpen] = useState(false);
  // A change chosen in the sheet opens once the sheet has closed and focus is back on the line.
  const chosen = useRef<SinceOpen | null>(null);
  const text = movedLine(t.locale, space, list.data);
  if (!text) return null;
  return (
    <>
      <Press
        role="button"
        aria-haspopup="dialog"
        onPress={() => setOpen(true)}
        ring="inner"
        style={{ minHeight: t.touch ? 44 : 24, justifyContent: 'center', alignSelf: 'flex-start' }}
        testID={`moved-${space}`}
      >
        <Text variant="footnote" tone="link">
          {text}
        </Text>
      </Press>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t.m.since.title}
        onDismiss={() => {
          const to = chosen.current;
          chosen.current = null;
          if (to) go(to);
        }}
      >
        <SinceList
          projectId={projectId}
          space={space}
          heading={false}
          onGo={(to) => {
            chosen.current = to;
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}
