// GDD-UI-07: the world map: one screen for each world, its levels on a hilo, and Poncho walking from one to the next. Wiring only: what is open
// and what a press does is `src/levels/worldMap.ts`'s, the places `src/ui/mapLayout.ts`'s, the walk `src/ui/mapWalk.ts`'s and the pictures
// `src/ui/mapArt.ts`'s. `PlayScene.ts` makes it and is told what was picked.
import Phaser from 'phaser';
import mapBoss1Png from '../../assets/sprites/boss/map-0.png';
import mapBoss2Png from '../../assets/sprites/boss/map-1.png';
import mapBoss3Png from '../../assets/sprites/boss/map-2.png';
import ponchoPng from '../../assets/sprites/poncho.png';
import exitPropPng from '../../assets/sprites/props/exit.png';
import hiloPropPng from '../../assets/sprites/props/hilo.png';
import edgePng from '../../assets/sprites/ui/edge.png';
import { ART_SCALE, BASE_HEIGHT, BASE_WIDTH, MEDAL_ART, PROPS_ART, SPRITE_FRAME, UI_ART, UI_LOOK, WORLD_MAP } from '../config/tuning';
import { levelById, TUTORIAL_ID } from '../levels';
import { gameStop, MAP_STOPS, mapFrame, mapStart, stopCard, stopOpen, worldHilos, worldOf, worldOpen, type MapEvent, type MapPick, type MapSave, type MapState, type StopCard } from '../levels/worldMap';
import { isPortrait, type PauseEvent } from '../sim/pause';
import { clearTime, type Medal } from '../sim/results';
import { buttonsDown } from '../sim/run';
import type { Language } from '../sim/settings';
import { GamepadReader, readGamepads } from '../ui/gamepad';
import { gamePoint } from '../ui/gamePoint';
import { watchLoading } from '../ui/loadingScreen';
import { MAP_PX, paintPennants, paintPlate, paintStage, type MapPieces, type Piece } from '../ui/mapArt';
import { layoutStops, mapTapAt } from '../ui/mapLayout';
import { stepWalk, walkPose, type Walk } from '../ui/mapWalk';
import { PixelText } from '../ui/PixelText';
import { ponchoFrame, ponchoLookAt, type PonchoLook } from '../ui/ponchoLooks';
import { exitFrame, hiloHudFrame } from '../ui/propPose';
import { sceneryFor, type ArtLoader } from '../ui/scenery/scenery';
import { textureKey } from '../ui/scenery/looks';
import { SideBars } from '../ui/sideBars';
import { TEXT } from '../ui/text';
import { preloadUi, uiBand, uiColour, uiImage, uiKey } from '../ui/UiPanel';

export interface MapOptions {
  /** The progress in use (GDD-PRG-02), read again when `stamp` changes: a wallet signed in or out has progress of its own. */
  readonly save: () => MapSave;
  readonly stamp: () => string;
  readonly language: Language;
  /** The level just left, where the map is to open on it (`leftOn`). */
  readonly on: string | null;
  /** Plays a pick in this scene's place. */
  readonly play: (from: Phaser.Scene, pick: MapPick) => void;
  /** Brings the title in this scene's place; `held` are the game buttons down on the gamepads (`buttonsDown`). */
  readonly back: (from: Phaser.Scene, held: number) => void;
}

/** What the playtests read of the map: every value from what is drawn, not from what was asked (L-010). */
export interface MapDebug {
  /** The stop he stands at or goes to, its world, and what is open. */
  state(): { at: string; world: number; open: string[]; worlds: number[]; game: string };
  /** The texts and pictures of the panel, null where one is hidden. */
  panel(): { name: string | null; hilos: string | null; time: string | null; medal: string | null; lives: number | null; play: string | null; back: string | null; prompt: string | null };
  header(): { world: string; hilos: string };
  poncho(): { x: number; y: number; left: boolean; look: PonchoLook; shown: boolean };
  /** Whether he walks, and how far the stage shown is from its place while worlds change (0 at rest), in game px. */
  moving(): { walking: boolean; stageX: number };
  /** The stage's texture as last painted: the world and each stop's look. */
  stage(): { world: number; stops: { id: string; open: boolean; medal: Medal | null }[]; flag: string | null };
  /** Holds the walk and the slide where they are, or lets them go on. */
  hold(on: boolean): void;
}

declare global {
  interface Window {
    __PONCHO_MAP__?: MapDebug;
  }
}

/** Scenes made so far: each has a key of its own, since a removed scene's key is free only after the frame. */
let made = 0;

