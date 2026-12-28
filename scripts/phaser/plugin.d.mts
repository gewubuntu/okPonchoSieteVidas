import type { Plugin } from 'vite';

export function buildPhaser(): Promise<string>;
export function phaserParts(): Plugin;
