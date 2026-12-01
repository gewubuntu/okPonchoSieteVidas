import { describe, expect, it } from 'vitest';
import { TAP_OFF, type PauseEvent } from '../sim/pause';
import { accountAction, accountRowDisplay, chipLabel, PLAYER_ROWS, playerEvent, playerState, rowGreyed } from './player';
import { CHAIN_TEXT } from './text';

const WALLET = '0x19e7e376e7c213b7e7e7e46cc70a5dd086daff2a';
const SHORT = '0x19e7\u2026ff2a';

describe('GDD-UI-06 the player screen', () => {
  it('the rows are the wallet, the hero and Back, the wallet first', () => {
    expect(PLAYER_ROWS).toEqual(['account', 'hero', 'back']);
    expect(playerEvent.first).toBe('account');
  });

  it('Up and Down move with no wrap-around', () => {
    expect(playerEvent('account', 'menuUp')).toEqual({ row: 'account' });
    expect(playerEvent('account', 'menuDown')).toEqual({ row: 'hero' });
    expect(playerEvent('hero', 'menuUp')).toEqual({ row: 'account' });
    expect(playerEvent('hero', 'menuDown')).toEqual({ row: 'back' });
    expect(playerEvent('back', 'menuUp')).toEqual({ row: 'hero' });
    expect(playerEvent('back', 'menuDown')).toEqual({ row: 'back' });
  });

  it('Pick on account requests account action', () => {
    expect(playerEvent('back', 'pick')).toBe('back');
    expect(playerEvent('hero', 'pick')).toEqual({ row: 'hero' });
    expect(playerEvent('account', 'pick')).toEqual({ row: 'account', action: 'account' });
  });

  it('Escape and start leave', () => {
    for (const e of ['key', 'start'] as const) expect(playerEvent('hero', e), e).toBe('back');
    expect(playerEvent('back', 'key')).toBe('back');
  });

  it("Left, Right, the pause button's place, blur and turning keep the row", () => {
    for (const e of ['menuLeft', 'menuRight', 'button', 'blur', 'portrait', 'landscape'] as const) {
      expect(playerEvent('hero', e), e).toEqual({ row: 'hero' });
      expect(playerEvent('back', e), e).toEqual({ row: 'back' });
    }
  });

  it('A tap chooses its row, Back leaves, account requests action', () => {
    expect(playerEvent('account', { ...TAP_OFF, player: 'hero' })).toEqual({ row: 'hero' });
    expect(playerEvent('account', { ...TAP_OFF, player: 'back' })).toBe('back');
    expect(playerEvent('hero', { ...TAP_OFF, player: 'account' })).toEqual({ row: 'account', action: 'account' });
    expect(playerEvent('hero', TAP_OFF)).toEqual({ row: 'hero' });
    expect(playerEvent('back', TAP_OFF)).toEqual({ row: 'back' });
    const other: PauseEvent = { ...TAP_OFF, title: 'chip' };
    expect(playerEvent('hero', other)).toEqual({ row: 'hero' });
  });

  it('playerState combines server config and wallet session', () => {
    expect(playerState(null)).toBe('guest');
    expect(playerState({ ok: true, config: {} })).toBe('guest');
    expect(playerState({ ok: false })).toBe('noServer');
    expect(playerState(null, { status: 'signingIn' })).toBe('signingIn');
    expect(playerState({ ok: true, config: {} }, { status: 'signingIn' })).toBe('signingIn');
    expect(playerState({ ok: true, config: {} }, { status: 'wallet', wallet: WALLET })).toBe('wallet');
    expect(playerState({ ok: false }, { status: 'wallet', wallet: WALLET })).toBe('noServer');
    expect(playerState({ ok: false }, { status: 'signingIn' })).toBe('noServer');
  });

  it('Only the wallet row greys, for noServer and signingIn', () => {
    expect(rowGreyed('account', 'noServer')).toBe(true);
    expect(rowGreyed('account', 'signingIn')).toBe(true);
    expect(rowGreyed('account', 'guest')).toBe(false);
    expect(rowGreyed('account', 'wallet')).toBe(false);
    expect(rowGreyed('hero', 'noServer')).toBe(false);
    expect(rowGreyed('hero', 'signingIn')).toBe(false);
    expect(rowGreyed('back', 'noServer')).toBe(false);
    expect(rowGreyed('back', 'signingIn')).toBe(false);
  });

  it('accountAction allows signIn for guest and signOut for wallet only', () => {
    expect(accountAction('guest')).toBe('signIn');
    expect(accountAction('wallet')).toBe('signOut');
    expect(accountAction('signingIn')).toBeNull();
    expect(accountAction('noServer')).toBeNull();
  });

  it('chipLabel and accountRowDisplay match every state', () => {
    const en = CHAIN_TEXT.en;
    const guest = { status: 'guest' } as const;
    const signingIn = { status: 'signingIn' } as const;
    const wallet = { status: 'wallet', wallet: WALLET } as const;

    expect(chipLabel('guest', guest, en)).toBe('Guest');
    expect(chipLabel('noServer', guest, en)).toBe('Guest');
    expect(chipLabel('noServer', wallet, en)).toBe('Guest');
    expect(chipLabel('signingIn', signingIn, en)).toBe('Signing in\u2026');
    expect(chipLabel('wallet', wallet, en)).toBe(SHORT);

    expect(accountRowDisplay('guest', guest, en)).toEqual({ label: 'Connect wallet', value: null });
    expect(accountRowDisplay('noServer', guest, en)).toEqual({ label: 'Connect wallet', value: null });
    expect(accountRowDisplay('noServer', wallet, en)).toEqual({ label: 'Connect wallet', value: null });
    expect(accountRowDisplay('signingIn', signingIn, en)).toEqual({ label: 'Signing in\u2026', value: null });
    expect(accountRowDisplay('wallet', wallet, en)).toEqual({ label: 'Sign out', value: SHORT });
  });
});
