// GDD-CTL-03: the on-screen buttons, drawn and read each frame. Layout and hit testing are pure and live in
// touchLayout.ts, the drawing's markup in touchSvg.ts; this file only talks to Phaser and the page. The buttons are drawn on an SVG layer
// laid over the whole page, so one can sit on a bar beside the picture. Shown only on devices that report touch.
import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH } from '../config/tuning';
import type { PlayerInput } from '../sim/movement';
import type { ButtonOpacity, TouchLayout, TouchMovement } from '../sim/settings';
import { Fingers } from './fingers';
import { effectiveHeld, InputLatch } from './inputLatch';
import { canvasInsets, NO_INSETS, readSafeRect, readViewportBottom, readViewportRight, type Insets } from './safeArea';
import { DEMO_STEPS, stickFinger, stickLeash, stickPush, stickShown } from './slideStick';
import type { TouchDrawn } from './touchDrawn';
import { claimFinger, layoutTouchButtons, pagePoint, pressedButtons, sameScreen, touchInput, touchScreen, touchState, type FingerClaim, type TouchButton, type TouchButtonId, type TouchMode, type TouchScreen } from './touchLayout';
import { buttonsSvg, tipSvg } from './touchSvg';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface TouchDebug {
  visible: boolean;
  buttons: readonly TouchButton[];
  /** Buttons drawn as pressed, read from what was drawn. */
  pressed: readonly TouchButtonId[];
  /** GDD-CTL-03 "In the menus": the buttons the last `draw()` drew, in layout order; a menu leaves some out, so it can be shorter than `buttons`. */
  drawn: readonly TouchButtonId[];
  /** Whether the left thumb zone holds buttons or the slide stick, and the stick's last analog move (-1 to 1). */
  mode: TouchMode;
  stick: number;
  /** GDD-CTL-03 "Slide stick": where the stick's ring is on the page, its centre in game px from the canvas's top-left corner, null with no stick drawn; the step of the demonstration's cycle, null while it does not play; and whether the idle stick is drawn faded. */
  ring: { x: number; y: number } | null;
  demo: number | null;
  faded: boolean;
  /** GDD-CTL-03 "Touch zones": what each finger down now claimed where it went down, oldest first, held-back fingers included. */
  claims: readonly FingerClaim[];
  /** GDD-UI-05: the button outlined by a tutorial tip, as drawn: 'move' for the left and right buttons or the stick, or null. */
  highlighted: TouchButtonId | 'move' | null;
  /** GDD-CTL-03: the Button opacity step in use, and the alphas of the idle and the pressed buttons' outline in the last `draw()`, as drawn. */
  opacity: ButtonOpacity;
  alphas: { idleOutline: number; pressedOutline: number };
  /** GDD-CTL-03: the Layout in use: 'mirrored' puts every button but pause at its mirror image. */
  layout: TouchLayout;
  /** Every `opacity`, `fill-opacity` and then `stroke-opacity` of every element in the buttons' layer, in document order, as drawn, so a playtest can compare them across the steps. */
  styleAlphas: readonly number[];
  /** GDD-UI-05: the `stroke-opacity` of a tutorial tip's dashed outline in the layer, 0 while there is none; the Button opacity does not change it. */
  highlightAlpha: number;
  /** GDD-CTL-03: how far the safe area reaches into the canvas on each side, in game px, as the buttons were last laid out. */
  insets: Insets;
  /** How many times the buttons have been laid out since the controls were made; it stays the same on frames where nothing that places them changed. */
  layouts: number;
  /** GDD-CTL-03: each drawn button's body as the page shows it (its bounding rectangle), turned back into game px from the canvas's top-left corner, in drawing order; none while the layer is hidden or without touch. */
  drawnBoxes: readonly { id: TouchButtonId; x: number; y: number; w: number; h: number }[];
}