/** The keys that press something on the map, by `keyCode` (the key's label, as the menus read them). */
const K = Phaser.Input.Keyboard.KeyCodes;
const KEY_EVENTS: Readonly<Record<number, MapEvent>> = {
  [K.LEFT]: 'left', [K.A]: 'left', [K.RIGHT]: 'right', [K.D]: 'right', [K.UP]: 'worldBefore', [K.W]: 'worldBefore', [K.DOWN]: 'worldAfter', [K.S]: 'worldAfter',
  [K.ENTER]: 'play', [K.SPACE]: 'play', [K.Z]: 'play', [K.ESC]: 'back', [K.P]: 'back',
};
/** The gamepad's menu presses (GDD-CTL-02), as the map reads them. */
const PAD_EVENTS: Partial<Record<PauseEvent & string, MapEvent>> = { menuLeft: 'left', menuRight: 'right', menuUp: 'worldBefore', menuDown: 'worldAfter', pick: 'play', start: 'back' };

/** The stage's height with the row of canvas px the band's fringe shows under it. */
const STAGE_H = WORLD_MAP.stageBottom + 10;
const PENNANTS_H = 60;

/** Each world's boss as the map shows them, cut out of their sheets by `scripts/art/make-map-bosses.mjs`. */
const MAP_BOSS_PNGS = [mapBoss1Png, mapBoss2Png, mapBoss3Png];

/** The map's art: the three worlds', each world's own backdrop (GDD-TEC-03), the bosses, Poncho and the parts of the screens. */
function preloadMap(load: ArtLoader): void {
  for (const w of [1, 2, 3]) sceneryFor(w, false).preload(load);
  preloadUi(load);
  const sheet = (key: string, png: string, w: number, h: number) => load.spritesheet(key, png, { frameWidth: w * ART_SCALE, frameHeight: h * ART_SCALE });
  sheet('poncho', ponchoPng, SPRITE_FRAME, SPRITE_FRAME);
  sheet('props-hilo', hiloPropPng, PROPS_ART.hilo.frame.w, PROPS_ART.hilo.frame.h);
  sheet('props-exit', exitPropPng, PROPS_ART.exit.frame.w, PROPS_ART.exit.frame.h);
  MAP_BOSS_PNGS.forEach((png, world) => load.image(`map-boss-${world}`, png));
  load.image('ui-edge', edgePng);
}

let fetchedAhead = false;

/**
 * GDD-TEC-03: once a visit, the map's files are fetched behind the game into the browser's own cache, so the first "Map" opens at once. Not
 * into the game's textures, which would cost a phone their memory, and frames in play, for a map it may never open.
 */
export function fetchMapAhead(): void {
  if (fetchedAhead) return;
  fetchedAhead = true;
  const files = new Set<string>();
  const note = (_key: string, file: string) => files.add(file);
  preloadMap({ image: note, spritesheet: note });
  // A build carries some inside its script. One that fails is asked for again when the map opens.
  for (const file of files) if (!file.startsWith('data:')) void fetch(file, { priority: 'low' }).then((r) => r.blob()).catch(() => undefined);
}

export class MapScene extends Phaser.Scene {
  private readonly options: MapOptions;
  private readonly pad = new GamepadReader();
  private told: MapEvent[] = [];
  private save!: MapSave;
  private stamp = '';
  private state!: MapState;
  /** Two stages: the shown world's, and while worlds change the one it takes the place of. */
  private stages!: [Stage, Stage];
  private walk: Walk = { here: 0, hop: null };
  /** A change of world: which way the new one comes in from (1 from the right) and the ms since. */
  private slide: { readonly from: 1 | -1; readonly ms: number } | null = null;
  private poncho!: Phaser.GameObjects.Image;
  private seam!: Phaser.GameObjects.Container;
  private pennants!: Canvas;
  private pennantsKey = '';
  private worldName!: PixelText;
  private total!: PixelText;
  private totalIcon!: Phaser.GameObjects.Image;
  private name!: PixelText;
  private hilos!: PixelText;
  private hiloIcon!: Phaser.GameObjects.Image;
  private best!: PixelText;
  private clock!: Phaser.GameObjects.Image;
  private medal!: PixelText;
  private lives: Phaser.GameObjects.Image[] = [];
  private play!: Plate;
  private back!: Plate;
  private prompt!: PixelText;
  private panel!: Phaser.GameObjects.Container;
  private sideBars!: SideBars;
  private held = false;

