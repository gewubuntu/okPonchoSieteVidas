import type { Plugin } from 'vite';

export function smallPng(png: Buffer): Buffer;
export function smallInline(code: string): string;
export function smallPngs(): Plugin;
