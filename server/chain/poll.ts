// GDD-TEC-10 ("Chain events"): "after an outage the listener catches up from the last block it handled". This is what runs it in the
// server: a run at once, then one interval after each run ends, so two never run at once and one timer at most is pending.
import type { CatchUpResult } from './listener';

/** Placeholder (the main session's, for the mock; a real chain's is not decided): how long after a run ends the next one starts. */
export const LISTENER_INTERVAL_MS = 1000;

/** A run's line: its counts when it did something, or that it failed. No line holds a wallet, a token ID, a hash or an error's text. */
export type ListenerLine =
  | { readonly event: 'chain'; readonly applied: number; readonly refused: number; readonly to: number | null }
  | { readonly event: 'chain'; readonly ok: false };

export interface ListenerOptions<Handle> {
  readonly run: () => Promise<CatchUpResult>;
  readonly intervalMs: number;
  readonly setTimer: (fn: () => void, ms: number) => Handle;
  readonly clearTimer: (handle: Handle) => void;
  readonly report: (line: ListenerLine) => void;
}

/**
 * Runs `run` at once and, each time it settles (fulfilled, rejected or thrown before its promise), sets one timer of `intervalMs` to run it again. `stop` clears
 * the timer, starts no further run and resolves once a run under way has settled; a second `stop` changes nothing and resolves too.
 */
export function startListener<Handle>({ run, intervalMs, setTimer, clearTimer, report }: ListenerOptions<Handle>): { stop(): Promise<void> } {
  let stopped = false;
  let timer: { readonly handle: Handle } | null = null;
  let running: Promise<void> = Promise.resolve();
  const next = (): void => {
    if (!stopped) timer = { handle: setTimer(once, intervalMs) };
  };
  const once = (): void => {
    timer = null;
    // A run that throws before it returns its promise is one that rejected: the executor turns the throw into a rejection.
    running = new Promise<CatchUpResult>((resolve) => { resolve(run()); })
      .then(
        // `to` is a block whenever an event was read: a run with nothing safe to read applied and refused none.
        ({ applied, refused, to }) => {
          if (applied.length + refused.length > 0) report({ event: 'chain', applied: applied.length, refused: refused.length, to });
        },
        () => {
          report({ event: 'chain', ok: false });
        },
      )
      // A line that could not be reported (a `report` that throws) is dropped: the next run still follows, and `stop` still resolves.
      .then(next, next);
  };
  once();
  return {
    stop: () => {
      stopped = true;
      if (timer !== null) clearTimer(timer.handle);
      timer = null;
      return running;
    },
  };
}
