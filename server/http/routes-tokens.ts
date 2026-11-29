// GDD-TEC-10 ("Start token", "Lives ledger"), GDD-LIFE-06: the start token, the next world's token, the start of an attempt and the
// lives left, each for the wallet of the request's session. Placeholders (the main session's choice; no decision names them): the four paths, as the /api/v1 prefix
// is (app.ts). Placeholder (Open Question 53 (a), its recommended reading): a guest gets no token and no count from the server, so every
// route here first reads the session, and a guest is refused before anything else is read. The three POSTs are under the pipeline's
// Origin rule (ADR 0004, "Sessions": state-changing requests). A body's fields are what a client sent, unknown until checked (L-102).
import { sessionOf } from '../sessions';
import { issueContinue, issueStart, livesOf, startAttempt, type Issued, type TokenDeps } from '../tokens/issue';
import type { AppDeps, Context, Route } from './app';
import { isRecord, json, refuse } from './boundary';

const tokenDeps = ({ store, chain, config, key, sim, random }: AppDeps): TokenDeps => ({ store, chain, config, privateKey: key.privateKey, sim, random });

/** The session's wallet, or null for a guest. */
const walletOf = ({ deps, session, now }: Context): string | null => sessionOf(deps.store, session, now);
/** Placeholder: a 403, not a 401, as for a refused sign-in (routes-session.ts): a 401 must carry a WWW-Authenticate header, and none fits. */
const guest = (): Response => refuse(403, 'not signed in');

/** Placeholder: at most 78 digits, those of 2^256 - 1; `isTokenId` has no bound of its own, and `BigInt` of a long text is slow. */
const TOKEN_ID = /^\d{1,78}$/;
type HeroAsked = { kind: 'poncho' } | { kind: 'pal'; tokenId: string };
/** The hero asked for: exactly `{ kind: 'poncho' }`, or exactly `{ kind: 'pal', tokenId }` with 1 to 78 digits; null: not a hero. */
function heroOf(value: unknown): HeroAsked | null {
  if (!isRecord(value)) return null;
  const fields = Object.keys(value).length;
  if (value['kind'] === 'poncho' && fields === 1) return { kind: 'poncho' };
  const tokenId = value['tokenId'];
  if (value['kind'] === 'pal' && fields === 2 && typeof tokenId === 'string' && TOKEN_ID.test(tokenId)) return { kind: 'pal', tokenId };
  return null;
}

/** An issued token as the client gets it: its text, until when it can be started, and the ledger life it took. Placeholder (the main session's choice, as the other answers' fields here are): no decision names an answer's shape. */
const issuedAnswer = (issued: Extract<Issued, { ok: true }>): Response => json(200, { token: issued.token, startBy: issued.payload.startBy, cost: issued.payload.cost });

export const tokenRoutes: readonly Route[] = [
  {
    method: 'POST',
    path: '/api/v1/tokens/start',
    keys: ['world', 'hero'],
    handler: async (context) => {
      const wallet = walletOf(context);
      if (wallet === null) return guest();
      const { deps, now, body } = context;
      const hero = heroOf(body['hero']);
      if (hero === null) return refuse(400, 'not a hero');
      const world = body['world'];
      // A number that is none of the seven worlds is the token's own refusal, with the same text, answered 403.
      if (typeof world !== 'number') return refuse(400, 'world is not one of the seven');
      const issued = await issueStart(tokenDeps(deps), { player: wallet, hero, world }, now);
      if (issued.ok) return issuedAnswer(issued);
      // GDD-TEC-10: with no ledger life left the token is refused with the time of the next reset (GDD-UI-06's timer).
      if (issued.resetAt !== undefined) return json(403, { error: issued.reason, resetAt: issued.resetAt });
      return refuse(403, issued.reason);
    },
  },
  {
    method: 'POST',
    path: '/api/v1/tokens/continue',
    keys: ['world'],
    handler: (context) => {
      const wallet = walletOf(context);
      if (wallet === null) return guest();
      const { deps, now, body } = context;
      // As for a start token: what is no number is a 400, a number that is no world the token's own refusal.
      if (typeof body['world'] !== 'number') return refuse(400, 'world is not one of the seven');
      const issued = issueContinue(tokenDeps(deps), { player: wallet, world: body['world'] }, now);
      return issued.ok ? issuedAnswer(issued) : refuse(403, issued.reason);
    },
  },
  {
    method: 'POST',
    path: '/api/v1/tokens/begin',
    keys: ['token'],
    handler: (context) => {
      const wallet = walletOf(context);
      if (wallet === null) return guest();
      const { deps, now, body } = context;
      const started = startAttempt(deps.store, deps.key.publicKey, body['token'], now, wallet);
      if (!started.ok) return refuse(403, started.reason);
      const { world, hero, seed } = started.payload;
      return json(200, { world, hero, seed });
    },
  },
  {
    method: 'GET',
    path: '/api/v1/lives',
    keys: [],
    handler: (context) => {
      const wallet = walletOf(context);
      if (wallet === null) return guest();
      return json(200, livesOf(context.deps.store, context.deps.config, wallet, context.now));
    },
  },
];
