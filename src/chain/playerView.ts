// GDD-UI-06: the player chip and the player screen, drawn on the canvas in the game's own look (the UI's font, colours, panel and row
// plates of GDD-ART-07, the settings screen's rows; the chip is a woven tag, `chipTag.ts`). The scene makes it only with the switch on
// (`CHAIN_FEATURES`, GDD-CHAIN-01), so a build with the switch off holds none of it, and calls `draw` each frame from `drawTitle`.
import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, PLAYER_CHIP, SETTINGS_MENU, UI_LOOK, UI_PANEL } from '../config/tuning';
import type { Language } from '../sim/settings';
import type { TitleState } from '../sim/title';
import { textWidth } from '../ui/pixelFont';
import type { Insets } from '../ui/safeArea';
import { languageValueX } from '../ui/settingsMenu';
import { TEXT } from '../ui/text';
import { newTexture, PixelText } from '../ui/PixelText';
import { RowPlates, uiColour, UiPanel } from '../ui/UiPanel';
import { panelBox } from '../ui/uiParts';
import { chipTag } from './chipTag';
import { accountRowDisplay, chipLabel, playerState, rowGreyed, type PlayerRow, type PlayerState } from './player';
import { chipAt, chipBox, layoutPlayerMenu, noteY, playerMenuItemAt, type ChipBox } from './playerLayout';
import { serverConfig } from './serverConfig';
import { CHAIN_TEXT } from './text';
import { walletSession } from './wallet';

/** What `PlayerView` drew, for the playtests (`PonchoDebug.playerDrawn`). */
export interface PlayerDrawn {
  state: PlayerState;
  /** `text` is the label on the tag as painted last; `chosen` that it is shown and was painted chosen. */
  chip: { shown: boolean; text: string; chosen: boolean; box: ChipBox | null };
  screen: {
    shown: boolean;
    title: string;
    rows: { item: PlayerRow; label: string; value: string | null; color: string }[];
    chosen: PlayerRow | null;
    note: string;
    noteShown: boolean;
    prompt: string;
  };
}

const CHOSEN = UI_LOOK.cream;
const PALE = UI_LOOK.dim;
/** The greyed colour of the results menu's "Next level" (GDD-UI-02). */
const GREYED = UI_LOOK.greyed;
/** The hero shown on the player screen (hero select is not in the first wave): a name, the same in every language. */
const HERO = 'Poncho';

export class PlayerView {
  /** The tag, an image on a canvas texture of its own, in drawing px shown at half scale. */
  private readonly chip: Phaser.GameObjects.Image;
  private readonly chipCanvas: Phaser.Textures.CanvasTexture;
  /** What the tag shows as painted last: it is painted again only when one of these changes. */
  private tag: { label: string; chosen: boolean; drop: number } | null = null;
  private readonly screen: Phaser.GameObjects.Container;
  private readonly screenTitle: PixelText;
  private readonly prompt: PixelText;
  private readonly labels: Record<PlayerRow, PixelText>;
  private readonly accountValue: PixelText;
  private readonly heroValue: PixelText;
  private readonly plates: RowPlates;
  private readonly note: PixelText;
  /** The chip's box as last drawn (null while it is hidden) and whether the rows are shown, which a tap is read against. */
  private box: ChipBox | null = null;
  private rowsShown = false;
  private painted: PlayerDrawn = {
    state: 'guest',
    chip: { shown: false, text: '', chosen: false, box: null },
    screen: { shown: false, title: '', rows: [], chosen: null, note: '', noteShown: false, prompt: '' },
  };

