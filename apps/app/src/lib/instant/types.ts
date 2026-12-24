/** What the instant layer is made of (docs/architecture.md section 7.1). Apart from React, so that its rules can be tested. */
import type { QueryClient } from '@tanstack/react-query';
import type { Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { goesAgain } from '../felt';
import type { useTRPC, useTRPCClient } from '../trpc';

/** The answers a person's own changes are drawn over, by the path they are asked at. Another page's answer joins with one line here. */
export interface Drawn {
  'plan.get': DrawnPlan;
  'sprints.board': AppRouterOutputs['sprints']['board'];
  'flow.board': AppRouterOutputs['flow']['board'];
  'sprints.planning': AppRouterOutputs['sprints']['planning'];
  'backlog.page': AppRouterOutputs['backlog']['page'];
  'backlog.shared': AppRouterOutputs['backlog']['shared'];
  'registers.entries': AppRouterOutputs['registers']['entries'];
}

type Plan = AppRouterOutputs['plan']['get'];
/** The plan as it is drawn. A task is `proposed` while its days are this app's own working out of a change to another, and not the server's yet. */
export type DrawnPlan = Omit<Plan, 'tasks'> & { tasks: (Plan['tasks'][number] & { proposed?: boolean })[] };
export type DrawnPath = keyof Drawn;

/** A record as an answer shows it: its version, and the values a change of this kind sets. */
export interface Seen {
  version: number;
  set: unknown;
}

/** One kind of change: how it is drawn before the server answers, how it is sent, and what puts it back. */
export interface Kind<I extends object, O, P extends DrawnPath = DrawnPath> {
  /** What is changed: changes to one record go one at a time, and those to others beside them. */
  record: (input: I) => string;
  /** The answer that holds the record. */
  home: P;
  /** The answer with the change in it. It never draws a version ahead: that is the server's to give. */
  draw: (answer: Drawn[P], input: I) => Drawn[P];
  /** The record in an answer, or null where the answer doesn't hold it. */
  see: (answer: Drawn[P], input: I) => Seen | null;
  /** `how` goes with the request: a refusal of one that is sent once more by itself is no refusal yet. */
  send: (client: ReturnType<typeof useTRPCClient>, input: I, version: number, how?: typeof goesAgain) => Promise<O>;
  /** The version the save left the record at. */
  reached: (out: O) => number;
  /** The change that puts the record back as this answer shows it; null where there is none. */
  back: (answer: Drawn[P], input: I) => I | null;
  /** Everything to ask for again once it has landed. */
  reread: (qc: QueryClient, trpc: ReturnType<typeof useTRPC>) => Promise<unknown>;
  /** The server's refusals in words, by their codes. */
  refusals: (m: Messages) => Readonly<Record<string, string>>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- one list holds every kind, each with an input of its own
export type AnyKind = Kind<any, any, any>;

export interface Pending {
  id: number;
  kind: AnyKind;
  record: string;
  input: object;
  /** The version the person saw. */
  saw: number;
  /** What it sets, as it stood when they pressed: while the server still has that, nobody else has changed it. */
  was: unknown;
  /** When it was pressed. */
  at: number;
  standing: 'queued' | 'sending' | 'saved';
  /** The version it left the record at, once it is saved. */
  reached: number | null;
}

/** How a change ended. One that a newer press took the place of was never sent. */
export type Outcome<O> = { standing: 'saved'; from: number; reached: number; out: O } | { standing: 'replaced' } | { standing: 'refused'; error: unknown };

export interface Made<O> {
  done: Promise<Outcome<O>>;
  /** Puts it back, drawn at once like any other change; null where nothing can. */
  back: (() => Made<O>) | null;
}
