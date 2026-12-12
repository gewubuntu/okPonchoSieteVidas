import { describe, expect, it } from 'vitest';
import { artFiles, type ArtFiles } from './files';

/** The file names an art set's images are loaded from, the plaza and the sun only where there are. */
const names = (f: ArtFiles): string[] =>
  [f.skyStrips, f.sun, ...f.clouds, f.far, f.mid, f.plaza, f.ground, f.decor].filter((u): u is string => u !== null).map((u) => u.split('/').at(-1)!.split('?')[0]!);

describe('GDD-TEC-03 only the played level files are loaded', () => {
  it('GDD-TEC-03 a canyon level loads the canyon files and a mine level the mine files, and none of the other', () => {
    const canyon = names(artFiles('sierra', 'barranca'));
    const mine = names(artFiles('sierra', 'mina'));
    expect(canyon).toEqual(['sky-strips.png', 'cloud-0.png', 'cloud-1.png', 'cloud-2.png', 'far-barranca.png', 'mid-barranca.png', 'ground.png', 'decor.png']);
    // The mine has no clouds and no sun.
    expect(mine).toEqual(['sky-mina.png', 'far-mina.png', 'mid-mina.png', 'ground-mina.png', 'decor-mina.png']);
    expect(canyon.filter((n) => mine.includes(n))).toEqual([]);
  });

  it('GDD-TEC-03 a shed level loads the canyon sky and far strip, no clouds, its own back wall and the mine ground and decor', () => {
    expect(names(artFiles('sierra', 'casa'))).toEqual(['sky-strips.png', 'far-barranca.png', 'mid-casa.png', 'ground-mina.png', 'decor-mina.png']);
  });

  it('GDD-TEC-03 a peaks level loads the canyon sky, the four clouds, its own far and mid and the canyon ground and decor', () => {
    expect(names(artFiles('sierra', 'cumbres'))).toEqual(['sky-strips.png', 'cloud-0.png', 'cloud-1.png', 'cloud-2.png', 'cloud-3.png', 'far-cumbres.png', 'mid-cumbres.png', 'ground.png', 'decor.png']);
    // The canyon's own list has neither the bank nor a peaks file.
    expect(names(artFiles('sierra', 'barranca')).filter((n) => n === 'cloud-3.png' || n.includes('cumbres'))).toEqual([]);
  });

  it('GDD-TEC-03 a ruins level loads the Selva files, and none of another world', () => {
    const ruins = artFiles('selva', 'ruinas');
    expect(names(ruins)).toEqual(['sky-strips.png', 'sun.png', 'cloud-0.png', 'cloud-1.png', 'cloud-2.png', 'far-ruinas.png', 'mid-ruinas.png', 'ground.png', 'decor.png']);
    // The same names as the Sierra's sky strips, clouds, ground and decor, but the Selva's own files.
    const urls = [ruins.skyStrips, ruins.sun, ...ruins.clouds, ruins.far, ruins.mid, ruins.plaza, ruins.ground, ruins.decor].filter((u): u is string => u !== null);
    expect(urls).toHaveLength(9);
    for (const u of urls) expect(u, u).toContain('assets/sprites/selva/');
  });

  it('GDD-TEC-03 the other worlds load their own files whatever place is asked', () => {
    expect(names(artFiles('mercado', null))).toContain('plaza.png');
    expect(names(artFiles('desierto', null))).toContain('sun.png');
  });
});
