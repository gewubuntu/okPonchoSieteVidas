import { describe, expect, it } from 'vitest';
import type { CatchUpResult } from './listener';
import { LISTENER_INTERVAL_MS, startListener, type ListenerLine } from './poll';

const NOTHING: CatchUpResult = { from: 0, to: null, applied: [], refused: [] };

/** One run the test settles by hand. */
interface Pending { resolve(result: CatchUpResult): void; reject(error: Error): void }
interface Timer { readonly fn: () => void; readonly ms: number; readonly handle: number }

/** A listener on fake timers that keep their callbacks, and a `run` that waits until the test settles it. */
function listening(intervalMs = 250) {
  const runs: Pending[] = [];
  const timers: Timer[] = [];
  const cleared: number[] = [];
  const lines: ListenerLine[] = [];
  let handles = 0;
  const listener = startListener({
    run: () => new Promise<CatchUpResult>((resolve, reject) => { runs.push({ resolve, reject }); }),
    intervalMs,
    setTimer: (fn, ms) => {
      const handle = ++handles;
      timers.push({ fn, ms, handle });
      return handle;
    },
    clearTimer: (handle) => {
      cleared.push(handle);
      const at = timers.findIndex((timer) => timer.handle === handle);
      if (at >= 0) timers.splice(at, 1);
    },
    report: (line) => { lines.push(line); },
  });
  /** Fires the one pending timer, as the event loop would. */
  const fire = (): void => {
    const [timer, ...more] = timers;
    if (timer === undefined || more.length > 0) throw new Error(`${timers.length} timers pending, not one`);
    timers.splice(0, 1);
    timer.fn();
  };
  return { listener, runs, timers, cleared, lines, fire };
}

/** Lets every promise callback queued so far run. */
const settled = (): Promise<void> => new Promise((resolve) => { setImmediate(resolve); });

describe('GDD-TEC-10 the listener\'s timer', () => {
  it('GDD-TEC-10 the listener runs at once and again one interval after each run ends', async () => {
    const { runs, timers, fire } = listening(250);
    expect(runs).toHaveLength(1);
    expect(timers).toEqual([]);
    runs[0]?.resolve(NOTHING);
    await settled();
    expect(timers.map((timer) => timer.ms)).toEqual([250]);
    expect(runs).toHaveLength(1);
    fire();
    expect(runs).toHaveLength(2);
    expect(timers).toEqual([]);
    runs[1]?.resolve(NOTHING);
    await settled();
    expect(timers.map((timer) => timer.ms)).toEqual([250]);
  });

  it('GDD-TEC-10 the listener never runs twice at once', async () => {
    const { runs, timers } = listening();
    // While the run is pending no timer exists, so nothing can start a second one.
    for (let turn = 0; turn < 5; turn += 1) {
      await settled();
      expect(timers).toEqual([]);
      expect(runs).toHaveLength(1);
    }
  });

  it('GDD-TEC-10 a run that throws is reported once and the next is still scheduled', async () => {
    const { runs, timers, lines, fire } = listening();
    runs[0]?.reject(new Error('zz-secret-error-text at 0xabababababababababababababababababababab'));
    await settled();
    expect(lines).toEqual([{ event: 'chain', ok: false }]);
    expect(JSON.stringify(lines)).not.toContain('zz-secret');
    expect(timers).toHaveLength(1);
    fire();
    expect(runs).toHaveLength(2);
    runs[1]?.reject(new Error('zz-secret-again'));
    await settled();
    expect(lines).toEqual([{ event: 'chain', ok: false }, { event: 'chain', ok: false }]);
    expect(timers).toHaveLength(1);
  });

  it('GDD-TEC-10 a run reports its counts only when it did something', async () => {
    const { runs, lines, fire } = listening();
    runs[0]?.resolve({ from: 3, to: 7, applied: ['0xa:0', '0xb:0'], refused: [{ id: '0xc:0', reason: 'buyer is not an address' }] });
    await settled();
    expect(lines).toEqual([{ event: 'chain', applied: 2, refused: 1, to: 7 }]);
    fire();
    // A run that read blocks and found no event in them, and one that had nothing safe to read: no line.
    runs[1]?.resolve({ from: 8, to: 9, applied: [], refused: [] });
    await settled();
    fire();
    runs[2]?.resolve(NOTHING);
    await settled();
    expect(lines).toEqual([{ event: 'chain', applied: 2, refused: 1, to: 7 }]);
  });

  it('GDD-TEC-10 stop clears the timer and waits for the run under way', async () => {
    const waiting = listening();
    waiting.runs[0]?.resolve(NOTHING);
    await settled();
    const [timer] = waiting.timers;
    await waiting.listener.stop();
    expect(waiting.cleared).toEqual([timer?.handle]);
    expect(waiting.timers).toEqual([]);
    expect(waiting.runs).toHaveLength(1);
    // A second stop clears nothing again.
    await waiting.listener.stop();
    expect(waiting.cleared).toEqual([timer?.handle]);

    const running = listening();
    let stopped = false;
    const stopping = running.listener.stop().then(() => { stopped = true; });
    await settled();
    expect(stopped).toBe(false);
    running.runs[0]?.resolve(NOTHING);
    await stopping;
    expect(stopped).toBe(true);
    await settled();
    expect(running.timers).toEqual([]);
    expect(running.runs).toHaveLength(1);
    // A second stop changes nothing and resolves too.
    await running.listener.stop();
    expect(running.timers).toEqual([]);
    expect(running.runs).toHaveLength(1);
  });

  it('GDD-TEC-10 a run that throws before its promise is reported like one that rejects', async () => {
    const timers: (() => void)[] = [];
    const lines: ListenerLine[] = [];
    let calls = 0;
    const listener = startListener({
      run: () => {
        calls += 1;
        throw new Error('zz-secret-sync');
      },
      intervalMs: 250,
      setTimer: (fn) => timers.push(fn),
      clearTimer: () => { timers.length = 0; },
      report: (line) => { lines.push(line); },
    });
    await settled();
    expect(lines).toEqual([{ event: 'chain', ok: false }]);
    expect(timers).toHaveLength(1);
    timers.shift()?.();
    await settled();
    expect(calls).toBe(2);
    expect(lines).toEqual([{ event: 'chain', ok: false }, { event: 'chain', ok: false }]);
    expect(timers).toHaveLength(1);
    await listener.stop();
  });

  it.each([
    ['of a run that did something', (): Promise<CatchUpResult> => Promise.resolve({ from: 0, to: 1, applied: ['0xa:0'], refused: [] })],
    ['of a run that failed', (): Promise<CatchUpResult> => Promise.reject(new Error('x'))],
  ])('GDD-TEC-10 a line %s that cannot be reported is dropped and the next run still follows', async (_name, run) => {
    const timers: (() => void)[] = [];
    let reports = 0;
    const listener = startListener({
      run,
      intervalMs: 250,
      setTimer: (fn) => timers.push(fn),
      clearTimer: () => { timers.length = 0; },
      report: () => {
        reports += 1;
        throw new Error('EAGAIN');
      },
    });
    await settled();
    expect(reports).toBe(1);
    expect(timers).toHaveLength(1);
    // stop resolves, and clears the timer.
    await listener.stop();
    expect(timers).toEqual([]);
  });

  it('GDD-TEC-10 the listener\'s interval is 1 s', () => {
    expect(LISTENER_INTERVAL_MS).toBe(1000);
  });
});
