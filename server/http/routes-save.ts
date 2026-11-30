// GDD-TEC-10 ("Progress saves"): the wallet's server save, merged with the browser's progress a signed-in wallet sends, kept, and answered
// (that the answer is the merged save is the user's, Open Question 53 (e), part 2). Placeholders (the main session's choice; no decision names
// them): the path `POST /api/v1/save`; that the answer is in the shape that was sent; and, as routes-tokens.ts reads Open Question 53 (a) and (b) in their recommended
// way, that a guest is refused first, 403 `not signed in`, before the body's values are read. It is a POST, so under the pipeline's Origin rule
// (ADR 0004, "Sessions"). What the body holds is what a client sent, unknown until `readSent` has checked it (L-102).
import { EMPTY_SAVE, GAME_SAVE, mergeSaves, readSent, readStored, saveJson } from '../saves';
import type { Route } from './app';
import { json, refuse } from './boundary';
import { guest, walletOf } from './routes-tokens';

export const saveRoutes: readonly Route[] = [
  {
    method: 'POST',
    path: '/api/v1/save',
    keys: ['levels', 'worlds'],
    handler: (context) => {
      const wallet = walletOf(context);
      if (wallet === null) return guest();
      const { deps, now, body } = context;
      const sent = readSent(body['levels'], body['worlds'], GAME_SAVE, now);
      if (!sent.ok) return refuse(400, sent.reason);
      // The read, the merge and the write are one transaction: no other request comes between them (server.md).
      const merged = deps.store.transaction(() => {
        const row = deps.store.get('save', wallet);
        const kept = row === undefined ? EMPTY_SAVE : readStored(row, GAME_SAVE);
        const next = mergeSaves(kept, sent.save);
        deps.store.put('save', wallet, JSON.stringify(saveJson(next)));
        return next;
      });
      return json(200, saveJson(merged));
    },
  },
];
