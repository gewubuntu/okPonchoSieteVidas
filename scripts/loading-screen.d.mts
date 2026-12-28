import type { Plugin } from 'vite';

export function drawSubtitle(): { width: number; height: number; pad: { left: number; top: number }; png: Buffer };
export function withDrawings(html: string): string;
export function loadingScreen(): Plugin;
