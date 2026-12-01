import { describe, expect, it } from 'vitest';
import { TAP_OFF, type PauseEvent } from '../sim/pause';
import { PLAYER_ROWS, playerEvent, playerState, rowGreyed } from './player';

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

  it('Pick on Back leaves, on another row stays', () => {
    expect(playerEvent('back', 'pick')).toBe('back');
    expect(playerEvent('hero', 'pick')).toEqual({ row: 'hero' });
    expect(playerEvent('account', 'pick')).toEqual({ row: 'account' });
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

  it('A tap chooses its row, Back leaves, off the rows nothing', () => {
    expect(playerEvent('account', { ...TAP_OFF, player: 'hero' })).toEqual({ row: 'hero' });
    expect(playerEvent('account', { ...TAP_OFF, player: 'back' })).toBe('back');
    expect(playerEvent('hero', { ...TAP_OFF, player: 'account' })).toEqual({ row: 'account' });
    expect(playerEvent('hero', TAP_OFF)).toEqual({ row: 'hero' });
    expect(playerEvent('back', TAP_OFF)).toEqual({ row: 'back' });
    const other: PauseEvent = { ...TAP_OFF, title: 'chip' };
    expect(playerEvent('hero', other)).toEqual({ row: 'hero' });
  });

  it('No server only when the read failed', () => {
    expect(playerState(null)).toBe('guest');
    expect(playerState({ ok: true, config: {} })).toBe('guest');
    expect(playerState({ ok: false })).toBe('noServer');
  });

  it('Only the wallet row greys, and only with no server', () => {
    expect(rowGreyed('account', 'noServer')).toBe(true);
    expect(rowGreyed('account', 'guest')).toBe(false);
    expect(rowGreyed('hero', 'noServer')).toBe(false);
    expect(rowGreyed('back', 'noServer')).toBe(false);
  });
});