  constructor(options: MapOptions) {
    super(`map-${++made}`);
    this.options = options;
  }

  preload(): void {
    preloadMap(this.load);
    watchLoading(this, 0);
  }

  create(): void {
    this.stamp = this.options.stamp();
    this.save = this.options.save();
    this.state = { at: mapStart(this.save, this.options.on), portrait: false };
    this.cameras.main.setBackgroundColor(UI_LOOK.night).setOrigin(0, 0).setZoom(ART_SCALE);
    this.drawParts();
    this.showWorld();
    this.walk = this.standing();

    // Read from the browser's own key events, each press once, as the menus' (GDD-UI-02): a key held since before shows only as repeats.
    this.input.keyboard?.addCapture([K.LEFT, K.RIGHT, K.UP, K.DOWN, K.SPACE]);
    const onKey = (e: KeyboardEvent) => {
      const event = KEY_EVENTS[e.keyCode];
      if (!e.repeat && event !== undefined) this.told.push(event);
    };
    window.addEventListener('keydown', onKey);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const at = gamePoint(p);
      const event = mapTapAt(worldOf(this.state.at), at.x, at.y, this.scale.displaySize.width / BASE_WIDTH);
      if (event !== null) this.told.push(event);
    });
    const touch = this.sys.game.device.input.touch;
    const onResize = () => this.told.push(isPortrait(window.screen.orientation?.type, window.innerWidth, window.innerHeight, touch) ? 'portrait' : 'landscape');
    onResize();
    window.addEventListener('resize', onResize);
    // What the gamepads hold now was pressed before the map (GDD-CTL-02).
    this.pad.poll(readGamepads());
    this.sideBars = new SideBars();
    // A removed scene is destroyed without a shutdown, so both events clean up.
    const leave = () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      this.sideBars.destroy();
      delete window.__PONCHO_MAP__;
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, leave);
    this.events.once(Phaser.Scenes.Events.DESTROY, leave);
    this.draw();
    if (import.meta.env.DEV) {
      window.__PONCHO_MAP__ = this.debug();
      // The level's hook goes with its scene: read on the map it would tell of a level that is gone.
      delete window.__PONCHO__;
    }
  }

  override update(_time: number, deltaMs: number): void {
    for (const e of this.pad.poll(readGamepads())) {
      const event = typeof e === 'string' ? PAD_EVENTS[e] : undefined;
      if (event !== undefined) this.told.push(event);
    }
    if (this.options.stamp() !== this.stamp) this.readSave();
    const before = this.state.at;
    const frame = mapFrame(this.state, this.told, this.save);
    this.state = frame.state;
    this.told = [];
    if (frame.out === 'back') {
      this.options.back(this, buttonsDown(this.pad.input()));
      return;
    }
    if (frame.out !== null) {
      this.options.play(this, frame.out);
      return;
    }
    if (worldOf(this.state.at) !== worldOf(before)) this.changeWorld(worldOf(this.state.at) > worldOf(before) ? 1 : -1);
    if (!this.held) this.move(deltaMs);
    this.draw();
  }

  /** Another save has taken over (GDD-CHAIN-02): its own stops, Poncho staying where he is if that is open there. */
  private readSave(): void {
    this.stamp = this.options.stamp();
    this.save = this.options.save();
    this.state = { ...this.state, at: mapStart(this.save, stopOpen(this.save, this.state.at) ? this.state.at : null) };
    this.slide = null;
    this.showWorld();
    this.walk = this.standing();
  }

  private stopIndex(): number {
    return MAP_STOPS[worldOf(this.state.at)]!.indexOf(this.state.at);
  }

  private standing(): Walk {
    return { here: this.stopIndex(), hop: null };
  }

  /** Paints the shown world's stage from the save. */
  private showWorld(): void {
    const world = worldOf(this.state.at);
    const ids = MAP_STOPS[world]!;
    const game = gameStop(this.save).entry.id;
    this.stages[0].paint(world, {
      stops: ids.map((id) => ({ open: stopOpen(this.save, id), medal: this.save.levels[id]?.medal ?? null })),
      flag: ids.indexOf(game),
      nextOpen: worldOpen(this.save, world + 1),
    });
  }

  /** GDD-UI-07: the new world slides in from the side it lies at; with reduced motion it is there at once. */
  private changeWorld(from: 1 | -1): void {
    this.stages.reverse();
    this.showWorld();
    this.walk = this.standing();
    this.slide = calm() ? null : { from, ms: 0 };
  }

  /** The slide first, then Poncho's walk. */
  private move(ms: number): void {
    if (this.slide !== null) {
      const at = this.slide.ms + ms;
      this.slide = at < WORLD_MAP.walk.slideMs ? { from: this.slide.from, ms: at } : null;
    } else if (calm()) this.walk = this.standing();
    else this.walk = stepWalk(this.walk, this.stopIndex(), ms, layoutStops(worldOf(this.state.at)));
  }

  /** Everything the map shows, made once; `draw` places it. In order, the later over the earlier. */
  private drawParts(): void {
    const { name, total, text, back, play, prompt, stageBottom } = WORLD_MAP;
    const pieces = this.pieces();
    this.stages = [new Stage(this, pieces), new Stage(this, pieces)];
    this.seam = this.add.container(0, 0, [false, true].map((flip) => this.add.tileSprite(flip ? 0 : -UI_ART.edge.w / MAP_PX, 0, UI_ART.edge.w * 2, stageBottom * ART_SCALE, 'ui-edge').setOrigin(0).setScale(1 / ART_SCALE).setFlipX(flip)));
    this.poncho = this.add.image(0, 0, 'poncho', ponchoFrame('idle')).setOrigin(0.5, 1).setScale(1 / ART_SCALE);
    this.worldName = new PixelText(this, BASE_WIDTH / 2, name, '', { size: 2, shadow: UI_LOOK.red }).setOrigin(0.5, 0);
    this.total = new PixelText(this, total.right, total.top, '').setOrigin(1, 0);
    this.totalIcon = this.icon('props-hilo', hiloHudFrame());
    this.pennants = new Canvas(this, PENNANTS_H);
    uiBand(this, 'band-top', 0, 0, BASE_WIDTH);
    this.add.rectangle(0, stageBottom + 2, BASE_WIDTH, BASE_HEIGHT - stageBottom - 2, uiColour(UI_LOOK.night)).setOrigin(0);
    uiBand(this, 'band-top', 0, stageBottom, BASE_WIDTH);
    this.prompt = new PixelText(this, BASE_WIDTH / 2, prompt, '', { size: 2 }).setOrigin(0.5, 0);
    this.back = new Plate(this, back, false);
    this.play = new Plate(this, play, true);
    this.name = new PixelText(this, text.left, text.name, '', { color: UI_LOOK.gold }).setOrigin(0);
    this.hiloIcon = this.icon('props-hilo', hiloHudFrame());
    this.hilos = new PixelText(this, 0, text.line, '').setOrigin(0);
    this.clock = uiImage(this, 'clock');
    this.best = new PixelText(this, 0, text.line, '').setOrigin(0);
    this.medal = new PixelText(this, 0, text.line, '').setOrigin(0);
    this.lives = Array.from({ length: 7 }, (_, i) => uiImage(this, 'life').setPosition(text.left + i * text.lifeStep - 2, text.lives));
    this.panel = this.add.container(0, 0, [...this.back.objects, ...this.play.objects, this.name, this.hiloIcon, this.hilos, this.clock, this.best, this.medal, ...this.lives]);
  }

  private icon(key: string, frame: number): Phaser.GameObjects.Image {
    return this.add.image(0, 0, key, frame).setOrigin(0).setScale(1 / ART_SCALE);
  }

  /** The game's own pictures the stages are made of. */
  private pieces(): MapPieces {
    const sets = WORLD_MAP.worlds.map((w) => w.art);
    const piece = (key: string, frame?: string | number): Piece => {
      const f = this.textures.getFrame(key, frame);
      const { image } = f.source;
      if (!(image instanceof HTMLImageElement || image instanceof HTMLCanvasElement)) throw new Error(`Texture ${key} is not a picture`);
      return { image, x: f.cutX, y: f.cutY, w: f.cutWidth, h: f.cutHeight };
    };
    return {
      sun: () => piece(textureKey('desierto', 'sun')),
      cloud: (w, i) => piece(textureKey(sets[w]!, `cloud-${i}`)),
      far: (w) => piece(textureKey(sets[w]!, 'far')),
      mid: (w) => piece(textureKey(sets[w]!, 'mid')),
      ground: (w, frame) => piece(textureKey(sets[w]!, 'ground'), frame),
      decor: (w, kind) => piece(textureKey(sets[w]!, 'decor'), kind),
      boss: (w) => piece(`map-boss-${w}`),
      medal: (medal) => piece(uiKey('medal'), ['bronze', 'silver', 'gold'].indexOf(medal)),
      flag: () => piece('props-exit', exitFrame('desierto', 0)),
    };
  }

  private draw(): void {
    const { at, portrait } = this.state;
    const world = worldOf(at);
    const t = TEXT[this.options.language];
    // The stages: at rest one, while worlds change two side by side with the serape's edge where they meet.
    const { slide } = this;
    const gone = slide === null ? 1 : slide.ms / WORLD_MAP.walk.slideMs;
    const from = slide?.from ?? 1;
    const shift = Math.round(from * BASE_WIDTH * (1 - gone) * MAP_PX) / MAP_PX;
    this.stages[0].show(true).place(shift, at);
    this.stages[1].show(slide !== null).place(shift - from * BASE_WIDTH, null);
    this.seam.setVisible(slide !== null).setX(from > 0 ? shift : shift + BASE_WIDTH);
    const pose = walkPose(this.walk, layoutStops(world));
    this.poncho.setPosition(pose.x + shift, pose.y).setFrame(ponchoFrame(pose.look)).setFlipX(pose.left).setVisible(gone > 0.5);
    this.drawHeader(world);
    this.panel.setVisible(!portrait);
    this.prompt.setText(portrait ? t.sideways : '');
    this.drawPanel(at, stopCard(this.save, at));
    this.sideBars.update(this.scale.canvasBounds, false);
  }

  private drawHeader(world: number): void {
    this.worldName.setText(WORLD_MAP.worlds[world]!.name);
    const { have, of } = worldHilos(this.save, world);
    this.total.setText(`${have}/${of}`);
    this.totalIcon.setPosition(WORLD_MAP.total.right - this.total.textWidth - WORLD_MAP.text.icon - 3, WORLD_MAP.total.top - 2.5);
    const open = Array.from({ length: WORLD_MAP.pennant.count }, (_, i) => worldOpen(this.save, i));
    const key = `${world} ${open.join()}`;
    if (key === this.pennantsKey) return;
    this.pennantsKey = key;
    this.pennants.paint((ctx) => paintPennants(ctx, world, open));
  }

  private drawPanel(id: string, card: StopCard): void {
    const t = TEXT[this.options.language];
    const { left, line, icon, gap } = WORLD_MAP.text;
    const { name } = levelById(id)!;
    this.name.setText(id === TUTORIAL_ID ? `${id}  ${t.tutorial}` : name === undefined ? `${t.level} ${id}` : `${id}  ${name}`);
    let x: number = left;
    for (const o of [this.hiloIcon, this.hilos]) o.setVisible(card.hilos !== null);
    if (card.hilos !== null) {
      this.hiloIcon.setPosition(x - 3, line - 2.5);
      this.hilos.setText(`${card.hilos.have}/${card.hilos.of}`).setX(x + icon);
      x += icon + this.hilos.textWidth + gap;
    }
    this.clock.setPosition(x, line - 2);
    this.best.setText(card.bestSteps === null ? '-:--' : clearTime(card.bestSteps)).setColor(card.bestSteps === null ? UI_LOOK.greyed : UI_LOOK.cream).setX(x + icon + 4);
    x += icon + 4 + this.best.textWidth + gap;
    this.medal.setText(card.medal === null ? '' : t[card.medal]).setX(x);
    if (card.medal !== null) this.medal.setColor(MEDAL_ART.shades[card.medal][0]);
    this.lives.forEach((life, i) => life.setFrame(i < card.lives ? 0 : 1));
    this.back.label.setText(t.back);
    this.play.label.setText(card.continues ? t.continue : card.again ? t.replay : t.play);
  }

  private debug(): MapDebug {
    return {
      state: () => ({
        at: this.state.at,
        world: worldOf(this.state.at) + 1,
        open: MAP_STOPS.flat().filter((id) => stopOpen(this.save, id)),
        worlds: MAP_STOPS.flatMap((_, w) => (worldOpen(this.save, w) ? [w + 1] : [])),
        game: gameStop(this.save).entry.id,
      }),
      panel: () => ({
        name: seen(this.name),
        hilos: seen(this.hilos),
        time: seen(this.best),
        medal: seen(this.medal),
        lives: this.panel.visible ? this.lives.filter((l) => Number(l.frame.name) === 0).length : null,
        play: seen(this.play.label),
        back: seen(this.back.label),
        prompt: this.prompt.text === '' ? null : this.prompt.text,
      }),
      header: () => ({ world: this.worldName.text, hilos: this.total.text }),
      poncho: () => ({ x: this.poncho.x, y: this.poncho.y, left: this.poncho.flipX, look: ponchoLookAt(Number(this.poncho.frame.name)), shown: this.poncho.visible }),
      moving: () => ({ walking: this.walk.hop !== null, stageX: this.stages[0].x }),
      stage: () => this.stages[0].painted(),
      hold: (on) => {
        this.held = on;
      },
    };
  }
}

