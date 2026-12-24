import { describe, expect, it } from 'vitest';
import { figures } from './gdd-figures.mjs';

describe('L-003 the figures in a sentence of the GDD', () => {
  it('gives the number at each #, whole or with decimals, in order', () => {
    expect(figures('The stick, 108.5 x 35 CSS px, lies there.', 'The stick, # x # CSS px, lies there.')).toEqual([108.5, 35]);
    expect(figures('from 20 at 16 and 8', 'from # at # and #')).toEqual([20, 16, 8]);
    // At either end of the sentence too, the whole number.
    expect(figures('it is 121 at 360.5', '# at #')).toEqual([121, 360.5]);
  });

  it('gives null for a sentence that is not there word for word', () => {
    expect(figures('from 20 at about 16', 'from # at #')).toBeNull();
    expect(figures('from 20 to 16', 'from # at #')).toBeNull();
    expect(figures('', 'from # at #')).toBeNull();
  });

  it('gives null for a sentence that stands there twice', () => {
    expect(figures('from 20 at 16, and from 10 at 8', 'from # at #')).toBeNull();
  });

  it("takes the sentence's own signs as they are", () => {
    expect(figures('(41 px). Why?', '(# px). Why?')).toEqual([41]);
    expect(figures('41xpx', '#.px')).toBeNull();
  });
});
