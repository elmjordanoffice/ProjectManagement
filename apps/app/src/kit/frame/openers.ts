import { createContext, useContext, useRef, useState, type RefObject } from 'react';
import type { Opened } from './contract';
import type { TargetNode } from '../Target';

type What = Exclude<Opened, null>;

/** The buttons of the bars, by what they open, so that it can grow from its own button and give the keyboard back to it. */
export type Openers = Record<What, RefObject<TargetNode | null>>;

export const OpenersContext = createContext<Openers | null>(null);

/** Whether something was opened since the frame was first shown. A panel left open the last time takes the keyboard from nobody. */
export const MovedContext = createContext<RefObject<boolean>>({ current: true });

export function useOpeners(): Openers {
  const [projects, account, deputy, search] = [useRef<TargetNode>(null), useRef<TargetNode>(null), useRef<TargetNode>(null), useRef<TargetNode>(null)];
  return useState({ projects, account, deputy, search })[0];
}

export function useOpener(what: What): RefObject<TargetNode | null> | undefined {
  return useContext(OpenersContext)?.[what];
}
