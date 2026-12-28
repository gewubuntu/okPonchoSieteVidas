// GDD-TEC-03: the picked parts of Phaser hold everything the game's code asks of it.
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPhaser } from './plugin.mjs';

const ENTRY = readFileSync(new URL('entry.cjs', import.meta.url), 'utf8');
const CODE = globSync('src/**/*.ts')
  .filter((file) => !file.endsWith('.test.ts'))
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n');
const used = (pattern) => [...new Set([...CODE.matchAll(pattern)].map((m) => m[1]))].sort();

describe('GDD-TEC-03 the parts of Phaser', () => {
  it('GDD-TEC-03 every object the scenes add and every file they load has its factory in the entry', () => {
    const objects = used(/\b(?:this|scene)\s*\.add\s*\.(\w+)/g).filter((name) => name !== 'existing');
    expect(objects).toContain('tileSprite');
    for (const name of objects) expect(ENTRY, name).toMatch(new RegExp(`/${name}Factory'\\)`, 'i'));
    const files = used(/\bload\s*\.(image|spritesheet|audio|\w+(?=\(['\`]))/g).filter((name) => !['on', 'once', 'off'].includes(name));
    expect(files).toEqual(['audio', 'image', 'spritesheet']);
    for (const name of files) expect(ENTRY, name).toMatch(new RegExp(`/${name === 'spritesheet' ? 'SpriteSheet' : name}File'\\)`, 'i'));
  });

  it('GDD-TEC-03 every name of Phaser the code reads is in the entry', () => {
    // Types are named the same way (`Phaser.Input.Pointer`) and cost nothing: they too are in the entry's areas.
    const names = used(/\bPhaser\.([A-Z]\w+)/g).filter((name) => name !== name.toUpperCase());
    expect(names).toContain('Game');
    for (const name of names) expect(ENTRY, name).toMatch(new RegExp(`^  ${name}: `, 'm'));
  });

  it('GDD-TEC-03 the bundle leaves the physics engines out and answers every build switch', async () => {
    const code = await buildPhaser();
    expect(code).toMatch(/export (default|\{)/);
    expect(code).not.toMatch(/require_Matter|require_ArcadePhysics\b/);
    expect(code).not.toMatch(/typeof (CANVAS_RENDERER|WEBGL_RENDERER|WEBGL_DEBUG|FEATURE_SOUND|PLUGIN_\w+)/);
  });
});
