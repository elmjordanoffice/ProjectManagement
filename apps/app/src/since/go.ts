import { useRouter, type Href } from 'expo-router';
import { useTaskSheet } from '../plan/TaskSheet';
import { type SinceOpen } from './lines';

/** Goes where a line of "Since you last looked" opens: a task's sheet, or a page. */
export function useSinceGo(): (to: SinceOpen) => void {
  const router = useRouter();
  const sheet = useTaskSheet();
  return (to) => {
    if ('task' in to) sheet.open(to.task);
    else router.push(to.href as Href);
  };
}
