// GDD-CTL-03: the on-screen buttons, drawn and read each frame. Layout and hit testing are pure and live in
// touchLayout.ts; this file only talks to Phaser. Shown only on devices that report touch.
import Phaser from 'phaser';
import { BASE_WIDTH, TIPS } from '../config/tuning';
import type { PlayerInput } from '../sim/movement';
import type { ButtonOpacity, TouchLayout } from '../sim/settings';
import { dashedRect } from './dashed';
import { Fingers } from './fingers';
import { effectiveHeld, InputLatch } from './inputLatch';
import { canvasInsets, NO_INSETS, readSafeRect, sameInsets, type Insets } from './safeArea';
import { touchAlpha } from './touchOpacity';
import { claimFinger, layoutTouchButtons, pagePoint, pressedButtons, touchInput, touchState, type FingerClaim, type TouchButton, type TouchButtonId, type TouchMode } from './touchLayout';

const IDLE_ALPHA = 0.35;
const PRESSED_ALPHA = 0.75;
const MODE_KEY = 'poncho.touchMode';
/** Phaser's Graphics command for a line style (`Commands.LINE_STYLE` in Phaser's graphics module, not exported in its types). */
const LINE_STYLE = 6;

/** The player's choice survives a reload; storage can be blocked, so it is only a convenience (GDD-CTL-03). */
const loadMode = (): TouchMode => {
  try {
    return localStorage.getItem(MODE_KEY) === 'stick' ? 'stick' : 'buttons';
  } catch {
    return 'buttons';
  }
};
const saveMode = (mode: TouchMode): void => {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // ignore: the choice just lasts until the page closes
  }
};

export interface TouchDebug {
  visible: boolean;
  buttons: readonly TouchButton[];
  /** Buttons drawn as pressed, read from what was drawn. */
  pressed: readonly TouchButtonId[];
  /** Whether the left thumb zone holds buttons or the slide stick, and the stick's last analog move (-1 to 1). */
  mode: TouchMode;
  stick: number;
  /** GDD-CTL-03 "Touch zones": what each finger down now claimed where it went down, oldest first, held-back fingers included. */
  claims: readonly FingerClaim[];
  /** GDD-UI-05: the button outlined by a tutorial tip, as drawn: 'move' for the left and right buttons or the stick, or null. */
  highlighted: TouchButtonId | 'move' | null;
  /** GDD-CTL-03: the Button opacity step in use, and the alphas of the idle and the pressed buttons' outline in the last `draw()`, as drawn. */
  opacity: ButtonOpacity;
  alphas: { idleOutline: number; pressedOutline: number };
  /** GDD-CTL-03: the Layout in use: 'mirrored' puts every button but pause at its mirror image. */
  layout: TouchLayout;
  /** Every alpha the last `draw()` gave a fill or line style, in order, so a playtest can compare them across the steps. */
  styleAlphas: readonly number[];
  /** GDD-UI-05: the alpha of a tutorial tip's dashed outline as drawn, 0 while none is; the Button opacity does not change it. */
  highlightAlpha: number;
  /** GDD-CTL-03: how far the safe area reaches into the canvas on each side, in game px, as the buttons were last laid out. */
  insets: Insets;
  /** How many times the buttons have been laid out since the controls were made; it stays the same on frames where nothing that places them changed. */
  layouts: number;
  /** GDD-BOS-01: how far, in game px, the camera's scroll moves the drawn buttons and the tip outline on screen (the largest of the two); 0 while they stay where they are laid out, as in a screen shake. */
  shiftY: number;
}