/** The layer the buttons are drawn on, laid over the whole page (nothing else on the page is positioned, so it sits above the canvas). */
interface Layer {
  readonly svg: SVGSVGElement;
  readonly buttons: SVGGElement;
  readonly tip: SVGGElement;
}

/**
 * GDD-CTL-03 "In the menus": a layer over the whole page, above the canvas and so above every screen the game draws, the settings screen
 * opened from the title included, where the preview is drawn; the tip's outline in its own group above the buttons. It takes no pointer
 * events, so a finger on it reaches the canvas or the page below. Hidden until the scene first says what is drawn (`setDrawn`).
 */
function makeLayer(): Layer {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'touch-buttons');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('style', 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;display:none');
  const group = (name: string) => {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('data-layer', name);
    svg.appendChild(g);
    return g;
  };
  return { svg, buttons: group('buttons'), tip: group('tip') };
}

export class TouchControls {
  private readonly enabled: boolean;
  /** The SVG layer over the page: on the page from the controls' making to the scene's end with touch, never put on it without. */
  private readonly layer = makeLayer();
  /** GDD-UI-05: what a tutorial tip's dashed outline is round, and the markup in the layer's tip group. */
  private tipMarkup = '';
  private highlighted: TouchButtonId | 'move' | null = null;
  private buttons: TouchButton[] = [];
  private pressed = new Set<TouchButtonId>();
  private drawnPressed: TouchButtonId[] = [];
  /** GDD-CTL-03 "In the menus": what the scene says is drawn this frame (none until it first says), and the ids the last `draw()` drew. */
  private drawn: TouchDrawn = { pause: false, controls: 'none' };
  private drawnIds: TouchButtonId[] = [];
  /** GDD-CTL-03: the Movement row's step, buttons or the slide stick; the scene sets it from the settings every frame. */
  private mode: TouchMode = 'buttons';
  private stick = 0;
  /** GDD-CTL-03: where the slide stick is held (its centre and the drawing's height, game px) while a finger is on it; null otherwise. */
  private held: { x: number; y: number } | null = null;
  /** GDD-CTL-03: the key of the finger that has pushed the slide stick, which keeps it until it lifts, and the keys of every finger down at the last read. */
  private steerKey: string | null = null;
  private readKeys = new Set<string>();
  /** GDD-CTL-03: the clock's step the demonstration's cycle started at, and the step of the cycle drawn; null while it does not play. */
  private demoFrom: number | null = null;
  private demoStep: number | null = null;
  /** GDD-CTL-03: whether the idle slide stick is faded (`TOUCH_STICK.rest`). */
  private resting = false;
  /** GDD-CTL-03: the Button opacity step, which scales every alpha `draw()` uses, and the outline alphas the last `draw()` used. */
  private opacity: ButtonOpacity = 'medium';
  private drawnAlphas = { idleOutline: 0, pressedOutline: 0 };
  /** GDD-CTL-03: the Layout, standard or mirrored. */
  private layout: TouchLayout = 'standard';
  /** GDD-CTL-03: the canvas's top-left corner on the page (viewport CSS px), where the layer's drawing starts from. */
  private origin = { left: 0, top: 0 };
  /** GDD-CTL-03: the safe-area insets the buttons were last laid out with, and how many layouts there have been. */
  private insets: Insets = NO_INSETS;
  /** GDD-CTL-03: the screen (scale and safe-area edges in game px) the buttons were last laid out on. */
  private screen: TouchScreen = { k: 1, left: 0, right: BASE_WIDTH, top: 0, bottom: BASE_HEIGHT, screenBottom: BASE_HEIGHT, screenLeft: 0, screenRight: BASE_WIDTH };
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
  /** On the title screen the buttons press nothing (GDD-UI-02). */
  private hidden = false;
  /** GDD-CTL-03 "Touch zones": the fingers on the game's page, from the browser's pointer events, each with what it claimed where it went down. */
  private readonly fingers = new Fingers<FingerClaim>();
  /** GDD-UI-02: the fingers down when the pause began, which keep pressing after it, and the fingers that press nothing until they lift. */
  private downAtPause = new Set<string>();
  private readonly heldBack = new Set<string>();
  /** GDD-UI-02: what the scene does when a finger goes down on the pause button, wherever on the page (the canvas or a bar beside it). */
  private pauseTap: () => void = () => {};

