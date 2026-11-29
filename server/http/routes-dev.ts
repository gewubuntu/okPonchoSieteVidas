// GDD-TEC-10 ("Chain events"), docs/decisions/0004-game-server.md ("The mock chain"): "routes under `/api/v1/dev/` (mock only) let a
// developer or a playtest emit a purchase or an activation, set a Pal's owner, mine blocks and move the server's clock". That is the ADR's
// own proposal, not one of the points the user decided: a placeholder, and so are, the main session's choice, the five paths, every bound
// below and each answer's shape. No session is needed (a playtest emits a purchase for any wallet); all five are POSTs, so the pipeline's
// Origin rule applies. A body's fields are what a client sent, unknown until checked (L-102), and a refusal writes nothing to the mock.
import { normalAddress, type Address, type ChainEvent } from '../chain/chain';
import type { DevTools, Route } from './app';
import { json, refuse, TOKEN_ID } from './boundary';

// Placeholders (the main session's): the bounds of one dev call, none of them a cap of the GDD's.
const MOST_LIVES = 1000;
const MOST_SEASON = 1000000;
const MOST_BLOCKS = 1000;
/** 366 days, in ms. */
const MOST_ADVANCE_MS = 31622400000;
/** 100 years of 365.25 days, in ms: the most the clock is moved in all. Forward only, since a clock set back is what phase D3's probes found trouble with. */
const MOST_OFFSET_MS = 3155760000000;

/** Whether `value` is a whole number from `least` to `most`, both included; a number as text is none. */
const wholeIn = (value: unknown, least: number, most: number): value is number => Number.isSafeInteger(value) && least <= Number(value) && Number(value) <= most;
/** The address as normalised, or null: not an address. */
const addressOf = (value: unknown): Address | null => (typeof value === 'string' ? normalAddress(value) : null);
const isTokenText = (value: unknown): value is string => typeof value === 'string' && TOKEN_ID.test(value);
/** Where the mock put the event. */
const placed = (event: ChainEvent): Response => json(200, { block: event.block, logIndex: event.logIndex, txHash: event.txHash });

/** The dev routes on `dev`, checking each body's fields in the order of its keys: the first that fails names the refusal. */
export const devRoutes = (dev: DevTools): readonly Route[] => [
  {
    method: 'POST',
    path: '/api/v1/dev/lives-bought',
    keys: ['buyer', 'n'],
    handler: ({ body }) => {
      const buyer = addressOf(body['buyer']);
      if (buyer === null) return refuse(400, 'not an address');
      const n = body['n'];
      if (!wholeIn(n, 1, MOST_LIVES)) return refuse(400, 'n is not a whole number from 1 to 1000');
      return placed(dev.chain.emitLivesBought(buyer, n));
    },
  },
  {
    method: 'POST',
    path: '/api/v1/dev/activated',
    keys: ['tokenId', 'owner', 'season'],
    handler: ({ body }) => {
      const tokenId = body['tokenId'];
      if (!isTokenText(tokenId)) return refuse(400, 'not a token ID');
      const owner = addressOf(body['owner']);
      if (owner === null) return refuse(400, 'not an address');
      const season = body['season'];
      if (!wholeIn(season, 1, MOST_SEASON)) return refuse(400, 'season is not a whole number from 1 to 1000000');
      return placed(dev.chain.emitActivated(tokenId, owner, season));
    },
  },
  {
    method: 'POST',
    path: '/api/v1/dev/owner',
    keys: ['tokenId', 'owner'],
    handler: ({ body }) => {
      const tokenId = body['tokenId'];
      if (!isTokenText(tokenId)) return refuse(400, 'not a token ID');
      // null: the Pal has no owner, as the mock's `setOwner` reads it.
      if (body['owner'] === null) {
        dev.chain.setOwner(tokenId, null);
        return json(200, {});
      }
      const owner = addressOf(body['owner']);
      if (owner === null) return refuse(400, 'not an address');
      dev.chain.setOwner(tokenId, owner);
      return json(200, {});
    },
  },
  {
    method: 'POST',
    path: '/api/v1/dev/mine',
    keys: ['blocks'],
    handler: ({ body }) => {
      const blocks = body['blocks'];
      if (!wholeIn(blocks, 1, MOST_BLOCKS)) return refuse(400, 'blocks is not a whole number from 1 to 1000');
      return json(200, { head: dev.chain.mine(blocks) });
    },
  },
  {
    method: 'POST',
    path: '/api/v1/dev/clock',
    keys: ['advance'],
    handler: ({ body, now }) => {
      const advance = body['advance'];
      if (!wholeIn(advance, 1, MOST_ADVANCE_MS)) return refuse(400, 'advance is not a whole number of milliseconds from 1 to 31622400000');
      // An advance of 0 moves nothing: it reads the offset in force.
      if (dev.advance(0) + advance > MOST_OFFSET_MS) return refuse(400, 'the clock is moved 100 years at most');
      // `now` is the server's time after the move: this request's, read before it, plus the advance.
      return json(200, { offset: dev.advance(advance), now: now + advance });
    },
  },
];
