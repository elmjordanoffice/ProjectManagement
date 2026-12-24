import { useEffect, useRef, useState } from 'react';
import type { PickedFile } from '../lib/files';
import { isWeb } from '../ui/web';

/** Files let go anywhere on the page, where a pointer can bring them. Whether some are held over it now. */
export function useDropped(on: boolean, take: (files: PickedFile[]) => void): boolean {
  const [held, setHeld] = useState(false);
  const taking = useRef(take);
  useEffect(() => {
    taking.current = take;
  });
  useEffect(() => {
    if (!on || !isWeb) return;
    const brings = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const over = (e: DragEvent) => {
      if (!brings(e)) return;
      // Without this the browser opens the file in the place of the app.
      e.preventDefault();
      setHeld(true);
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setHeld(false);
    };
    const drop = (e: DragEvent) => {
      if (!brings(e)) return;
      e.preventDefault();
      setHeld(false);
      const files = [...(e.dataTransfer?.files ?? [])];
      if (files.length) taking.current(files.map((file) => ({ name: file.name, size: file.size, file, uri: '', mimeType: file.type || null })));
    };
    document.addEventListener('dragover', over);
    document.addEventListener('dragleave', leave);
    document.addEventListener('drop', drop);
    return () => {
      document.removeEventListener('dragover', over);
      document.removeEventListener('dragleave', leave);
      document.removeEventListener('drop', drop);
      setHeld(false);
    };
  }, [on]);
  return held;
}
