// GDD-UI-02, "Loading": the page's loading screen stands where the title does, and its lives light with the files.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawSubtitle, withDrawings } from '../../scripts/loading-screen.mjs';
import { BASE_HEIGHT, BASE_WIDTH, LIVES_MAX, LOADING, TITLE_LOGO, UI_ART, UI_LOOK } from '../config/tuning';
import { livesLit } from './livesLit';
import { textOrigin, textSize } from './pixelFont';

const PAGE = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
/** What the page's style says of the drawing `name`, its white space made one space. */
const placed = (name: string) => new RegExp(`url\\("\\{\\{${name}\\}\\}"\\)([^,;]*)`).exec(PAGE)![1]!.trim();
const px = (n: number) => `calc(${n} * var(--px))`;

describe('GDD-UI-02 the loading screen', () => {
  it('GDD-UI-02 the page draws the logo, the subtitle and the bands where the title has them', () => {
    expect(PAGE).toContain(`--px: min(100cqw / ${BASE_WIDTH}, 100cqh / ${BASE_HEIGHT})`);
    expect(PAGE).toContain(`background: ${UI_LOOK.night};`);
    expect(placed('logo')).toBe(`${px(TITLE_LOGO.x)} ${px(TITLE_LOGO.y)} / ${px(UI_ART.logo.w / 2)} no-repeat`);
    const { width, height, pad } = drawSubtitle();
    const text = textSize(['Siete Vidas'], 2);
    const at = textOrigin({ pad, width, height, box: { w: text.w * 2, h: text.h * 2 }, layers: [] }, 0.5, 0);
    expect(placed('subtitle')).toBe(`${px(TITLE_LOGO.subtitleX - at.x / 2)} ${px(TITLE_LOGO.subtitleTop - at.y / 2)} / ${px(width / 2)} no-repeat`);
    expect(placed('band-top')).toBe(`0 0 / ${px(UI_ART['band-top'].w / 2)} repeat-x`);
    expect(placed('band-bottom-plain')).toBe(`0 ${px(BASE_HEIGHT - UI_ART['band-bottom-plain'].h / 2)} / ${px(UI_ART['band-bottom-plain'].w / 2)} repeat-x`);
    expect(placed('edge')).toBe(`right top / ${px(UI_ART.edge.w / 2)} repeat-y`);
    expect(placed('weave')).toBe(`left top / ${px(UI_ART.weave.w / 2)}`);
  });

  it('GDD-UI-02 every drawing the page names is put into it', () => {
    const page = withDrawings(PAGE);
    expect(page).not.toContain('{{');
    expect(page.match(/data:image\/png;base64,/g)).toHaveLength(PAGE.match(/\{\{/g)!.length);
  });

  it('GDD-UI-02 the page has seven lives, the first lit, and lights as many as LOADING says for the first files', () => {
    expect(PAGE.match(/<i( class="\w+")?><\/i>/g)).toHaveLength(LIVES_MAX);
    expect(PAGE).toContain(`lit < ${LOADING.pageLives}`);
  });

  it('GDD-UI-02 the lives left light with the share of the files that is in', () => {
    expect([0, 0.3, 0.5, 0.99, 1].map((share) => livesLit(share, 0))).toEqual([0, 2, 3, 6, 7]);
    expect([0, 0.34, 0.99, 1].map((share) => livesLit(share, 4))).toEqual([4, 5, 6, 7]);
  });
});
