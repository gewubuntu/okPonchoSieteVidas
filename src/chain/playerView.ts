// GDD-UI-06: the player chip and the player screen, drawn on the canvas in the game's own look (the menus' font, colours and row marker, the
// settings screen's rows, Poncho's face cut from his idle frame). The scene makes it only with the switch on (`CHAIN_FEATURES`,
// GDD-CHAIN-01), so a build with the switch off holds none of it, and calls `draw` each frame from `drawTitle`.
import type Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, PAUSE_MENU, PLAYER_CHIP, RESULTS_MENU, SETTINGS_MENU } from '../config/tuning';
import type { Language } from '../sim/settings';
import type { TitleState } from '../sim/title';
import { ponchoFrame } from '../ui/ponchoLooks';
import type { Insets } from '../ui/safeArea';
import { languageValueX } from '../ui/settingsMenu';
import { TEXT } from '../ui/text';
import { accountRowDisplay, chipLabel, playerState, rowGreyed, type PlayerRow, type PlayerState } from './player';
import { chipAt, chipBox, layoutPlayerMenu, noteY, playerMenuItemAt, type ChipBox } from './playerLayout';
import { serverConfig } from './serverConfig';
import { CHAIN_TEXT } from './text';
import { walletSession } from './wallet';

/** What `PlayerView` drew, for the playtests (`PonchoDebug.playerDrawn`). */
export interface PlayerDrawn {
  state: PlayerState;
  chip: { shown: boolean; text: string; chosen: boolean; box: ChipBox | null; marker: boolean; faceShown: boolean };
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

const CHOSEN = '#fff3dc';
const PALE = '#9ba3c4';
/** The greyed colour of the results menu's "Next level" (GDD-UI-02). */
const GREYED = `#${RESULTS_MENU.greyed.toString(16).padStart(6, '0')}`;
/** A text style in the menus' font. */
const style = (size: number, color: string) => ({ fontFamily: 'monospace', fontSize: `${size}px`, color });
/** The name of the frame cut from Poncho's idle frame, added to his texture once. */
const FACE_FRAME = 'chipFace';
/** The hero shown on the player screen (hero select is not in the first wave): a name, the same in every language. */
const HERO = 'Poncho';

export class PlayerView {
  private readonly chip: Phaser.GameObjects.Container;
  private readonly face: Phaser.GameObjects.Image;
  private readonly chipText: Phaser.GameObjects.Text;
  private readonly chipMarker: Phaser.GameObjects.Text;
  private readonly screen: Phaser.GameObjects.Container;
  private readonly screenTitle: Phaser.GameObjects.Text;
  private readonly prompt: Phaser.GameObjects.Text;
  private readonly labels: Record<PlayerRow, Phaser.GameObjects.Text>;
  private readonly accountValue: Phaser.GameObjects.Text;
  private readonly heroValue: Phaser.GameObjects.Text;
  private readonly marker: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;
  /** The chip's box as last drawn (null while it is hidden) and whether the rows are shown, which a tap is read against. */
  private box: ChipBox | null = null;
  private rowsShown = false;
  private painted: PlayerDrawn = {
    state: 'guest',
    chip: { shown: false, text: '', chosen: false, box: null, marker: false, faceShown: false },
    screen: { shown: false, title: '', rows: [], chosen: null, note: '', noteShown: false, prompt: '' },
  };