  constructor(private readonly scene: Phaser.Scene) {
    this.enabled = scene.sys.game.device.input.touch;
    if (!this.enabled) return;
    document.body.appendChild(this.layer.svg);
    this.relayout();
    // Buttons keep their size on the player's screen, so lay them out again when the canvas is resized.
    const onResize = () => this.relayout();
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    // GDD-CTL-03 "Touch zones": every finger on the game's page counts, on the picture and on the bars beside it, so the fingers are read
    // from the browser's own pointer events on the window (Phaser starts a pointer only on the canvas, and stops following it off it).
    // A place is in game px from the picture's top-left corner as the buttons were last laid out, the frame the fingers are kept in and
    // `relayout` moves them from: where the page moves the picture between two frames, a finger read before the next layout moves with the rest (L-133).
    const canvas = scene.game.canvas;
    const at = (e: PointerEvent) => pagePoint({ ...this.origin, width: BASE_WIDTH * this.screen.k, height: BASE_HEIGHT * this.screen.k }, e.clientX, e.clientY);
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
      // and drops its latched taps (`holdBack`), so a finger that went down on the title presses nothing.
      const claim = claimFinger(this.buttons, p);
      // GDD-UI-02: the pause button may lie on a bar, where Phaser sees no pointer, so the scene is told here, first, for any pointer.
      if (claim === 'pause') this.pauseTap();
      this.fingers.down(e.pointerId, claim, p.x, p.y);
      // L-006: a tap that is over before the next read still counts for one step, for the button its place gave it. Left and right
      // too: a tap of either ends the Siete vidas gastadas screen (GDD-LIFE-05).
      if (claim === 'jump') this.jumpLatch.press();
      if (claim === 'claw') this.clawLatch.press();
      if (claim === 'fuego') this.fuegoLatch.press();
      if (claim === 'move') {
        const side = touchState(this.buttons, [{ claim, ...p, anchorX: p.x, downY: p.y, push: 0 }], this.screen).pressed;
        if (side.has('left')) this.leftLatch.press();
        if (side.has('right')) this.rightLatch.press();
      }
    };
    const onMove = (e: PointerEvent) => {
      // GDD-CTL-03: the slide stick's centre follows a finger pushed past `TOUCH_STICK.leashCss` on every sample of it, not once a move event
      // or once a frame: a browser aligns a touch move to the frame and coalesces the samples between, so after a hitch one event stands for a
      // whole stroke, and `getCoalescedEvents` lists them in order (none for a move with no others: the event alone). Every finger keeps its
      // own centre and push, with no clause for the claim or the mode (L-025): only a move finger's are read, and only with the stick.
      // A page that is not a secure context (the dev server opened on a phone over the network, plain http) has no `getCoalescedEvents`:
      // there the event alone is read.
      const coalesced = e.getCoalescedEvents?.() ?? [];
      for (const sample of coalesced.length > 0 ? coalesced : [e]) {
        const p = at(sample);
        this.fingers.move(e.pointerId, p.x, p.y, (f) => {
          const anchorX = stickLeash(f.anchorX, f.x, this.screen);
          return { anchorX, push: stickPush(anchorX, f.x, this.screen, this.layout === 'mirrored', f.push) };
        });
      }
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
      this.layer.svg.remove();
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
      // GDD-UI-02: hidden buttons press nothing, their zones included.
      if (this.pressed.size > 0 || this.stick !== 0) {
        this.pressed = new Set();
        this.stick = 0;
        // `held` is left as it is (L-025): nothing hidden is drawn live, and the first read once shown sets it again and draws when it changed.
        this.draw();
      }
      return { move: 0, jumpHeld: false };
    }
    // GDD-UI-02: a finger held back since a pause presses nothing until it lifts.
    const keys = new Set(fingers.map((f) => f.key));
    for (const k of this.heldBack) if (!keys.has(k)) this.heldBack.delete(k);
    const active = fingers.filter((f) => !this.heldBack.has(f.key));
    // GDD-CTL-03: the first move finger to push the slide stick steers until it lifts (`stickFinger`). When it lifts, the others start again from
    // where they are now (no push), if they were down at the last read; a finger that landed since steers from its landing (a slide inside its
    // first frame counts).
    const moves = active.filter((f) => f.claim === 'move');
    if (this.steerKey !== null && !moves.some((f) => f.key === this.steerKey)) {
      for (const f of moves) if (this.readKeys.has(f.key)) this.fingers.reanchor(f.key);
      this.steerKey = null;
    }
    this.readKeys = keys;
    const steer = stickFinger(moves, this.steerKey);
    if (steer && steer.push !== 0) this.steerKey = steer.key;
    const { pressed, stick, held } = touchState(this.buttons, this.mode === 'stick' ? active.filter((f) => f.claim !== 'move' || f === steer) : active, this.screen);
    if (pressed.size !== this.pressed.size || [...pressed].some((id) => !this.pressed.has(id)) || stick !== this.stick || held?.x !== this.held?.x || held?.y !== this.held?.y) {
      this.pressed = pressed;
      this.stick = stick;
      this.held = held;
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
    this.downAtPause = new Set(this.liveFingers().map((f) => f.key));
  }