export class TouchControls {
  private readonly enabled: boolean;
  private readonly gfx: Phaser.GameObjects.Graphics;
  /** GDD-UI-05: the dashed outline a tutorial tip draws round a button, just above the buttons, and what it is round. */
  private readonly highlightGfx: Phaser.GameObjects.Graphics;
  private highlighted: TouchButtonId | 'move' | null = null;
  private buttons: TouchButton[] = [];
  private pressed = new Set<TouchButtonId>();
  private drawnPressed: TouchButtonId[] = [];
  private mode: TouchMode = loadMode();
  private stick = 0;
  /** GDD-CTL-03: the Button opacity step, which scales every alpha `draw()` uses, and the outline alphas the last `draw()` used. */
  private opacity: ButtonOpacity = 'medium';
  private drawnAlphas = { idleOutline: 0, pressedOutline: 0 };
  /** GDD-CTL-03: the Layout, standard or mirrored. */
  private layout: TouchLayout = 'standard';
  private styleAlphas: number[] = [];
  /** GDD-CTL-03: the safe-area insets the buttons were last laid out with, and how many layouts there have been. */
  private insets: Insets = NO_INSETS;
  private layouts = 0;
  /** L-006: a tap on Jump or Claw that is over before the next poll still counts for one step. Left and right too: a tap of
   * either ends the Siete vidas gastadas screen (GDD-LIFE-05). */
  private readonly jumpLatch = new InputLatch();
  private readonly leftLatch = new InputLatch();
  private readonly rightLatch = new InputLatch();
  private readonly clawLatch = new InputLatch();
  private readonly fuegoLatch = new InputLatch();
  /** GDD-PWR-03: whether the Fuego button is shown, which is only while Poncho is in the Fuego state. */
  private fuego = false;
  /** Hidden on the title screen (GDD-UI-02). */
  private hidden = false;
  /** GDD-CTL-03 "Touch zones": the fingers on the game's page, from the browser's pointer events, each with what it claimed where it went down. */
  private readonly fingers = new Fingers<FingerClaim>();
  /** A finger went down on the mode switch: the next read flips the mode once, so a tap shorter than a frame flips it too. */
  private pendingFlip = false;
  /** GDD-UI-02: between `notePause()` and `holdBack()`. A tap on the mode switch then waits, and the resume drops it. */
  private paused = false;
  /** GDD-UI-02: the fingers down when the pause began, which keep pressing after it, and the fingers that press nothing until they lift. */
  private downAtPause = new Set<string>();
  private readonly heldBack = new Set<string>();

