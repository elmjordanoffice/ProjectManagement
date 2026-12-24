import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';
import { isWeb } from '../../ui/web';
import { keysRoom, type KeysRoom } from './keysRoom';

const NONE: KeysRoom = { open: false, behind: 0 };

const writing = () => document.activeElement?.matches('input:not([type="checkbox"], [type="radio"], [type="button"]), textarea, [contenteditable="true"]') ?? false;

/** Whether the keyboard is on a phone's screen, and how much of the page's foot it covers. In the apps `KeyboardAvoidingView` keeps clear of it, so there it covers nothing. */
export function useKeysRoom(on: boolean): KeysRoom {
  const [room, setRoom] = useState(NONE);
  useEffect(() => {
    if (!on) return;
    if (!isWeb) {
      const heard = [Keyboard.addListener('keyboardDidShow', () => setRoom({ open: true, behind: 0 })), Keyboard.addListener('keyboardDidHide', () => setRoom(NONE))];
      return () => heard.forEach((one) => one.remove());
    }
    const view = window.visualViewport;
    // A phone that is turned starts again.
    let [wide, tallest] = [window.innerWidth, window.innerHeight];
    const look = () => {
      const { innerWidth, innerHeight: page } = window;
      tallest = innerWidth === wide ? Math.max(tallest, page) : page;
      wide = innerWidth;
      const now = keysRoom({ page, tallest, seen: view ? view.height * view.scale : page, top: view?.offsetTop ?? 0, writing: writing() });
      setRoom((was) => (was.open === now.open && was.behind === now.behind ? was : now));
    };
    window.addEventListener('resize', look);
    view?.addEventListener('resize', look);
    view?.addEventListener('scroll', look);
    return () => {
      window.removeEventListener('resize', look);
      view?.removeEventListener('resize', look);
      view?.removeEventListener('scroll', look);
      setRoom(NONE);
    };
  }, [on]);
  return room;
}