  /**
   * GDD-UI-02: the level goes on after a pause, or starts from the title screen. A finger that went down meanwhile (the tap that
   * resumed, on a button, the Resume row or anywhere) is no game press: no button or stick reads it until it lifts, and the
   * taps latched meanwhile are spent.
   */
  holdBack(): void {
    for (const f of this.liveFingers()) if (!this.downAtPause.has(f.key)) this.heldBack.add(f.key);
    this.downAtPause = new Set();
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

  /**
   * On the title screen the buttons press nothing, their zones included (GDD-UI-02). What is drawn there comes from `setDrawn`: nothing,
   * or the preview on the title's settings screen (GDD-CTL-03 "In the menus").
   */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
  }

  /**
   * GDD-CTL-03 "In the menus": what is drawn this frame, the pause button and the move and action buttons (live, an idle preview or
   * not at all); the buttons are drawn again when it changes. Shown while anything is drawn. Nothing changes when it is the same.
   */
  setDrawn(drawn: TouchDrawn): void {
    if (drawn.pause === this.drawn.pause && drawn.controls === this.drawn.controls) return;
    this.drawn = drawn;
    this.layer.svg.style.display = this.shown() ? '' : 'none';
    this.draw();
  }

  /** Whether the buttons' drawings are shown: while the pause button or the move and action buttons are drawn. */
  private shown(): boolean {
    return this.drawn.pause || this.drawn.controls !== 'none';
  }

  /**
   * GDD-UI-05: outlines `button` with the tip's dashed line, `grow` (0 to 1) of the way to its widest, at `alpha`. 'move' is the left
   * and right buttons together, or the slide stick, while no finger holds it and its demonstration does not play. Nothing without touch,
   * for null, while the tip is faded out or while the buttons are not live (GDD-CTL-03 "In the menus": not drawn, or drawn as the settings
   * screen's preview).
   */
  highlight(button: TouchButtonId | 'move' | null, grow: number, alpha: number): void {
    // No clause for null or a faded-out tip (L-025): `tipSvg` draws nothing for null, and the scene asks for an outline only while the tip is
    // shown, at an alpha above 0 (`drawTip`).
    const markup = tipSvg({ buttons: this.buttons, origin: this.origin, k: this.screen.k, drawn: this.drawn, button, grow, alpha, held: this.demoStep !== null || this.liveHeld() !== null });
    this.highlighted = markup === '' ? null : button;
    // Called every frame: the layer is written only when the outline changed.
    if (markup !== this.tipMarkup) {
      this.tipMarkup = markup;
      this.layer.tip.innerHTML = markup;
    }
  }