/** A panel text as the player sees it, or null while it or the panel is hidden. */
const seen = (o: PixelText): string | null => (o.visible && o.parentContainer.visible && o.text !== '' ? o.text : null);

/** The system asks for less motion (GDD-UI-03): nothing walks or slides. */
const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A canvas as wide as the screen and `h` game px tall, `MAP_PX` canvas px each, drawn from its top left. */
class Canvas {
  readonly image: Phaser.GameObjects.Image;
  private readonly texture: Phaser.Textures.CanvasTexture;
  private static made = 0;

  constructor(scene: Phaser.Scene, h: number) {
    const key = `map-canvas-${Canvas.made++}`;
    const texture = scene.textures.createCanvas(key, BASE_WIDTH * MAP_PX, h * MAP_PX);
    if (texture === null) throw new Error(`Texture ${key} is taken`);
    this.texture = texture;
    this.image = scene.add.image(0, 0, key).setOrigin(0).setScale(1 / MAP_PX);
    // The texture goes with its picture, as a text's does.
    this.image.once(Phaser.GameObjects.Events.DESTROY, () => scene.textures.remove(key));
  }

  paint(draw: (ctx: CanvasRenderingContext2D) => void): void {
    const ctx = this.texture.context;
    ctx.clearRect(0, 0, this.texture.width, this.texture.height);
    draw(ctx);
    this.texture.refresh();
  }
}