  constructor(scene: Phaser.Scene) {
    // Poncho's face: the head of his idle frame as a frame of its own on his texture (it is cut from the approved sheet, nothing is drawn).
    const texture = scene.textures.get('poncho');
    if (!texture.has(FACE_FRAME)) {
      const idle = texture.get(ponchoFrame('idle'));
      const crop = PLAYER_CHIP.faceCrop;
      texture.add(FACE_FRAME, idle.sourceIndex, idle.cutX + crop.x, idle.cutY + crop.y, crop.w, crop.h);
    }
    const menuStyle = style(PAUSE_MENU.textSize, PALE);
    this.face = scene.add.image(0, 0, 'poncho', FACE_FRAME).setOrigin(0).setDisplaySize(PLAYER_CHIP.face, PLAYER_CHIP.face);
    this.chipText = scene.add.text(0, 0, '', style(PLAYER_CHIP.fontSize, PALE)).setOrigin(0, 0.5);
    this.chipMarker = scene.add.text(0, 0, '>', style(PLAYER_CHIP.fontSize, CHOSEN)).setOrigin(1, 0.5);
    this.chip = scene.add.container(0, 0, [this.face, this.chipText, this.chipMarker]).setScrollFactor(0).setDepth(11).setVisible(false);

    // The screen, as the settings screen opened from the title: a veil at alpha 0.82 over the title, the title line at the same place.
    const veil = scene.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, 0x0d1020, 0.82).setOrigin(0);
    this.screenTitle = scene.add.text(BASE_WIDTH / 2, SETTINGS_MENU.titleY, '', style(16, CHOSEN)).setOrigin(0.5);
    this.prompt = scene.add.text(BASE_WIDTH / 2, 146, '', style(12, PALE)).setOrigin(0.5);
    this.labels = {
      account: scene.add.text(0, 0, '', menuStyle).setOrigin(0, 0.5),
      hero: scene.add.text(0, 0, '', menuStyle).setOrigin(0, 0.5),
      back: scene.add.text(0, 0, '', menuStyle).setOrigin(0.5),
    };
    this.accountValue = scene.add.text(0, 0, '', menuStyle).setOrigin(0.5);
    this.heroValue = scene.add.text(0, 0, HERO, menuStyle).setOrigin(0.5);
    this.marker = scene.add.text(0, 0, '>', menuStyle).setOrigin(1, 0.5);
    this.note = scene.add.text(BASE_WIDTH / 2, 0, '', style(10, GREYED)).setOrigin(0.5);
    this.screen = scene.add
      .container(0, 0, [
        veil,
        this.screenTitle,
        this.prompt,
        this.labels.account,
        this.labels.hero,
        this.labels.back,
        this.accountValue,
        this.heroValue,
        this.marker,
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
    const chipTextValue = chipLabel(state, session, t);
    if (this.chipText.text !== chipTextValue) this.chipText.setText(chipTextValue);
    this.chip.setVisible(chipShown);
    this.face.setVisible(chipShown);
    const box = chipBox(this.chipText.width, insets);
    this.box = chipShown ? box : null;
    this.face.setPosition(box.faceX, box.faceY);
    this.chipText.setPosition(box.textX, box.textY).setColor(chosen ? CHOSEN : PALE);
    // The marker's right edge at the chip's left edge (`PLAYER_CHIP.left` leaves room for it), its left edge then near the lives' left edge.
    this.chipMarker.setPosition(box.x, box.textY).setVisible(chipShown && chosen);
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
    this.marker.setVisible(false);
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
      if (show && isChosen) this.marker.setPosition(r.item === 'back' ? label.x - label.width / 2 - 8 : label.x - 8, label.y).setVisible(true);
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
      chip: { shown: chipShown, text: this.chipText.text, chosen: chipShown && chosen, box: this.box, marker: this.chipMarker.visible, faceShown: this.face.visible },
      screen: { shown: open, title: this.screenTitle.text, rows: painted, chosen: this.markedRow(rows), note: noteShown ? this.note.text : '', noteShown, prompt: this.prompt.text },
    };
  }

  /** The row the `>` stands beside as drawn (null while it is hidden): found by where the marker is, not from the state it was placed by. */
  private markedRow(rows: readonly { item: PlayerRow }[]): PlayerRow | null {
    return this.marker.visible ? (rows.find((r) => this.labels[r.item].y === this.marker.y)?.item ?? null) : null;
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