  /** Whether a point (in game px) is on the pause button (GDD-UI-02). Always false without touch. */
  isPauseButton(x: number, y: number): boolean {
    return pressedButtons(this.buttons.filter((b) => b.id === 'pause'), [{ x, y }]).size > 0;
  }

  debug(): TouchDebug {
    return { visible: this.enabled && this.layer.svg.style.display !== 'none', buttons: this.buttons, pressed: this.drawnPressed, drawn: this.drawnIds, mode: this.mode, stick: this.stick, ring: this.drawnRing(), demo: this.demoStep, faded: this.resting, claims: this.fingers.live.map((f) => f.claim), highlighted: this.highlighted, opacity: this.opacity, layout: this.layout, alphas: this.drawnAlphas, styleAlphas: this.drawnStyleAlphas(), highlightAlpha: this.drawnHighlightAlpha(), insets: this.insets, layouts: this.layouts, drawnBoxes: this.drawnBoxes() };
  }

  /** Every `opacity`, `fill-opacity`, then `stroke-opacity`, of each element in the buttons' group, in document order, as the layer holds them. */
  private drawnStyleAlphas(): number[] {
    const out: number[] = [];
    for (const el of this.layer.buttons.querySelectorAll('*')) {
      for (const name of ['opacity', 'fill-opacity', 'stroke-opacity']) if (el.hasAttribute(name)) out.push(Number(el.getAttribute(name)));
    }
    return out;
  }

  /** The `stroke-opacity` of the tip's outline as the layer holds it, 0 with no outline. */
  private drawnHighlightAlpha(): number {
    return Number(this.layer.tip.querySelector('[data-tip]')?.getAttribute('stroke-opacity') ?? 0);
  }

  /** Where each drawn button is drawn on the page, in game px from the canvas's top-left corner: its whole drawing, the slide stick's rail, ring and chevrons included. */
  private drawnBoxes(): { id: TouchButtonId; x: number; y: number; w: number; h: number }[] {
    // No clause for a hidden layer or for no touch (L-025): nothing is drawn then, so there is no id to read.
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / BASE_WIDTH;
    return this.drawnIds.map((id) => {
      const rect = this.layer.buttons.querySelector(`g[data-id="${id}"]`)!.getBoundingClientRect();
      return { id, x: (rect.left - canvas.left) / k, y: (rect.top - canvas.top) / k, w: rect.width / k, h: rect.height / k };
    });
  }

  /** Where the slide stick's ring is drawn on the page, its centre in game px from the canvas's top-left corner; null with no stick drawn. */
  private drawnRing(): { x: number; y: number } | null {
    const ring = this.layer.buttons.querySelector('g[data-id="stick"] [data-body]')?.getBoundingClientRect();
    if (!ring) return null;
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / BASE_WIDTH;
    return { x: (ring.left + ring.width / 2 - canvas.left) / k, y: (ring.top + ring.height / 2 - canvas.top) / k };
  }

  /** Where a finger holds the slide stick while the controls are live; `held` itself keeps its last value while they are hidden. */
  private liveHeld(): { x: number; y: number } | null {
    return this.drawn.controls === 'live' ? this.held : null;
  }

  /** GDD-CTL-03: the slide stick's push now, -1 to 1, and whether a finger holds it in play, for the lesson (`stickLesson`). */
  get stickPushed(): number {
    return this.stick;
  }
  get stickHeld(): boolean {
    return this.liveHeld() !== null;
  }