/** A world's stage: its picture, and over it the red plate of the stop Poncho stands at. */
class Stage {
  private readonly pieces: MapPieces;
  private readonly picture: Canvas;
  private readonly plate: Canvas;
  private world = 0;
  private look: Parameters<typeof paintStage>[2] = { stops: [], flag: -1, nextOpen: false };
  private plateOf: string | null = null;

  constructor(scene: Phaser.Scene, pieces: MapPieces) {
    this.pieces = pieces;
    this.picture = new Canvas(scene, STAGE_H);
    this.plate = new Canvas(scene, STAGE_H);
  }

  get x(): number {
    return this.picture.image.x;
  }

  paint(world: number, look: Parameters<typeof paintStage>[2]): void {
    this.world = world;
    this.look = look;
    this.plateOf = null;
    this.picture.paint((ctx) => paintStage(ctx, world, look, this.pieces));
  }

  show(shown: boolean): this {
    this.picture.image.setVisible(shown);
    return this;
  }

  /** Puts the stage's left edge at `x`, the plate of `chosen` red, or none. */
  place(x: number, chosen: string | null): void {
    this.picture.image.setX(x);
    this.plate.image.setX(x).setVisible(chosen !== null);
    if (chosen === null || chosen === this.plateOf) return;
    this.plateOf = chosen;
    const at = layoutStops(this.world).find((s) => s.id === chosen)!;
    this.plate.paint((ctx) => paintPlate(ctx, chosen, at.x + at.w / 2, at.top, { open: true, chosen: true }));
  }