  constructor(scene: Phaser.Scene) {
    const canvas = newTexture(scene);
    this.chipCanvas = canvas;
    this.chip = scene.add.image(0, 0, canvas.key).setOrigin(0).setScale(0.5).setScrollFactor(0).setDepth(11).setVisible(false);
    // Scenes are replaced for each level: the texture goes with its image.
    this.chip.once(Phaser.GameObjects.Events.DESTROY, () => scene.textures.remove(canvas.key));

    // The screen, as the settings screen opened from the title: the dim over the level, the panel with its top band alone, the title line at the same place.
    const dim = scene.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, uiColour(UI_LOOK.night), UI_PANEL.dim).setOrigin(0);
    const panel = new UiPanel(scene, UI_PANEL.settings.w, false);
    panel.place(panelBox(UI_PANEL.settings, BASE_HEIGHT));
    this.screenTitle = new PixelText(scene, BASE_WIDTH / 2, SETTINGS_MENU.titleY, '', { size: 2, shadow: UI_LOOK.red });
    // Upright, the whole level is drawn small, so the prompt is set twice the text size, wrapped to the panel.
    this.prompt = new PixelText(scene, BASE_WIDTH / 2, 146, '', { size: 2, wrap: SETTINGS_MENU.width, align: 'center' }).setOrigin(0.5, 0);
    this.plates = new RowPlates(scene, 'row-wide', 3);
    this.labels = {
      account: new PixelText(scene, 0, 0, '').setOrigin(0, 0.5),
      hero: new PixelText(scene, 0, 0, '').setOrigin(0, 0.5),
      back: new PixelText(scene, 0, 0, ''),
    };
    this.accountValue = new PixelText(scene, 0, 0, '');
    this.heroValue = new PixelText(scene, 0, 0, HERO);
    this.note = new PixelText(scene, BASE_WIDTH / 2, 0, '', { color: GREYED });
    this.screen = scene.add
      .container(0, 0, [
        dim,
        ...panel.objects,
        this.screenTitle,
        this.prompt,
        ...this.plates.objects,
        this.labels.account,
        this.labels.hero,
        this.labels.back,
        this.accountValue,
        this.heroValue,
        this.note,
      ])
      .setScrollFactor(0)
      .setDepth(11)
      .setVisible(false);
  }

  /**
   * One frame: the chip is shown while the title is, sideways, with the settings and the player screen closed, at the safe area's inside;
   * the screen while the player screen is open, in place of the title screen, its rows hidden upright where it asks to turn sideways. The
   * texts are in `language` from this frame.
   */
  draw(title: TitleState, language: Language, k: number, insets: Insets): void {
    const t = CHAIN_TEXT[language];
    const session = walletSession();
    const state = playerState(serverConfig(), session);
    // The chip.
    const chipShown = title.shown && title.settings === null && title.player === null && !title.portrait;
    const chosen = title.choice === 'chip';
    const tagLabel = chipLabel(state, session, t);
    const box = chipBox(textWidth(tagLabel), insets);
    // How far the cloth's top lies under the threads', which hang from the same place wherever the safe area puts the tag.
    const drop = box.y - PLAYER_CHIP.thread.top;
    if (this.tag?.label !== tagLabel || this.tag.chosen !== chosen || this.tag.drop !== drop) {
      this.tag = { label: tagLabel, chosen, drop };
      this.paintTag(tagLabel, chosen, box.w, drop);
    }
    // The picture's left edge is the outline's, 1 px left of the cloth.
    this.chip.setPosition(box.x - 1, PLAYER_CHIP.thread.top).setVisible(chipShown);
    this.box = chipShown ? box : null;
    // The screen.
    // `title.shown` is not asked: `titleFrame` keeps the title up while the player screen is open (its `start` is null then, "Picking the chip opens the player screen").
    const open = title.player !== null;
    const upright = title.portrait;
    const show = open && !upright;
    this.screen.setVisible(open);
    this.screenTitle.setText(t.player);
    const prompt = open && upright ? TEXT[language].sideways : '';
    if (this.prompt.text !== prompt) this.prompt.setText(prompt);
    const acct = accountRowDisplay(state, session, t);
    this.labels.account.setText(acct.label);
    this.labels.hero.setText(t.hero);
    this.labels.back.setText(TEXT[language].back);
    const rows = layoutPlayerMenu(k);
    const row = open ? title.player : null;
    const painted: PlayerDrawn['screen']['rows'] = [];
    this.plates.draw(rows, rows.findIndex((r) => r.item === row), show);
    this.accountValue.setVisible(false);
    this.heroValue.setVisible(false);
    for (const r of rows) {
      const label = this.labels[r.item];
      const isChosen = r.item === row;
      const greyed = rowGreyed(r.item, state);
      // A greyed row is drawn as the results menu draws its greyed "Next level": greyed unless it is the chosen one.
      const colour = isChosen ? CHOSEN : greyed ? GREYED : PALE;
      label.setVisible(show).setColor(colour);
      if (r.item === 'back') label.setPosition(r.x + r.w / 2, r.y + r.h / 2);
      else label.setPosition(r.x + SETTINGS_MENU.labelInset, r.y + r.h / 2);
      let value: string | null = null;
      if (r.item === 'account') {
        if (acct.value !== null) {
          this.accountValue.setText(acct.value).setPosition(languageValueX({ ...r, item: 'language' }), r.y + r.h / 2).setColor(colour).setVisible(show);
        }
        value = this.accountValue.visible ? this.accountValue.text : null;
      } else if (r.item === 'hero') {
        // The hero's name where the settings rows show their value (the Language row's place).
        this.heroValue.setText(HERO).setPosition(languageValueX({ ...r, item: 'language' }), r.y + r.h / 2).setColor(colour).setVisible(show);
        value = HERO;
      }
      if (show) painted.push({ item: r.item, label: label.text, value, color: colour });
    }
    const noteShown = show && state === 'noServer';
    this.note.setText(t.noServer).setPosition(BASE_WIDTH / 2, noteY(rows)).setVisible(noteShown);
    this.rowsShown = show;
    this.painted = {
      state,
      chip: { shown: chipShown, text: this.tag.label, chosen: chipShown && this.tag.chosen, box: this.box },
      screen: { shown: open, title: this.screenTitle.text, rows: painted, chosen: this.markedRow(rows), note: noteShown ? this.note.text : '', noteShown, prompt: this.prompt.text },
    };
  }

  private paintTag(label: string, chosen: boolean, w: number, drop: number): void {
    const tag = chipTag(label, chosen, w, drop);
    this.chipCanvas.setSize(tag.width, tag.height);
    const ctx = this.chipCanvas.context;
    ctx.clearRect(0, 0, tag.width, tag.height);
    for (const r of tag.rects) {
      ctx.fillStyle = r.color;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    this.chipCanvas.refresh();
    // `setSize` resizes the frame, not the image, which keeps the size it had.
    this.chip.setSizeToFrame();
  }

  /** The row on the red plate as drawn (null while none is): found by where the plate is, not from the state it was placed by. */
  private markedRow(rows: readonly { item: PlayerRow }[]): PlayerRow | null {
    const y = this.plates.chosenY();
    return y === null ? null : (rows.find((r) => this.labels[r.item].y === y)?.item ?? null);
  }

  /** What a tap at the game point means as last drawn: on the chip while it is shown, on a row of the player screen while its rows are. */
  tapAt(x: number, y: number, k: number): { chip: boolean; player: PlayerRow | null } {
    return { chip: this.box !== null && chipAt(this.box, x, y, k), player: this.rowsShown ? playerMenuItemAt(layoutPlayerMenu(k), x, y) : null };
  }

  /** What was drawn in the last `draw`. */
  drawn(): PlayerDrawn {
    return this.painted;
  }
}