  /**
   * GDD-CTL-03: plays the slide stick's demonstration, at the clock's `step`, its cycle starting on the first call, or stops it (null). There is
   * none with the left and right buttons, nor from a finger's first push in play until it lifts: a finger that only rests on the stick has the shown thumb slide out from under it.
   */
  demo(step: number | null): void {
    if (step === null || this.mode !== 'stick' || (this.stickHeld && this.steerKey !== null)) {
      this.demoFrom = null;
      this.showDemo(null);
      return;
    }
    this.demoFrom ??= step;
    this.showDemo((step - this.demoFrom) % DEMO_STEPS);
  }

  private showDemo(step: number | null): void {
    if (step === this.demoStep) return;
    this.demoStep = step;
    this.draw();
  }

  /** GDD-CTL-03: whether the idle slide stick is faded; drawn again when it changes. */
  rest(on: boolean): void {
    if (on === this.resting) return;
    this.resting = on;
    this.draw();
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

  /** GDD-CTL-03, GDD-UI-02: the Movement, the left and right buttons or the slide stick; the buttons are laid out again when it changes. */
  setMovement(mode: TouchMovement): void {
    if (mode === this.mode) return;
    this.mode = mode;
    if (this.enabled) this.relayout(); // without touch there are no buttons to lay out
  }

  /** GDD-CTL-03: the safe-area insets the buttons were last laid out with (none without touch), for what else keeps clear of a notch (the HUD, GDD-UI-01, and the player chip, GDD-UI-06). */
  safeInsets(): Insets {
    return this.insets;
  }

  /** GDD-UI-02: what the scene does when a finger goes down on the pause button, on the picture or on a bar beside it. */
  setPauseTap(tap: () => void): void {
    this.pauseTap = tap;
  }

  /**
   * GDD-CTL-03: reads the safe area and the canvas and lays the buttons out again when the screen they are laid out on changed. Called every
   * frame, so it reads the page's probe (its rectangle and its bottom inset). Nothing without touch. The insets change only with the screen:
   * both are worked out from the same safe rectangle and canvas.
   */
  updateSafeArea(): void {
    if (!this.enabled) return;
    if (sameScreen(touchScreen(readSafeRect(), this.scene.game.canvas.getBoundingClientRect(), { right: readViewportRight(), bottom: readViewportBottom() }), this.screen)) return;
    this.relayout();
  }

  private relayout(): void {
    const safe = readSafeRect();
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const old = { left: this.origin.left, top: this.origin.top, k: this.screen.k };
    this.screen = touchScreen(safe, canvas, { right: readViewportRight(), bottom: readViewportBottom() });
    this.origin = { left: canvas.left, top: canvas.top };
    // The fingers are kept in game px of the layout's frame (the canvas's corner and scale at the last layout): a new frame puts each where it
    // is on the glass, so a still thumb stays still, and its centre stays under it, when the picture is resized or moved under a held finger.
    this.fingers.remap(
      (x) => (old.left + x * old.k - this.origin.left) / this.screen.k,
      (y) => (old.top + y * old.k - this.origin.top) / this.screen.k,
    );
    this.insets = canvasInsets(safe, canvas);
    this.buttons = layoutTouchButtons(this.screen, this.mode, this.fuego, this.layout);
    // No reset of `held` (L-025): the next read draws again whenever the held place changed, and `updateSafeArea` runs before `read` in the frame.
    this.layouts++;
    this.draw();
  }

  /** The buttons' markup written into the layer, as `buttonsSvg` draws them, and what it says it drew. */
  private draw(): void {
    const track = this.buttons.find((b) => b.id === 'stick');
    const stick = track ? stickShown(track, this.screen, this.layout === 'mirrored', { live: this.drawn.controls === 'live', held: this.liveHeld(), stick: this.stick, demo: this.demoStep }) : null;
    const out = buttonsSvg({ buttons: this.buttons, origin: this.origin, k: this.screen.k, drawn: this.drawn, pressed: this.pressed, stick, rest: this.resting, opacity: this.opacity });
    this.layer.buttons.innerHTML = out.markup;
    this.drawnIds = out.drawnIds;
    this.drawnPressed = out.drawnPressed;
    this.drawnAlphas = out.alphas;
  }
}