  painted(): ReturnType<MapDebug['stage']> {
    const ids = MAP_STOPS[this.world]!;
    return { world: this.world + 1, stops: this.look.stops.map((s, i) => ({ id: ids[i]!, ...s })), flag: ids[this.look.flag] ?? null };
  }
}

/** A menu row's plate at any width up to its sheet's, its two halves cut from the sheet's ends, with a label. */
class Plate {
  readonly label: PixelText;
  readonly objects: readonly Phaser.GameObjects.GameObject[];

  constructor(scene: Phaser.Scene, box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, chosen: boolean) {
    const [wide, tall] = [UI_ART.row.w * 2, UI_ART.row.h * 2];
    const half = (box.w * ART_SCALE) / 2;
    const y = box.y + (box.h - UI_ART.row.h / MAP_PX) / 2;
    const cut = (x: number, from: number) => uiImage(scene, 'row', chosen ? 0 : 1).setPosition(x, y).setCrop(from, 0, half, tall);
    this.label = new PixelText(scene, box.x + box.w / 2, box.y + box.h / 2, '', { color: chosen ? UI_LOOK.cream : UI_LOOK.dim });
    this.objects = [cut(box.x, 0), cut(box.x + box.w - UI_ART.row.w / MAP_PX, wide - half), this.label];
  }
}
