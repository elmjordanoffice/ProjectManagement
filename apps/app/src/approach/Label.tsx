import { Words } from '../kit';

/** The question over its answers, as a field has its label. The answers carry it for a screen reader. */
export function Label({ children }: { children: string }) {
  return (
    <Words as="note" weight="600" hidden style={{ marginBottom: 6 }}>
      {children}
    </Words>
  );
}