  constructor(private readonly scene: Phaser.Scene) {
    this.enabled = scene.sys.game.device.input.touch;
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(10).setVisible(this.enabled);
    this.highlightGfx = scene.add.graphics().setScrollFactor(0).setDepth(10.5).setVisible(this.enabled);
    if (!this.enabled) return;
    this.relayout();
    // Buttons keep their size on the player's screen, so lay them out again when the canvas is resized.
    const onResize = () => this.relayout();
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    // GDD-CTL-03 "Touch zones": every finger on the game's page counts, on the picture and on the bars beside it, so the fingers are read
    // from the browser's own pointer events on the window (Phaser starts a pointer only on the canvas, and stops following it off it).
    // A place is in game px from the picture's top-left corner.
    const canvas = scene.game.canvas;
    const at = (e: PointerEvent) => pagePoint(canvas.getBoundingClientRect(), e.clientX, e.clientY);
    const onDown = (e: PointerEvent) => {
      // The browser's first finger goes down only with no other finger on the screen, wherever on the page. One still held here lost
      // its lift (the browser reported neither an up nor a cancel), and would press for ever: touches get a new pointer id each, so no
      // later down replaces it. A mouse or a pen is always its kind's first pointer, and says nothing about the fingers.
      if (e.isPrimary && e.pointerType === 'touch') this.fingers.clear();
      // A finger on a window laid over the page (the wallet's own windows, GDD-UI-06) is not on the game.
      const t = e.target;
      if (t !== canvas && t !== canvas.parentElement && t !== document.body && t !== document.documentElement) return;
      const p = at(e);
      // No guard while the buttons are hidden (L-025): `read()` returns nothing then, and the title's close holds back every finger down
      // and drops its latched taps and a tap on the mode switch (`holdBack`), so a finger that went down on the title presses nothing.
      const claim = claimFinger(this.buttons, p);
      this.fingers.down(e.pointerId, claim, p.x, p.y);
      // L-006: a tap that is over before the next read still counts for one step, for the button its place gave it. Left and right
      // too: a tap of either ends the Siete vidas gastadas screen (GDD-LIFE-05).
      if (claim === 'jump') this.jumpLatch.press();
      if (claim === 'claw') this.clawLatch.press();
      if (claim === 'fuego') this.fuegoLatch.press();
      if (claim === 'move') {
        const side = touchState(this.buttons, [{ claim, ...p }]).pressed;
        if (side.has('left')) this.leftLatch.press();
        if (side.has('right')) this.rightLatch.press();
      }
      if (claim === 'mode') this.pendingFlip = true;
    };
    const onMove = (e: PointerEvent) => {
      const p = at(e);
      this.fingers.move(e.pointerId, p.x, p.y);
    };
    const onUp = (e: PointerEvent) => this.fingers.up(e.pointerId);
    const capture = { capture: true };
    window.addEventListener('pointerdown', onDown, capture);
    window.addEventListener('pointermove', onMove, capture);
    window.addEventListener('pointerup', onUp, capture);
    window.addEventListener('pointercancel', onUp, capture);
    const unhook = () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      window.removeEventListener('pointerdown', onDown, capture);
      window.removeEventListener('pointermove', onMove, capture);
      window.removeEventListener('pointerup', onUp, capture);
      window.removeEventListener('pointercancel', onUp, capture);
    };
    // A scene removed for the next level is destroyed without a shutdown (GDD-UI-02), so both events unhook it.
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, unhook);
    scene.events.once(Phaser.Scenes.Events.DESTROY, unhook);
  }

  /** What the fingers on the screen press now, as the same input the keyboard gives. Nothing while the buttons are hidden. */
  read(): PlayerInput {
    if (!this.enabled) return { move: 0, jumpHeld: false };
    const fingers = this.fingers.live;
    if (this.hidden) {
      // GDD-UI-02: hidden buttons press nothing, their zones included, and a tap on the hidden mode switch flips nothing: the flip waits
      // here, and the title's close drops it (`holdBack`, L-025).
      if (this.pressed.size > 0 || this.stick !== 0) {
        this.pressed = new Set();
        this.stick = 0;
        this.draw();
      }
      return { move: 0, jumpHeld: false };
    }
    // GDD-UI-02: a finger held back since a pause presses nothing until it lifts.
    const keys = new Set(fingers.map((f) => f.key));
    for (const k of this.heldBack) if (!keys.has(k)) this.heldBack.delete(k);
    const active = fingers.filter((f) => !this.heldBack.has(f.key));
    // A finger that went down on the mode switch flips the zone once. A finger that slid onto it from the stick, or that stays on it,
    // does not. While paused the flip waits, and the resume drops it (`holdBack`).
    if (this.pendingFlip && !this.paused) {
      this.pendingFlip = false;
      this.setMode(this.mode === 'stick' ? 'buttons' : 'stick');
    }
    const { pressed, stick } = touchState(this.buttons, active);
    if (pressed.size !== this.pressed.size || [...pressed].some((id) => !this.pressed.has(id)) || stick !== this.stick) {
      this.pressed = pressed;
      this.stick = stick;
      this.draw();
    }
    const effective = new Set(pressed);
    if (effectiveHeld(false, this.jumpLatch)) effective.add('jump');
    if (effectiveHeld(false, this.clawLatch)) effective.add('claw');
    if (effectiveHeld(false, this.fuegoLatch)) effective.add('fuego');
    if (effectiveHeld(false, this.leftLatch)) effective.add('left');
    if (effectiveHeld(false, this.rightLatch)) effective.add('right');
    return touchInput(effective, stick);
  }

  /** GDD-UI-02: the game pauses. A finger down now, pressing or steering before the pause, keeps doing so after it. */
  notePause(): void {
    this.paused = true;
    this.downAtPause = new Set(this.liveFingers().map((f) => f.key));
  }

  /**
   * GDD-UI-02: the level goes on after a pause, or starts from the title screen. A finger that went down meanwhile (the tap that
   * resumed, on a button, the Resume row or anywhere) is no game press: no button or stick reads it until it lifts, and the
   * taps latched meanwhile are spent, a tap on the mode switch too.
   */
  holdBack(): void {
    for (const f of this.liveFingers()) if (!this.downAtPause.has(f.key)) this.heldBack.add(f.key);
    this.downAtPause = new Set();
    this.paused = false;
    this.pendingFlip = false;
    this.consume();
  }

  /** The fingers down now, oldest first; none without touch, where no pointer event is listened to. */
  private liveFingers(): readonly { key: string }[] {
    return this.fingers.live;
  }

  /** A simulation step has used what was read: the taps latched since the last step are spent. */
  consume(): void {
    this.jumpLatch.consume();
    this.clawLatch.consume();
    this.fuegoLatch.consume();
    this.leftLatch.consume();
    this.rightLatch.consume();
  }

  /** Shows or hides the Fuego button (GDD-PWR-03, GDD-CTL-03). */
  setFuego(on: boolean): void {
    if (on === this.fuego || !this.enabled) return;
    this.fuego = on;
    this.relayout();
  }

  /** Hides the buttons on the title screen (GDD-UI-02). */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.gfx.setVisible(this.enabled && !hidden);
    this.highlightGfx.setVisible(this.enabled && !hidden);
  }

  /**
   * GDD-UI-05: outlines `button` with the tip's dashed line, `grow` (0 to 1) of the way to its widest, at `alpha`. 'move' is the left
   * and right buttons together, or the slide stick's track. Nothing without touch, for null or while the tip is faded out.
   */
  highlight(button: TouchButtonId | 'move' | null, grow: number, alpha: number): void {
    this.highlightGfx.clear();
    this.highlighted = null;
    if (!this.enabled || button === null || alpha <= 0) return;
    const boxes = this.buttons.filter((b) => (button === 'move' ? b.id === 'left' || b.id === 'right' || b.id === 'stick' : b.id === button));
    if (boxes.length === 0) return;
    const grown = TIPS.marginPx + grow * TIPS.growPx;
    const x0 = Math.min(...boxes.map((b) => b.x)) - grown;
    const y0 = Math.min(...boxes.map((b) => b.y)) - grown;
    const x1 = Math.max(...boxes.map((b) => b.x + b.w)) + grown;
    const y1 = Math.max(...boxes.map((b) => b.y + b.h)) + grown;
    // GDD-CTL-03: the tip's outline keeps the tip's own alpha, whatever the Button opacity.
    this.highlightGfx.lineStyle(1, 0xfff3dc, alpha);
    dashedRect(this.highlightGfx, x0, y0, x1 - x0, y1 - y0);
    this.highlighted = button;
  }

  /**
   * The alpha of the tip outline's line style as Phaser holds it, 0 with no outline: after `clear()` the first command in the
   * Graphics buffer is that `lineStyle` (LINE_STYLE, width, colour, alpha), so this reads what was drawn, not what was meant.
   */
  private drawnHighlightAlpha(): number {
    const buffer: unknown = Reflect.get(this.highlightGfx, 'commandBuffer');
    if (this.highlighted === null || !Array.isArray(buffer) || buffer[0] !== LINE_STYLE) return 0;
    const alpha: unknown = buffer[3];
    return typeof alpha === 'number' ? alpha : 0;
  }

  /** Whether a point (in game px) is on the pause button (GDD-UI-02). Always false without touch. */
  isPauseButton(x: number, y: number): boolean {
    return pressedButtons(this.buttons.filter((b) => b.id === 'pause'), [{ x, y }]).size > 0;
  }

  debug(): TouchDebug {
    return { visible: this.enabled && this.gfx.visible, buttons: this.buttons, pressed: this.drawnPressed, mode: this.mode, stick: this.stick, claims: this.fingers.live.map((f) => f.claim), highlighted: this.highlighted, opacity: this.opacity, layout: this.layout, alphas: this.drawnAlphas, styleAlphas: this.styleAlphas, highlightAlpha: this.drawnHighlightAlpha(), insets: this.insets, layouts: this.layouts, shiftY: this.shiftY() };
  }

  /** The camera's y scroll moves a drawing by minus the scroll times its scroll factor. */
  private shiftY(): number {
    const scrollY = this.scene.cameras.main.scrollY;
    return Math.max(...[this.gfx, this.highlightGfx].map((g) => Math.abs(-scrollY * g.scrollFactorY)));
  }

  /** GDD-CTL-03: the Button opacity step; the buttons are drawn again when it changes. */
  setOpacity(opacity: ButtonOpacity): void {
    if (opacity === this.opacity) return;
    this.opacity = opacity;
    this.draw();
  }

  /** GDD-CTL-03: the Layout; the buttons are laid out again when it changes. */
  setLayout(layout: TouchLayout): void {
    if (layout === this.layout) return;
    this.layout = layout;
    if (this.enabled) this.relayout(); // without touch there are no buttons to lay out
  }

  /** GDD-CTL-03: the safe-area insets the buttons were last laid out with (none without touch), for what else keeps clear of a notch (the player chip, GDD-UI-06). */
  safeInsets(): Insets {
    return this.insets;
  }

  /**
   * GDD-CTL-03: reads the safe-area insets and lays the buttons out again when they changed. Called every frame. Nothing without touch.
   */
  updateSafeArea(): void {
    if (!this.enabled) return;
    const insets = canvasInsets(readSafeRect(), this.scene.game.canvas.getBoundingClientRect());
    if (sameInsets(insets, this.insets)) return;
    this.insets = insets;
    this.relayout();
  }

  private setMode(mode: TouchMode): void {
    this.mode = mode;
    saveMode(mode);
    this.relayout();
  }

  private relayout(): void {
    this.buttons = layoutTouchButtons(this.scene.scale.displaySize.width / BASE_WIDTH, this.mode, this.fuego, this.layout, this.insets);
    this.layouts++;
    this.draw();
  }

  /** The buttons' fill and line styles, each alpha logged for `debug().styleAlphas`. */
  private fill(color: number, alpha: number): Phaser.GameObjects.Graphics {
    this.styleAlphas.push(alpha);
    return this.gfx.fillStyle(color, alpha);
  }

  private line(width: number, color: number, alpha: number): Phaser.GameObjects.Graphics {
    this.styleAlphas.push(alpha);
    return this.gfx.lineStyle(width, color, alpha);
  }

  /** GDD-CTL-03: an alpha of the look as it was, scaled by the Button opacity step. */
  private a(base: number): number {
    return touchAlpha(base, this.opacity);
  }

  /** Placeholder look: a triangle in a frame, pointing the way the button moves (the poncho motif, GDD-ART-02). */
  private draw(): void {
    this.gfx.clear();
    this.drawnPressed = [];
    this.drawnAlphas = { idleOutline: 0, pressedOutline: 0 };
    this.styleAlphas = [];
    for (const b of this.buttons) {
      const down = this.pressed.has(b.id);
      if (down) this.drawnPressed.push(b.id);
      this.fill(0x1b2036, this.a(down ? 0.7 : 0.45)).fillRect(b.x, b.y, b.w, b.h);
      const outline = this.a(down ? PRESSED_ALPHA : IDLE_ALPHA);
      if (down) this.drawnAlphas.pressedOutline = outline;
      else this.drawnAlphas.idleOutline = outline;
      this.line(1, 0xfff3dc, outline).strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const r = b.w * 0.25;
      this.fill(down ? 0xe8a33d : 0xfff3dc, this.a(down ? PRESSED_ALPHA : IDLE_ALPHA + 0.25));
      if (b.id === 'left') this.gfx.fillTriangle(cx - r, cy, cx + r, cy - r, cx + r, cy + r);
      else if (b.id === 'right') this.gfx.fillTriangle(cx + r, cy, cx - r, cy - r, cx - r, cy + r);
      else if (b.id === 'stick') this.drawStick(b);
      else if (b.id === 'mode') this.drawModeIcon(b);
      else if (b.id === 'claw') this.drawClawIcon(b, down);
      else if (b.id === 'fuego') this.drawFuegoIcon(b, down);
      else if (b.id === 'pause') this.drawPauseIcon(b, down);
      else this.gfx.fillTriangle(cx, cy - r, cx - r, cy + r, cx + r, cy + r);
    }
  }

  /** Placeholder: a groove with the two directions as small triangles and a thumb where the finger steers. */
  private drawStick(b: TouchButton): void {
    const cy = b.y + b.h / 2;
    const r = b.h * 0.18;
    const live = this.stick !== 0;
    this.fill(0xfff3dc, this.a(IDLE_ALPHA + 0.1));
    this.gfx.fillTriangle(b.x + 6, cy, b.x + 6 + r, cy - r, b.x + 6 + r, cy + r);
    this.gfx.fillTriangle(b.x + b.w - 6, cy, b.x + b.w - 6 - r, cy - r, b.x + b.w - 6 - r, cy + r);
    const travel = b.w / 2 - b.h * 0.3;
    const thumbX = b.x + b.w / 2 + this.stick * travel;
    this.fill(live ? 0xe8a33d : 0xfff3dc, this.a(live ? PRESSED_ALPHA : IDLE_ALPHA + 0.25));
    this.gfx.fillCircle(thumbX, cy, b.h * 0.3);
  }

  /** Placeholder: a flame, a drop with a point, in orange. */
  private drawFuegoIcon(b: TouchButton, down: boolean): void {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const r = b.w * 0.26;
    this.fill(down ? 0xfff3dc : 0xe8602d, this.a(down ? PRESSED_ALPHA : IDLE_ALPHA + 0.35));
    this.gfx.fillCircle(cx, cy + r * 0.3, r * 0.8).fillTriangle(cx - r * 0.7, cy, cx + r * 0.7, cy, cx + r * 0.1, cy - r * 1.4);
  }

  /** Placeholder: two upright bars, the usual pause sign. */
  private drawPauseIcon(b: TouchButton, down: boolean): void {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const h = b.h * 0.44;
    const w = Math.max(2, Math.round(b.w * 0.12));
    this.fill(down ? 0xe8a33d : 0xfff3dc, this.a(down ? PRESSED_ALPHA : IDLE_ALPHA + 0.25));
    this.gfx.fillRect(cx - w * 1.5, cy - h / 2, w, h).fillRect(cx + w * 0.5, cy - h / 2, w, h);
  }

  /** Placeholder: three slanted claw marks, the same as the swipe. */
  private drawClawIcon(b: TouchButton, down: boolean): void {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const r = b.w * 0.28;
    this.line(2, down ? 0xe8a33d : 0xfff3dc, this.a(down ? PRESSED_ALPHA : IDLE_ALPHA + 0.25));
    for (const dx of [-r * 0.7, 0, r * 0.7]) this.gfx.lineBetween(cx + dx - r * 0.4, cy - r, cx + dx + r * 0.4, cy + r);
  }

  /** The switch shows what a tap changes to: the stick's groove while on buttons, a pair of triangles while on the stick. */
  private drawModeIcon(b: TouchButton): void {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const r = b.w * 0.14;
    this.fill(0xfff3dc, this.a(IDLE_ALPHA + 0.25));
    if (this.mode === 'buttons') {
      this.gfx.fillRect(cx - b.w * 0.3, cy - 1, b.w * 0.6, 2);
      this.gfx.fillCircle(cx, cy, r);
    } else {
      this.gfx.fillTriangle(cx - 2, cy, cx - 2 - r * 2, cy - r, cx - 2 - r * 2, cy + r);
      this.gfx.fillTriangle(cx + 2, cy, cx + 2 + r * 2, cy - r, cx + 2 + r * 2, cy + r);
    }
  }
}
