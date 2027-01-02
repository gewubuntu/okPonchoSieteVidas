// Placeholder scene: proves the loop (input, fixed-step simulation, tile collision, pits, rendering) on the sandbox level.
// Poncho is drawn from his sprite sheet (GDD-ART-02, GDD-ART-04), and the backdrop, the decor and the ground tiles are the level's
// world's art (GDD-ART-06, `src/ui/scenery/`); the rest is placeholder until its art (GDD-ART-01), Tiled levels with GDD-TEC-04.
import Phaser from 'phaser';
import { ART_SCALE, BASE_HEIGHT, BASE_WIDTH, BOSS_ART, BOSS_BAR, CART, ENEMY_ART, GAME_OVER, HILO, HITBOX, LIVES_MAX, MEDAL_ART, PAUSE_MENU, PROPS_ART, RESULTS_MENU, SETTINGS_MENU, SPIKE, SPRITE_FRAME, TILE, TIPS, TITLE_LOGO, TITLE_PONCHO, UI_LOOK, UI_PANEL } from '../config/tuning';
import { accountAction, playerEvent, playerState } from '../chain/player';
import { PlayerView, type PlayerDrawn } from '../chain/playerView';
import { serverConfig } from '../chain/serverConfig';
import { CHAIN_FEATURES } from '../chain/switch';
import { sceneHeader, type SceneStart } from '../chain/recording';
import { setWalletSigner, startWalletSignIn, startWalletSignOut, walletEpoch, walletSession, type WalletSigner } from '../chain/wallet';
import { readWalletSlotCached, registerGuestFallback, saveWalletSlotLocal, syncWalletInSession, syncWalletOnAuth, walletSaveRevision, type SaveStorage, type WalletSlot } from '../chain/walletSave';
import { bossCrown, bossStart } from '../sim/boss';
import { isBossLevel, levelBoss } from '../sim/bossLevel';
import { centre, enemyPhase, feetOf, type Box, type EnemyKind } from '../sim/enemy';
import { defeatLook, stepDefeats, type DefeatFx } from '../ui/defeatFx';
import { frameLook, sheetOf, sheetsFor, type EnemyLook, type Sheet } from '../ui/enemyLooks';
import { enemyPose, stepRang } from '../ui/enemyPose';
import { inGame, levelById, SAVED_LEVELS, SAVED_OFRENDAS, SAVED_WORLD_LEVELS, SAVED_WORLDS, startLevel, TUTORIAL_ID, unlockedAbilities, withUnlocks, worldAtAfter, worldLivesAfter, worldSavedAtAfter, worldStart, type LevelEntry, type StartSave } from '../levels';
import { leftOn, nextPick, retryPick, type MapPick } from '../levels/worldMap';
import { FixedStepper } from '../sim/fixedStep';
import { RunRecorder, writeRecord } from '../sim/replay';
import { stateHash } from '../sim/stateHash';
import { SIM_VERSION } from '../sim/version';
import ponchoPng from '../../assets/sprites/poncho.png';
import donZopilotePng from '../../assets/sprites/boss/don-zopilote.png';
import bossFruitPng from '../../assets/sprites/boss/fruit.png';
import bossRockPng from '../../assets/sprites/boss/rock.png';
import bossCrownPng from '../../assets/sprites/boss/crown.png';
import estrellaPng from '../../assets/sprites/boss/la-estrella.png';
import estrellaTejocotePng from '../../assets/sprites/boss/tejocote.png';
import estrellaTrolleyPng from '../../assets/sprites/boss/trolley.png';
import estrellaRopePng from '../../assets/sprites/boss/rope.png';
import estrellaCablePng from '../../assets/sprites/boss/cable.png';
import laCatorcePng from '../../assets/sprites/boss/la-catorce.png';
import catorcePlumePng from '../../assets/sprites/boss/catorce-plume.png';
import catorceFxPng from '../../assets/sprites/boss/catorce-fx.png';
import catorcePlatePng from '../../assets/sprites/boss/catorce-plate.png';
import balamPng from '../../assets/sprites/boss/balam.png';
import alacranPng from '../../assets/sprites/enemies/alacran.png';
import zopilotePng from '../../assets/sprites/enemies/zopilote.png';
import cactusPng from '../../assets/sprites/enemies/cactus.png';
import tlacuachePng from '../../assets/sprites/enemies/tlacuache.png';
import palomaPng from '../../assets/sprites/enemies/paloma.png';
import chapulinPng from '../../assets/sprites/enemies/chapulin.png';
import trompoPng from '../../assets/sprites/enemies/trompo.png';
import murcielagoPng from '../../assets/sprites/enemies/murcielago.png';
import pejelagartoPng from '../../assets/sprites/enemies/pejelagarto.png';
import ranaPng from '../../assets/sprites/enemies/rana.png';
import tejedoraPng from '../../assets/sprites/enemies/tejedora.png';
import monoPng from '../../assets/sprites/enemies/mono.png';
import armadilloPng from '../../assets/sprites/enemies/armadillo.png';
import cacomixtlePng from '../../assets/sprites/enemies/cacomixtle.png';
import poofPng from '../../assets/sprites/enemies/poof.png';
import tacoPng from '../../assets/sprites/poncho/taco.png';
import chilePng from '../../assets/sprites/poncho/chile.png';
import heldPng from '../../assets/sprites/poncho/held.png';
import swipePng from '../../assets/sprites/poncho/swipe.png';
import fxPng from '../../assets/sprites/poncho/fx.png';
import fantasmaPng from '../../assets/sprites/poncho/fantasma.png';
import glowPng from '../../assets/sprites/poncho/glow.png';
import ledgePng from '../../assets/sprites/sierra/ledge.png';
import backwallPng from '../../assets/sprites/sierra/backwall.png';
import railPng from '../../assets/sprites/sierra/rail.png';
import bufferPng from '../../assets/sprites/sierra/buffer.png';
import postPng from '../../assets/sprites/sierra/post.png';
import vagonetaPng from '../../assets/sprites/sierra/vagoneta.png';
import ruinasThingsPng from '../../assets/sprites/selva/things.png';
import lianaVinePng from '../../assets/sprites/selva/liana-vine.png';
import lianaGripPng from '../../assets/sprites/selva/liana-grip.png';
import hiloPropPng from '../../assets/sprites/props/hilo.png';
import veladoraPropPng from '../../assets/sprites/props/veladora.png';
import ofrendaPropPng from '../../assets/sprites/props/ofrenda.png';
import pinataPropPng from '../../assets/sprites/props/pinata.png';
import exitPropPng from '../../assets/sprites/props/exit.png';
import spikePropPng from '../../assets/sprites/props/spike.png';
import springPropPng from '../../assets/sprites/props/spring.png';
import platformPropPng from '../../assets/sprites/props/platform.png';
import crusherPropPng from '../../assets/sprites/props/crusher.png';
import doorPropPng from '../../assets/sprites/props/door.png';
import keyPropPng from '../../assets/sprites/props/key.png';
import fragilePropPng from '../../assets/sprites/props/fragile.png';
import crumblePropPng from '../../assets/sprites/props/crumble.png';
import ofrendaOgg from '../../assets/audio/sfx/ofrenda.ogg';
import ofrendaMp3 from '../../assets/audio/sfx/ofrenda.mp3';
import jumpOgg from '../../assets/audio/sfx/jump.ogg';
import jumpMp3 from '../../assets/audio/sfx/jump.mp3';
import landOgg from '../../assets/audio/sfx/land.ogg';
import landMp3 from '../../assets/audio/sfx/land.mp3';
import clawOgg from '../../assets/audio/sfx/claw.ogg';
import clawMp3 from '../../assets/audio/sfx/claw.mp3';
import stompOgg from '../../assets/audio/sfx/stomp.ogg';
import stompMp3 from '../../assets/audio/sfx/stomp.mp3';
import hiloOgg from '../../assets/audio/sfx/hilo.ogg';
import hiloMp3 from '../../assets/audio/sfx/hilo.mp3';
import lifeLostOgg from '../../assets/audio/sfx/life-lost.ogg';
import lifeLostMp3 from '../../assets/audio/sfx/life-lost.mp3';
import meowOgg from '../../assets/audio/sfx/meow.ogg';
import meowMp3 from '../../assets/audio/sfx/meow.mp3';
import tickOgg from '../../assets/audio/sfx/tick.ogg';
import tickMp3 from '../../assets/audio/sfx/tick.mp3';
import hissOgg from '../../assets/audio/sfx/hiss.ogg';
import hissMp3 from '../../assets/audio/sfx/hiss.mp3';
import gruntOgg from '../../assets/audio/sfx/grunt.ogg';
import gruntMp3 from '../../assets/audio/sfx/grunt.mp3';
import bossDefeatOgg from '../../assets/audio/sfx/boss-defeat.ogg';
import bossDefeatMp3 from '../../assets/audio/sfx/boss-defeat.mp3';
import whistleOgg from '../../assets/audio/sfx/whistle.ogg';
import whistleMp3 from '../../assets/audio/sfx/whistle.mp3';
import purgaOgg from '../../assets/audio/sfx/purga.ogg';
import purgaMp3 from '../../assets/audio/sfx/purga.mp3';
import chuffOgg from '../../assets/audio/sfx/chuff.ogg';
import chuffMp3 from '../../assets/audio/sfx/chuff.mp3';
import idleOgg from '../../assets/audio/sfx/idle.ogg';
import idleMp3 from '../../assets/audio/sfx/idle.mp3';
import brakeOgg from '../../assets/audio/sfx/brake.ogg';
import brakeMp3 from '../../assets/audio/sfx/brake.mp3';
import brakeClangOgg from '../../assets/audio/sfx/brake-clang.ogg';
import brakeClangMp3 from '../../assets/audio/sfx/brake-clang.mp3';
import creakOgg from '../../assets/audio/sfx/creak.ogg';
import creakMp3 from '../../assets/audio/sfx/creak.mp3';
import fireboxOgg from '../../assets/audio/sfx/firebox.ogg';
import fireboxMp3 from '../../assets/audio/sfx/firebox.mp3';
import armourOgg from '../../assets/audio/sfx/armour.ogg';
import armourWav from '../../assets/audio/sfx/armour.wav';
import crashOgg from '../../assets/audio/sfx/crash.ogg';
import crashMp3 from '../../assets/audio/sfx/crash.mp3';
import clangOgg from '../../assets/audio/sfx/clang.ogg';
import clangMp3 from '../../assets/audio/sfx/clang.mp3';
import splinterOgg from '../../assets/audio/sfx/splinter.ogg';
import splinterMp3 from '../../assets/audio/sfx/splinter.mp3';
import whistleFallOgg from '../../assets/audio/sfx/whistle-fall.ogg';
import whistleFallMp3 from '../../assets/audio/sfx/whistle-fall.mp3';
import sighOgg from '../../assets/audio/sfx/sigh.ogg';
import sighMp3 from '../../assets/audio/sfx/sigh.mp3';
import bellOgg from '../../assets/audio/sfx/bell.ogg';
import bellMp3 from '../../assets/audio/sfx/bell.mp3';
import rattleOgg from '../../assets/audio/sfx/rattle.ogg';
import rattleMp3 from '../../assets/audio/sfx/rattle.mp3';
import diveOgg from '../../assets/audio/sfx/dive.ogg';
import diveMp3 from '../../assets/audio/sfx/dive.mp3';
import splashOgg from '../../assets/audio/sfx/splash.ogg';
import splashMp3 from '../../assets/audio/sfx/splash.mp3';
import breachOgg from '../../assets/audio/sfx/breach.ogg';
import breachMp3 from '../../assets/audio/sfx/breach.mp3';
import crustOgg from '../../assets/audio/sfx/crust.ogg';
import crustMp3 from '../../assets/audio/sfx/crust.mp3';
import ringOgg from '../../assets/audio/sfx/ring.ogg';
import ringMp3 from '../../assets/audio/sfx/ring.mp3';
import strawsOgg from '../../assets/audio/sfx/straws.ogg';
import strawsMp3 from '../../assets/audio/sfx/straws.mp3';
import dripOgg from '../../assets/audio/sfx/drip.ogg';
import dripMp3 from '../../assets/audio/sfx/drip.mp3';
import feelersOgg from '../../assets/audio/sfx/feelers.ogg';
import feelersMp3 from '../../assets/audio/sfx/feelers.mp3';
import shellOgg from '../../assets/audio/sfx/shell.ogg';
import shellMp3 from '../../assets/audio/sfx/shell.mp3';
import cloudOgg from '../../assets/audio/sfx/cloud.ogg';
import cloudMp3 from '../../assets/audio/sfx/cloud.mp3';
import plungeOgg from '../../assets/audio/sfx/plunge.ogg';
import plungeMp3 from '../../assets/audio/sfx/plunge.mp3';
import tollOgg from '../../assets/audio/sfx/toll.ogg';
import tollMp3 from '../../assets/audio/sfx/toll.mp3';
import rainOgg from '../../assets/audio/sfx/rain.ogg';
import rainMp3 from '../../assets/audio/sfx/rain.mp3';
import whirlOgg from '../../assets/audio/sfx/whirl.ogg';
import whirlMp3 from '../../assets/audio/sfx/whirl.mp3';
import eelOgg from '../../assets/audio/sfx/eel.ogg';
import eelMp3 from '../../assets/audio/sfx/eel.mp3';
import sillarOgg from '../../assets/audio/sfx/sillar.ogg';
import sillarMp3 from '../../assets/audio/sfx/sillar.mp3';
import croakOgg from '../../assets/audio/sfx/croak.ogg';
import croakMp3 from '../../assets/audio/sfx/croak.mp3';
import bubblesOgg from '../../assets/audio/sfx/bubbles.ogg';
import bubblesMp3 from '../../assets/audio/sfx/bubbles.mp3';
import quiverOgg from '../../assets/audio/sfx/quiver.ogg';
import quiverMp3 from '../../assets/audio/sfx/quiver.mp3';
import updraftOgg from '../../assets/audio/sfx/updraft.ogg';
import updraftMp3 from '../../assets/audio/sfx/updraft.mp3';
import growlOgg from '../../assets/audio/sfx/growl.ogg';
import growlMp3 from '../../assets/audio/sfx/growl.mp3';
import roarOgg from '../../assets/audio/sfx/roar.ogg';
import roarMp3 from '../../assets/audio/sfx/roar.mp3';
import clawsInOgg from '../../assets/audio/sfx/clawsIn.ogg';
import clawsInMp3 from '../../assets/audio/sfx/clawsIn.mp3';
import rubbleOgg from '../../assets/audio/sfx/rubble.ogg';
import rubbleMp3 from '../../assets/audio/sfx/rubble.mp3';
import purrOgg from '../../assets/audio/sfx/purr.ogg';
import purrMp3 from '../../assets/audio/sfx/purr.mp3';
import bellFallOgg from '../../assets/audio/sfx/bellFall.ogg';
import bellFallMp3 from '../../assets/audio/sfx/bellFall.mp3';
import humOgg from '../../assets/audio/sfx/hum.ogg';
import humMp3 from '../../assets/audio/sfx/hum.mp3';
import tunkOgg from '../../assets/audio/sfx/tunk.ogg';
import tunkMp3 from '../../assets/audio/sfx/tunk.mp3';
import ringCrackedOgg from '../../assets/audio/sfx/ringCracked.ogg';
import ringCrackedMp3 from '../../assets/audio/sfx/ringCracked.mp3';
import ringHoarseOgg from '../../assets/audio/sfx/ringHoarse.ogg';
import ringHoarseMp3 from '../../assets/audio/sfx/ringHoarse.mp3';
import ringPureOgg from '../../assets/audio/sfx/ringPure.ogg';
import ringPureMp3 from '../../assets/audio/sfx/ringPure.mp3';
import sipOgg from '../../assets/audio/sfx/sip.ogg';
import sipMp3 from '../../assets/audio/sfx/sip.mp3';
import pourOgg from '../../assets/audio/sfx/pour.ogg';
import pourMp3 from '../../assets/audio/sfx/pour.mp3';
import boilOgg from '../../assets/audio/sfx/boil.ogg';
import boilMp3 from '../../assets/audio/sfx/boil.mp3';
import { activateOfrenda, collectVeladora, isOutOfLives, loseLife } from '../sim/lives';
import { spawn, type PlayerInput, type PlayerState } from '../sim/movement';
import { demoPlays, NEW_LESSON, stickLearned, stickLesson, stickRests } from '../ui/stickLesson';
import { CATORCE_ART, ESTRELLA, ESTRELLA_ART, FIREBALL, FRUIT, LIANA_ART, ROCK } from '../config/tuning';
import { catorcePlate, catorceStart } from '../sim/catorce';
import type { CrumbleState } from '../sim/crumble';
import { estrellaStart } from '../sim/estrella';
import { balamStart, type BalamState } from '../sim/balam';
import { roncaStart, type RoncaState } from '../sim/ronca';
import { catorcePose } from '../ui/catorcePose';
import { catorceFxLook, catorceTells, dropSleeperLooks, heldCart, shedFloorLooks, stepCatorceFx, stepCatorceStops, stopLooks, stopsFresh, studsBox, type CatorceFx, type CatorceStops } from '../ui/catorceFx';
import { CATORCE_FX_FRAMES, CATORCE_FX_LOOKS, CATORCE_PLATE_LOOKS, lookInfo } from '../ui/catorceLooks';
import { chainCrop, hoistLerp, hoistPose, slingCrop } from '../ui/hoist';
import { gripAt, hang, releaseLiana, type LianaState } from '../sim/liana';
import { LIANA_GRIP_DEPTH, LIANA_VINE_DEPTH, lianaPose } from '../ui/lianaPose';
import { catorceLoop, catorceSounds } from '../ui/catorceSounds';
import { balamSounds } from '../ui/balamSounds';
import { roncaSounds } from '../ui/roncaSounds';
import { estrellaFrameInfo, estrellaPose, tejocoteBoxes } from '../ui/estrellaPose';
import { flipPose } from '../sim/respawnFlip';
import { blockAt } from '../sim/block';
import { cartFloor, fallingBox, railGround, type CartState } from '../sim/cart';
import { cacomixtleOnCart, cartPose, type CartPose } from '../ui/cartPose';
import { BUFFER_SIZE, CART_LOOKS, CART_SIZE, cartLook, POST_SIZE, RAIL_ART, RAIL_FRAMES, railLook, type CartLook } from '../ui/railLook';
import { platformAt } from '../sim/platform';
import { buttonsDown, respawnPoint, restartRun, restarts, resumeRun, startRun, stepRun, type Level, type RunState } from '../sim/run';
import type { TileGrid } from '../sim/tilemap';
import { isPortrait, pauseFrame, PLAYING, resumeHeld, type MenuItem, type PauseEvent, type PauseState } from '../sim/pause';
import { checkpointRun, DEFAULT_SAVE, mergeLevels, readSave, recordClear, recordHilos, SAVE_KEY, saveText, type LevelProgress, type SavedRun } from '../sim/save';
import { browserLanguage, DEFAULT_SETTINGS, SETTINGS_ROWS, sfxVolume, type Language, type Settings, type SettingsRow } from '../sim/settings';
import { TITLE, titleAfterMap, titleFrame, titleOpen, titlePrompt, titleWithContinue, type TitleItem, type TitleRowItem, type TitleState } from '../sim/title';
import { hilosCollected } from '../sim/hilo';
import { hitStopSteps } from '../sim/hitStop';
import { nextShake, shakeOffset, shakeSize, shakeStarts, type Shake } from '../sim/shake';
import { bestTimeSuffix, clearTime, medal, medalSuffix, openResults, resultsBlock, resultsFrame, resultsShift, resultsShown, revealedLines, type ResultsItem, type ResultsMenu } from '../sim/results';
import { veladoraUsed } from '../sim/veladora';
import { NO_COMBO, noteRate, stepSounds, type HiloCombo, type SfxName } from '../sim/sfx';
import { stepVibration } from '../sim/vibration';
import type { Power } from '../sim/taco';
import { cameraDrawY, cameraLimits, cameraScroll, cartLeadDraw, cutCameraY, followCamera, ponchoShown, stepCameraY, stepCartLead, type CameraLimits, type CameraY } from '../ui/camera';
import { dashedRect } from '../ui/dashed';
import { GamepadReader, readGamepads } from '../ui/gamepad';
import { sceneryFor, type Scenery } from '../ui/scenery/scenery';
import { artSetFor, textureKey } from '../ui/scenery/looks';
import { RUINAS_LOOKS, type RuinasLook } from '../ui/ruinasLook';
import { crumbleLook } from '../ui/crumbleLook';
import { effectiveHeld, InputLatch } from '../ui/inputLatch';
import { crackFrame, crackLine, updateCracks, type Crack } from '../ui/lifeCrack';
import { lastLifePulse, updatePulseStart } from '../ui/lastLife';
import { HILO_HUD, hiloCounterRight, hiloCounterText, hiloPlace } from '../ui/hiloCounter';
import {
  CRUMBLE_LOOKS,
  CRUSHER_LOOKS,
  DOOR_LOOKS,
  EXIT_LOOKS,
  FRAGILE_LOOKS,
  HILO_LOOKS,
  KEY_LOOKS,
  OFRENDA_LOOKS,
  PINATA_LOOKS,
  PLATFORM_LOOKS,
  SPIKE_LOOKS,
  SPRING_LOOKS,
  VELADORA_LOOKS,
  crusherTileFrame,
  doorTileFrame,
  exitFrame,
  hiloFrame,
  hiloHudFrame,
  keyFrame,
  keyHudFrame,
  ofrendaFrame,
  pinataFrame,
  platformTileFrame,
  spikeFrame,
  veladoraFrame,
} from '../ui/propPose';
import { drawnLife, layoutLives, LIVES_HUD } from '../ui/livesLayout';
import { watchLoading } from '../ui/loadingScreen';
import { gamePoint } from '../ui/gamePoint';
import { ITEM_FRAMES } from '../ui/ponchoFrames';
import { ITEM_LOOKS, ITEM_SHEETS, itemFrame, ponchoFrame, ponchoLookAt, type FxLook, type HeldLook, type ItemLook, type ItemSheet, type PonchoLook, type SwipeLook } from '../ui/ponchoLooks';
import { itemAt, pickupLook, ponchoParts, startPose, stepPose, type PonchoPose } from '../ui/ponchoPose';
import { glowColour, glowFx, glowLook, glowMotion, glowOffsets, GLOW_FX_MAX, type GlowTone } from '../ui/fantasmaGlow';
import { layoutPauseMenu, layoutResultsMenu, layoutTitleMenu, pauseMenuItemAt, resultsMenuItemAt, titleMenuItemAt, type MenuRow } from '../ui/pauseMenu';
import { languageValueX, layoutSettingsMenu, settingsTapAt, volumeBars, type SettingsMenuRow } from '../ui/settingsMenu';
import { arrowTapTarget, rowsThatFit, scrollArrowAt, scrollArrows, scrollFirst, shownSettingsRows, type ScrollArrow } from '../ui/settingsScroll';
import { LANGUAGE_NAMES, TEXT } from '../ui/text';
import { BOSS_NAMES, bossBar, hasLowBar } from '../ui/bossBar';
import { bossFrame, bossFrameInfo, bossPipBoxes, bossPose, lowNameAt, type BossLook } from '../ui/bossPose';
import { activeTip, highlightBox, initialDevice, NO_TIP, pulse, stepTipFade, tipsDone as nextTipsDone, tipText, type Device, type TipFade } from '../ui/tips';
import { preloadUi, RowPlates, uiBand, uiColour, uiImage, UiPanel } from '../ui/UiPanel';
import { PixelText } from '../ui/PixelText';
import { textSize } from '../ui/pixelFont';
import { bottomUnder, panelBox, promptBox } from '../ui/uiParts';
import { SideBars } from '../ui/sideBars';
import { TouchControls, type TouchDebug } from '../ui/TouchControls';
import { touchDrawn } from '../ui/touchDrawn';
import { CenoteThings, loadCenoteThings, type CenoteDrawn } from '../ui/CenoteThings';
import { hasCenoteThings } from '../ui/cenoteLook';
import { hasSelvaThings } from '../ui/riverLook';
import { SelvaThings, type SelvaDrawn } from '../ui/SelvaThings';
import { BALAM_SHEET, BalamThings, type BalamDrawn } from '../ui/BalamThings';
import { BALAM_FRAME, vineDrop } from '../ui/balamLook';
import { RoncaThings, loadRoncaThings, type RoncaDrawn } from '../ui/RoncaThings';
import { hasMarketThings, loadMarketThings, MarketThings, type MarketDrawn } from '../ui/MarketThings';
import { fetchMapAhead, MapScene } from './MapScene';

/** GDD-ENM-02, GDD-ENM-03, GDD-ENM-04: the enemy sheets and the defeat poof's. */
const ENEMY_PNGS: Readonly<Record<Sheet, string>> = { alacran: alacranPng, zopilote: zopilotePng, cactus: cactusPng, tlacuache: tlacuachePng, paloma: palomaPng, chapulin: chapulinPng, trompo: trompoPng, murcielago: murcielagoPng, armadillo: armadilloPng, cacomixtle: cacomixtlePng, rana: ranaPng, pejelagarto: pejelagartoPng, tejedora: tejedoraPng, mono: monoPng, poof: poofPng };
/** GDD-ART-04, GDD-PWR-04: the taco, chile and Chile Fantasma pickups, what Poncho holds, the claw swipe, the effects at his mouth and his glow's, one sheet each (`ITEM_LOOKS`). */
const ITEM_PNGS: Readonly<Record<ItemSheet, string>> = { taco: tacoPng, chile: chilePng, held: heldPng, swipe: swipePng, fx: fxPng, fantasma: fantasmaPng, glow: glowPng };
/** GDD-ENM-04: an image's place, turn and depth, read back (a cart's layer, for the debug `enemiesDrawn`). */
const layerOf = (im: Phaser.GameObjects.Image) => ({ x: im.x, y: im.y, rotation: im.rotation, depth: im.depth });
/** A sheet's frames stand on their bottom middle (a walker's feet), or the Zopilote's, the Murciélago's and the poof's on their middle. */
const centred = (sheet: Sheet): boolean => sheet === 'zopilote' || sheet === 'murcielago' || sheet === 'rana' || sheet === 'pejelagarto' || sheet === 'tejedora' || sheet === 'mono' || sheet === 'poof';

/** GDD-AUD-02: the cache keys of every sound effect, La Catorce's (GDD-BOS-04) and her armour's loop among them. */
/**
 * GDD-AUD-02: the sound effects' files, Ogg where it plays, MP3 elsewhere (Phaser picks the first format the browser supports), in the order they are
 * loaded (GDD-TEC-03): what a level's first seconds sound with first. The armour's loop falls back to a WAV, not an MP3, whose padded ends would tick
 * on each turn where the browser does not trim them.
 */
const SFX_FILES = {
  jump: [jumpOgg, jumpMp3],
  land: [landOgg, landMp3],
  meow: [meowOgg, meowMp3],
  hilo: [hiloOgg, hiloMp3],
  claw: [clawOgg, clawMp3],
  stomp: [stompOgg, stompMp3],
  lifeLost: [lifeLostOgg, lifeLostMp3],
  ofrenda: [ofrendaOgg, ofrendaMp3],
  tick: [tickOgg, tickMp3],
  hiss: [hissOgg, hissMp3],
  grunt: [gruntOgg, gruntMp3],
  bossDefeat: [bossDefeatOgg, bossDefeatMp3],
  whistle: [whistleOgg, whistleMp3],
  purga: [purgaOgg, purgaMp3],
  chuff: [chuffOgg, chuffMp3],
  idle: [idleOgg, idleMp3],
  brake: [brakeOgg, brakeMp3],
  brakeClang: [brakeClangOgg, brakeClangMp3],
  creak: [creakOgg, creakMp3],
  firebox: [fireboxOgg, fireboxMp3],
  armour: [armourOgg, armourWav],
  crash: [crashOgg, crashMp3],
  clang: [clangOgg, clangMp3],
  splinter: [splinterOgg, splinterMp3],
  whistleFall: [whistleFallOgg, whistleFallMp3],
  sigh: [sighOgg, sighMp3],
  bell: [bellOgg, bellMp3],
  rattle: [rattleOgg, rattleMp3],
  dive: [diveOgg, diveMp3],
  splash: [splashOgg, splashMp3],
  breach: [breachOgg, breachMp3],
  crust: [crustOgg, crustMp3],
  ring: [ringOgg, ringMp3],
  straws: [strawsOgg, strawsMp3],
  drip: [dripOgg, dripMp3],
  feelers: [feelersOgg, feelersMp3],
  shell: [shellOgg, shellMp3],
  cloud: [cloudOgg, cloudMp3],
  plunge: [plungeOgg, plungeMp3],
  toll: [tollOgg, tollMp3],
  rain: [rainOgg, rainMp3],
  whirl: [whirlOgg, whirlMp3],
  eel: [eelOgg, eelMp3],
  sillar: [sillarOgg, sillarMp3],
  croak: [croakOgg, croakMp3],
  bubbles: [bubblesOgg, bubblesMp3],
  quiver: [quiverOgg, quiverMp3],
  updraft: [updraftOgg, updraftMp3],
  growl: [growlOgg, growlMp3],
  roar: [roarOgg, roarMp3],
  clawsIn: [clawsInOgg, clawsInMp3],
  rubble: [rubbleOgg, rubbleMp3],
  purr: [purrOgg, purrMp3],
  bellFall: [bellFallOgg, bellFallMp3],
  hum: [humOgg, humMp3],
  tunk: [tunkOgg, tunkMp3],
  ringCracked: [ringCrackedOgg, ringCrackedMp3],
  ringHoarse: [ringHoarseOgg, ringHoarseMp3],
  ringPure: [ringPureOgg, ringPureMp3],
  sip: [sipOgg, sipMp3],
  pour: [pourOgg, pourMp3],
  boil: [boilOgg, boilMp3],
} as const;
/** GDD-ART-06: the texture of Las Ruinas' things, one row of `RUINAS_LOOKS`. */
const RUINAS_THINGS = textureKey('selva', 'things');
const SFX_KEYS = Object.keys(SFX_FILES).map((n) => `sfx-${n}`);

/** A sound the scene loops, as the game's sound manager (no audio, HTML5 or WebAudio) makes it. */
type LoopSound = Phaser.Sound.NoAudioSound | Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound;
/** What the debug hook reads of a sound: the `loop` and the `currentConfig` (where the sound's `volume` setter writes the volume it is given) that its base class has at run time but its types leave out. */
type LoopRead = Phaser.Sound.BaseSound & { loop: boolean; currentConfig: { volume: number } };
/** How many times each looping sound was started (Phaser's play event), for `sfxLoops`: playing a sound that plays starts it again from its beginning. */
const STARTS = new WeakMap<Phaser.Sound.BaseSound, number>();
/** How many ofrendas an `usedKey` string marks as used. */
const countUsed = (key: string) => key.split('1').length - 1;
const down = (keys: Phaser.Input.Keyboard.Key[]) => keys.some((k) => k.isDown);
/** Down, leaving out the keys held back since a pause (GDD-UI-02). */
const downExcept = (keys: Phaser.Input.Keyboard.Key[], held: ReadonlyMap<Phaser.Input.Keyboard.Key, number>) => keys.some((k) => k.isDown && !held.has(k));
/** Steps per half of the invulnerability blink (0.1 s). */
const BLINK_STEPS = 6;

/** GDD-ART-07: the look of a screen's title. */
const SCREEN_TITLE = { size: 2, shadow: UI_LOOK.red } as const;

/** GDD-ART-07: a panel as drawn, in game px on the screen: its top and bottom and its title's capitals' top. */
interface DrawnPanel {
  top: number;
  bottom: number;
  titleTop: number;
}
const drawnPanel = (panel: UiPanel, title: PixelText, screenY = 0): DrawnPanel => ({
  top: panel.box.y + screenY,
  bottom: panel.box.y + panel.box.h + screenY,
  titleTop: title.y + screenY,
});

/** GDD-ART-07: a pixel text's capital height in game px as drawn: its box's height over that of its lines at size 1. */
const capHeight = (t: PixelText): number => (t.textHeight / textSize(t.getWrappedText(t.text), 1).h) * textSize([''], 1).h;

/** Dev-only hook for the `harness-playtest` skill. Exposed only by the Vite dev server (see PlayScene.create). */
export interface PonchoDebug {
  state(): PlayerState;
  ticks(): number;
  /** Highest point above the floor reached in the most recent completed jump, in px. */
  peakRise(): number;
  /** Lives left according to the game state. */
  lives(): number;
  /** Triangles currently drawn filled on the HUD. Read from what was drawn, not from the game state. */
  hudFilled(): number;
  /** Test hooks: stand in for hazards and checkpoints until they exist (GDD-LIFE-02, GDD-LIFE-03). */
  loseLife(): void;
  activateOfrenda(id: string): void;
  /** GDD-TEC-09: the record of the run as the scene wrote it (`writeRecord`), or null where the switch is off or a dev change spoiled the run's record. */
  record(): string | null;
  /** GDD-TEC-09: the hash of the run's state now (`stateHash`), to set against a replay of the record. */
  runHash(): string;
  /** Puts Poncho at (x, y), feet position, at rest and in the air. The camera cuts there (GDD-UI-04). A liana he hangs from settles, as after a hit (GDD-WLD-19). */
  teleport(x: number, y: number): void;
  /**
   * 'playing', 'respawning' while waiting after a lost life (GDD-LIFE-02), 'gameover' on the Siete vidas gastadas screen (GDD-LIFE-05),
   * or 'clear' on the level clear screen after the exit (GDD-WLD-03, GDD-UI-02).
   */
  phase(): RunState['phase'];
  /** The step count (`ticks()`) when the phase last changed, so a playtest can time a phase in steps however fast the frames come. */
  phaseSince(): number;
  /** The Siete vidas gastadas screen as drawn: whether it is shown, its title and "Game over" lines, and whether its prompt line is (GDD-LIFE-05). */
  gameOverDrawn(): { shown: boolean; title: string; subtitle: string; prompt: boolean; promptText: string };
  /**
   * The level clear screen as drawn (GDD-UI-02, GDD-ART-07): whether it is shown, its "Level clear!" line, its hilo line ("31/50", read
   * from the text drawn), its time line ("1:42  New best!", the two texts drawn), its medal line likewise and the colour the medal's name
   * is drawn in ("#E39A5C"), how many of the hilo, time and medal lines are visible (0 to 3, counted from the drawn objects), where the
   * medal's image has its middle and its name its left edge and how wide the name is (game px), and the results menu: whether it is shown
   * (from 1.0 s on, not while paused), its three items' texts and colours, the item on the red plate and that plate's middle, both null
   * while the menu is hidden.
   */
  clearDrawn(): {
    shown: boolean;
    title: string;
    hilos: string;
    time: string;
    medal: string;
    medalColour: string;
    lines: number;
    discX: number;
    textX: number;
    medalWidth: number;
    /** GDD-ART-07: its panel's top and bottom and its title's capitals' top, as drawn (game px). */
    panel: DrawnPanel;
    menu: { shown: boolean; items: string[]; colors: string[]; chosen: ResultsItem | null; markerY: number | null };
  };
  /** The results menu's rows as laid out now, in game px, for tapping them (GDD-UI-02). */
  resultsMenu(): MenuRow<ResultsItem>[];
  /**
   * One entry for each frame the level clear screen was drawn in its first 2 s (120 steps) since it last came up: the run's `wait` (steps it has been up) and how
   * many of its lines were visible then (GDD-UI-02). Reset when a clear screen comes up.
   */
  clearReveal(): { wait: number; lines: number }[];
  /** The id of the level played: `0-1`, `1-1`, the boss arena `1-4`, `2-1` or `sandbox` (GDD-UI-02). Read from the choice the scene made at load. */
  level(): string;
  /**
   * The camera (GDD-UI-04): `scrollX`, the scroll the scene last passed to Phaser, and `viewX`, the level x Phaser draws at the
   * screen's left edge (`cameras.main.getWorldPoint(0, 0).x`, from the matrix it renders with), both in game px. Not `worldView.x`:
   * Phaser centres that rectangle on the camera as if its origin were the middle, which ours is not. Up and down: `scrollY`, the camera's
   * y as last drawn (the level y at the screen's top edge, between steps and at whole art pixels), without a screen shake, and `viewY`,
   * the y scroll passed to Phaser with the shake on top (`cameras.main.scrollY`, what `cameraScrollY()` reads); both 0 in a one-screen level
   * but for the shake. `stepY` is the camera's y after the last step and `fromY` the y it is drawn from towards it (the y after the step
   * before, or after a cut `stepY` itself): `scrollY` lies between them. Sideways in a rolling cart: `lead`, the camera's lead after the
   * last step (game px, signed, + to the right: 0 outside a ride, 64 or -64 settled in one) and `leadDrawn`, the lead last drawn, between
   * the lead before the last step and `lead` (a cut puts both at 0). `look` is the camera's look up and down after the last step (`'band'`, `'up'`
   * or `'downward'`: the look-up and the look-down on the ground, GDD-UI-04).
   */
  camera(): { scrollX: number; viewX: number; scrollY: number; viewY: number; stepY: number; fromY: number; lead: number; leadDrawn: number; look: CameraY['look'] };
  /**
   * How far the backdrop's clouds, far band (`mountains`: World 1's mountains, World 2's hill town) and mid band (`desert`: the far desert
   * strip, World 2's rooftops or its arena's plaza) are shifted (GDD-ART-06), in game px, read back from what was drawn: the clouds from
   * where the first cloud's image stands against its place at the start (0 in the mine and in the engine shed, which have no clouds), the two bands from their
   * layers' `tilePositionX / ART_SCALE`.
   */
  backdrop(): { clouds: number; mountains: number; desert: number };
  /**
   * Where the backdrop's fixed parts are drawn (GDD-ART-06), in game px on the screen, read from the drawn objects: the sun's centre (null
   * in a world without a sun), the top of the far band (`mountainsY`) and of its flat foot, the top of the mid band (`desertY`).
   */
  backdropLayout(): { sunX: number | null; sunY: number | null; mountainsY: number; footY: number; desertY: number };
  /**
   * The art set the scenery is drawn from (`desierto`, `mercado`, `sierra`, `selva`), the texture key of the drawn mid band (`mercado:plaza` in World
   * 2's arena, `sierra:mid-mina` in the mine, `sierra:mid-cumbres` on the peaks, `sierra:mid-casa` in the engine shed) and, in a World 3 or
   * World 4 level only, its place (`barranca`, `mina`, `cumbres` or `casa` in World 3, `ruinas` in World 4) (GDD-ART-06). In World 5
   * also the texture key of the rock as drawn, in La Ronca's arena another once its banks are gone (GDD-BOS-06).
   */
  scenery(): { set: string; midKey: string; place?: string; rock?: string };
  /** The frame of the ground sheet drawn at tile (tx, ty), or null where no ground image is (GDD-ART-06), whether the image is shown or not. Read from the drawn image. */
  groundFrame(tx: number, ty: number): number | null;
  /**
   * GDD-TEC-03: how many of the level's ground images are shown (`shown`, read from the images' visibility as last set, by the frame or the
   * debug `step` that last drew) and how many there are (`total`, one per solid or slope tile). Only those in the camera's view, the screen
   * widened by 2 tiles on every side, are shown.
   */
  groundShown(): { shown: number; total: number };
  /**
   * GDD-WLD-17, GDD-TEC-03: the rock back wall as drawn: how many of its images are shown (`shown`, read from the images' visibility as last
   * set, by the frame or the debug `step` that last drew; only those in the camera's view, the screen widened by 2 tiles on every side), how
   * many there are (`total`, one per tile of the level's back walls that is not solid and holds no slope), and the depth they are drawn at
   * (null in a level with none).
   */
  backWall(): { shown: number; total: number; depth: number | null };
  /** GDD-WLD-17: the back wall's frame (its version, 0 or 1) drawn at tile (tx, ty), or null where no back wall image is, whether shown or not. Read from the drawn image. */
  backWallFrame(tx: number, ty: number): number | null;
  /** The plants (World 2's decor) drawn in the level (GDD-ART-06): each one's kind (its frame in the sheet), where its foot is drawn (the middle of its tile, in game px) and its depth. Read from the drawn images. */
  plants(): { kind: number; x: number; y: number; depth: number }[];
  /**
   * The tutorial tip as drawn (GDD-UI-05): the index of the tip shown (null while none is, faded out included), its text, its opacity,
   * the device its words name, the un-grown outline box in level px (null for none) and how many px the drawn outline has grown by on
   * each side (0 to 2, with the pulse), the touch button outlined with it, and the text box on screen in game px. Read from what was drawn.
   */
  tip(): { index: number | null; text: string; alpha: number; device: Device; highlight: { x: number; y: number; w: number; h: number } | null; grow: number; button: string | null; box: { x: number; y: number; w: number; h: number } };
  /** The tips whose thing is done, by tip (GDD-UI-05). */
  tipsDone(): boolean[];
  /** The lines Phaser wraps `text` into with the tip text's style and wrap width (GDD-UI-05), so a playtest can check a tip fits its two lines. */
  wrapTip(text: string): string[];
  /** Whether the placeholder title, controls and dev lines at the top of the level start exist (the tutorial has none, GDD-UI-05). */
  placeholderLines(): boolean;
  /** Whether the veladora is painted in the level (GDD-LIFE-03), and whether the exit's arch is (GDD-WLD-03). Read from what was drawn. */
  veladoraDrawn(): boolean;
  exitDrawn(): boolean;
  /** Steps of invulnerability left after a respawn (GDD-LIFE-02). */
  invulnerable(): number;
  /** Whether Poncho's body is drawn, and how opaque (hidden while waiting to respawn, dim half of the blink). */
  bodyVisible(): boolean;
  bodyAlpha(): number;
  /** Where the body is drawn: feet position, and turn in radians (GDD-LIFE-02 respawn flip). */
  bodyPose(): { x: number; y: number; rotation: number };
  /** Poncho's sprite as passed to Phaser (GDD-ART-04): the sheet frame and its look (read from the image), whether it is mirrored, its displayed size and its bottom edge and middle in game px. */
  ponchoSprite(): { frame: number; look: PonchoLook; flipX: boolean; width: number; height: number; bottom: number; centerX: number };
  /** The clear screen's layers as drawn (GDD-UI-02, GDD-ART-04): the depths of its veil, of Poncho's body and of its lines and menu, and whether the veil is shown. */
  clearLayers(): { veil: number; poncho: number; lines: number; veilShown: boolean };
  /** Each ofrenda as drawn: its id and whether it is drawn as used. Read from what was drawn, not from the game state. */
  ofrendas(): { id: string; x: number; used: boolean }[];
  /** Every sound effect asked for so far, in order (GDD-AUD-02); a hilo note is `hilo:<semitones>`. Browsers keep audio locked until a first gesture. */
  sfx(): string[];
  /** Whether every sound effect file was loaded and decoded into the audio cache. */
  sfxLoaded(): boolean;
  /** Every sound effect handed to the audio system, with the playback rate and the volume it was given (GDD-AUD-02, GDD-AUD-01). */
  sfxPlayed(): { key: string; rate: number; volume: number }[];
  /**
   * Every looping sound the sound manager holds (GDD-BOS-04: the armour's hiss, `sfx-armour`, one for each scene that has not been taken away: the one a scene leaves behind that is not
   * stopped and removed shows up here), read from Phaser's sound object, not from what the scene decided: its key, whether it is playing now, whether it loops and the volume it was given (`currentConfig.volume`, which its `volume` setter writes: the gain node's own value waits for the audio thread to render, which a browser with no sound output may never do).
   * Playing is true from the frame the scene starts it, also while the browser keeps audio locked until a first gesture (GDD-AUD-01). `starts` is how many times Phaser started it (its play event):
   * one for each time the scene wanted it after not wanting it, and no more while it plays.
   */
  sfxLoops(): { key: string; playing: boolean; loop: boolean; volume: number; starts: number }[];
  /** Every vibration handed to the browser so far, in milliseconds (GDD-CTL-03); empty where the platform has no `navigator.vibrate`. */
  vibrations(): number[];
  /** Triangles the HUD was asked to draw as cracking (GDD-LIFE-02): the place in the row and the fill and crack alpha. The pixels themselves are checked by reading the screenshot. */
  hudCracking(): { index: number; fillAlpha: number; crackAlpha: number }[];
  /** The scale the last triangle was drawn at while one life is left, or null when it does not pulse (GDD-LIFE-04). */
  hudPulse(): number | null;
  /**
   * GDD-UI-01, GDD-ART-07: each life's sprite as the HUD last drew it, in the row's order: the life's place, whether it was drawn filled (a
   * life kept) or not (lost, or cracking), and the sprite's top left (game px) and scale (1 at rest). Its dark outline is part of the drawing.
   */
  hudOutlines(): { index: number; filled: boolean; x: number; y: number; scale: number }[];
  /** Freezes the simulation and the animations, the slide stick's demonstration with them, on the current frame, for screenshots and pixel tests. Not the player's pause. */
  pause(on: boolean): void;
  /** The player's pause (GDD-UI-02): whether the level is paused, whether because the phone is upright, and the chosen menu item. */
  playerPause(): PauseState;
  /**
   * The pause screen as drawn: whether it is shown, its title and its prompt line ("Turn your device sideways" upright, in the language in use, empty
   * otherwise), and the pause menu (GDD-UI-02): whether it is shown (not upright), its three items' texts and colours, the item the
   * ">" stands beside and the ">" 's y, both null while the menu is hidden.
   */
  pauseDrawn(): {
    shown: boolean;
    title: string;
    prompt: string;
    promptSize: number;
    /** GDD-ART-07: its panel's top and bottom and its title's capitals' top, as drawn (game px). */
    panel: DrawnPanel;
    menu: { shown: boolean; items: string[]; colors: string[]; chosen: MenuItem | null; markerY: number | null };
  };
  /** The pause menu's rows as laid out now, in game px, for tapping them (GDD-UI-02). */
  pauseMenu(): MenuRow[];
  /**
   * The title screen as drawn (GDD-UI-02): whether it is shown (not while its settings screen covers it), its two title lines, its
   * prompt and size, whether Poncho is drawn on it and where his feet and the right edge of his frame are (game px), and the title menu: whether it
   * is shown (not upright), its three items' texts and colours (four, "Continue" first, while a run is saved), the item the ">" stands beside and the ">" 's y, both null while the menu is hidden.
   */
  titleDrawn(): {
    shown: boolean;
    title: string;
    subtitle: string;
    prompt: string;
    promptSize: number;
    ponchoShown: boolean;
    ponchoBottom: number;
    ponchoRight: number;
    menu: { shown: boolean; items: string[]; colors: string[]; chosen: TitleItem | null; markerY: number | null };
  };
  /** The title menu's rows as laid out now, in game px, for tapping them (GDD-UI-02). */
  titleMenu(): MenuRow<TitleItem>[];
  /**
   * GDD-UI-06: the player chip and the player screen as drawn (null with the switch off): the chip's shown state, text, whether it is chosen,
   * its box in game px (null while hidden); the screen's shown state, title line, rows
   * (label, the hero's name as value, null for the others, colour), chosen row, the no-server line and whether it is shown, and the prompt
   * upright. The rows are empty and `chosen` null while the screen is hidden or upright.
   */
  playerDrawn(): PlayerDrawn | null;
  /** GDD-CHAIN-02: dev/test hook to swap the built-in fake wallet signer, simulate cancel/failure, or reset to default (`null`). */
  setWalletSigner(signer: WalletSigner | `0x${string}` | null): void;
  /** GDD-PRG-02: the saved run as this scene knows it (the storage's, or this visit's where storage is refused), or null. */
  savedRun(): SavedRun | null;
  /** GDD-UI-02: the run's clock in steps (counts the steps in play and in respawn waits, not the pause or title screens). */
  clock(): number;
  /**
   * The settings screen as drawn (GDD-UI-02): whether it is shown, its title and its prompt line ("Turn your device sideways"
   * upright, empty otherwise), the menu it was opened from, its rows (the label, the bars drawn filled for a volume row, the language
   * name for the Language row, the step's name for the Button opacity, Layout, Movement and Screen shake rows, null for Back, and the colour; for those five rows also the x of the name, in game px) and the row
   * the chosen look is on. The rows are empty and `chosen` null while it is hidden or upright.
   */
  settingsDrawn(): {
    shown: boolean;
    title: string;
    prompt: string;
    from: 'pause' | 'title' | null;
    rows: {
      item: SettingsRow;
      label: string;
      value: number | string | null;
      color: string;
      valueX?: number;
      /** The Movement row only: its value text's own middle y, in game px like `valueX`. */
      valueY?: number;
    }[];
    chosen: SettingsRow | null;
  };
  /** The settings screen's rows shown now, each at its shown place in game px, for tapping them: a row scrolled out of the list is not there (GDD-UI-02). */
  settingsMenu(): SettingsMenuRow[];
  /**
   * The settings list's scroll as drawn (GDD-UI-02, "Scrolling"): the index in `SETTINGS_ROWS` of the first row shown (0 while the screen is
   * closed), how many rows fit, the arrows drawn now (up first), each with its triangle's box and the box a tap on it is read in, in game px,
   * and the rows whose name is drawn. `arrows` is empty while the screen is hidden or upright, or when all the rows fit.
   */
  settingsScroll(): { first: number; fit: number; arrows: ScrollArrow[]; labels: SettingsRow[] };
  /** The volumes, the language, the Button opacity, the Layout, the Movement and the Screen shake in use now (GDD-UI-02, GDD-AUD-01, GDD-CTL-03). */
  settings(): Settings;
  /** Whether the tutorial 0-1 has been started, in the browser's save or in this visit (GDD-UI-02, GDD-PRG-02). */
  tutorialPlayed(): boolean;
  /**
   * While paused, runs exactly `n` simulation steps, with no input unless given, so a frame can be reached without timing luck. It calls the
   * step directly, so the hit-stop (`hitStop`, GDD-BOS-01) never holds it: a test that steps by hand keeps its counts. It moves the screen
   * shake (`shake`) on like any step.
   */
  step(n: number, input?: PlayerInput): void;
  /**
   * GDD-BOS-01: while paused, runs `n` ticks of the game's own loop with no input: a tick in a hit-stop is held (no step runs), as a frame of the loop holds it, and a hit
   * on a boss starts the hold. It draws nothing: `drawAt` draws what a frame between the ticks would, so a frame inside a hold is reached without timing luck (L-042).
   */
  tick(n: number): void;
  /**
   * GDD-UI-04: while paused, draws the moving things and the camera `alpha` of the way from the step before to the last one, as a frame
   * between two steps does. The next frame draws the paused game at the last step again, so read what it drew in the same call.
   */
  drawAt(alpha: number): void;
  /**
   * GDD-BOS-01: the hit-stop of the real loop: `left`, the steps still to hold after a hit on a boss (0 when none), and `held`, how many
   * loop ticks have been held since the page loaded (each a step that did not run). `step()` never holds, so only the game's own frames count.
   */
  hitStop(): { left: number; held: number };
  /**
   * GDD-BOS-01: the screen shake running (null when none): its `px` and steps `age` (0 on the frame of the step that started it), whether it
   * `dying` away, its `size` in px now and the `offset` it is drawn at now (positive: the world drawn down; 0 with the Screen shake row
   * Off). It moves on with each step that runs, including a step made by `step()`, never with a held tick or a pause.
   */
  shake(): { px: number; age: number; dying: boolean; size: number; offset: number } | null;
  /**
   * The camera's y scroll as last set, in game px: the camera's y as drawn (`camera().scrollY`, GDD-UI-04: 0 in a one-screen level) minus the
   * shake's `offset` (0 when none runs); everything with a scroll factor of 0 does not move with it.
   */
  cameraScrollY(): number;
  /**
   * GDD-BOS-01: how far each object of the far backdrop is drawn from where it rests, in game px: all the shake's offset (the whole picture
   * shakes), plus in a tall level its layer's share of the camera's rise (GDD-ART-06: 0 for the sky, the sun and the clouds).
   */
  backdropShifts(): number[];
  /** The touch buttons: whether shown (touch devices only), where they are, and which are drawn pressed, the Button opacity step and the outline alphas drawn (GDD-CTL-03). */
  touch(): TouchDebug;
  /** Where each moving platform is: the left end of its top surface and its width (GDD-WLD-05). */
  platforms(): { x: number; y: number; w: number }[];
  /** Where each moving block is: its top left corner and size (GDD-WLD-05). */
  blocks(): { x: number; y: number; w: number; h: number }[];
  /**
   * GDD-WLD-15: each cart, in the order of the level's rails, read from the run, with its phase ('waiting', 'rolling', 'stopped', 'falling'
   * or 'gone'). On its rail: its floor's left end and width (the cart's) and the floor's top under the cart's middle (8 px over the rail's
   * ground there; the floor follows the rail, so on a slope it is that much higher or lower under a Poncho standing off the middle). Falling
   * from a broken end: its box's left end, top, width and height (`h`). Gone: its phase only, no place. On its rail it also gives the `angle`
   * in degrees it was last drawn at (`cartPose`; positive clockwise on the screen: -45 with its right side up, 0 on level rail). GDD-ART-06:
   * `look`, the look it was last drawn with, read back from its back and front images ('standing' with its chock, 'rolling0' or
   * 'rolling1'; left out when it is not drawn, gone), and `layers`, the depths of its back and front images (Poncho is drawn at 3).
   * GDD-BOS-04: a gone cart is `{ phase: 'gone' }` alone, but the scoring cart a hit holds (through the hit-stop, until the next step): `held` true and its
   * drawn box (`x`, `y`, `w`, `h`, from its back image's corners), `flip` (whether it is mirrored), `look` and `layers`; and the cart the hoist is lowering (the last 30
   * steps of its 180): `hoist` true and the same, its look 'stopped' (no chock in the air), and `empty`, its count of steps from the run. GDD-BOS-01: on its rail or falling, also
   * `m`, its place along its rail in the run, and `at`, where its back image was last drawn (read back from the image, L-010): the hit-stop draws it at the hit's step.
   */
  carts(): { x?: number; y?: number; w?: number; h?: number; angle?: number; phase: string; held?: boolean; hoist?: boolean; flip?: boolean; look?: CartLook; layers?: { back: number; front: number }; empty?: number; m?: number; at?: { x: number; y: number } }[];
  /**
   * GDD-BOS-04, "The return": each rail's hoist as drawn, read back from its images (L-010), null for one that is hidden. `sling`: the sling's box (a cart coming down
   * hangs from it); `chain`: the chain's visible part, its box from the image's corners across and its bottom corner (`y1`, the hook's top) and the rows its crop holds (`y0` that much
   * higher: the part above the tie beam is cut off), for a cart coming down or for an empty sling rising; `depth` the image's. Empty rails: none in a level without her.
   */
  hoistDrawn(): { chain: { x0: number; x1: number; y0: number; y1: number; depth: number } | null; sling: { x0: number; x1: number; y0: number; y1: number; depth: number } | null }[];
  /**
   * GDD-WLD-15, GDD-ART-06: the railway as drawn, counted from its images (`railLook`): `tiles`, the rail tiles (a broken end counts as
   * one); `trestleBents`, the bents' tops (a bent's legs are not counted again); `buffers`; `posts`, the warning posts; `brokenEnds`, the
   * rail tiles drawn as a broken end. Made once at the level's start, so the same all through it.
   */
  rails(): { tiles: number; trestleBents: number; buffers: number; posts: number; brokenEnds: number };
  /**
   * The crumbling tiles and their state, read from the run (GDD-WLD-05), and how each was last drawn, read from what was drawn: `look`,
   * 'ledge' where it is World 3's rock ledge image (GDD-ART-06, in a Sierra level) or 'placeholder' for the sandy tile; `x`, the drawn
   * tile's left edge in game px (its column's edge, 1 px either side while it shakes in its warning); `frame`, 0 at rest and 1 in its pale
   * flash; `visible`, false once it is gone. Read after the frame that drew the state (a step's state is drawn in the frame after it).
   */
  crumbles(): { col: number; row: number; phase: string; steps: number; look: 'ledge' | 'crumble'; x: number; frame: number; visible: boolean }[];
  /**
   * GDD-WLD-10, GDD-WLD-11: the awnings, cordeles and rollos as drawn (each awning's sag and lift in px and whether it is drawn torn apart;
   * each rollo's bundle frame, null once strung, and its line tiles), and from the run: Poncho's held rebounds in a row, the torn awnings
   * gone, each rollo's steps of growth (null while rolled up) and the latest rebound.
   */
  market(): MarketDrawn & { chain: number; gone: boolean[]; unrolled: (number | null)[]; bounce: { awning: number; tier: number; at: number } | null };
  /** GDD-WLD-24, GDD-WLD-25: what the last draw showed of the cenote's things, or null in a level without any. */
  cenote(): CenoteDrawn | null;
  /** GDD-WLD-05, GDD-ENM-05, GDD-WLD-20: what the last draw showed of World 4's river, its Tejedoras' threads and its rising air, or null in a level without any. */
  selva(): SelvaDrawn | null;
  /** GDD-BOS-05: Balam in the run and what the last draw showed of him, both null in a level without him. */
  balam(): BalamState | null;
  balamDrawn(): BalamDrawn | null;
  /** Test hook: Balam at the start of phase `hits + 1` (`balamStart`), with `more` of his state on top. Nothing in a level without him. */
  setBalam(hits: number, more?: Partial<BalamState>): void;
  /** GDD-BOS-06: La Ronca in the run and what the last draw showed of her and her arena, both null in a level without her. */
  ronca(): RoncaState | null;
  roncaDrawn(): RoncaDrawn | null;
  /** Test hook: La Ronca at the start of phase `hits + 1` (`roncaStart`), with `more` of her state on top. Nothing in a level without her. */
  setRonca(hits: number, more?: Partial<RoncaState>): void;
  /** Where Poncho would respawn now (GDD-LIFE-02). */
  checkpoint(): { x: number; y: number };
  /** The power-up state (GDD-PWR-01), and the taco pickups the scene painted in the level (GDD-PWR-02). */
  power(): Power;
  tacosDrawn(): number;
  /**
   * GDD-WLD-04: the hilos collected (saved ones included) and the level's total, read from the run, and the pickups the scene painted
   * in the level: `drawn` at full strength, `faded` the ones saved in an earlier run (GDD-PRG-02), at `HILO.savedAlpha`.
   */
  hilos(): { taken: number; total: number; drawn: number; faded: number };
  /** GDD-PRG-02: the progress the scene holds for the levels, as saved at each level clear (and read when the scene was made). */
  progress(): Record<string, LevelProgress>;
  /** GDD-UI-01: the hilo counter as drawn: its text, the right edge and top of the text's capitals, and the middle x of the spool icon. */
  hudHilos(): { text: string; right: number; top: number; iconX: number };
  /** Whether the taco in Poncho's hand and the power-up icon on the HUD are drawn. Read from what was drawn. */
  heldTacoVisible(): boolean;
  /**
   * GDD-ART-04: what Poncho holds as drawn (the held image's look, its middle, game px, and its opacity, or null while it is hidden), and the effects
   * drawn at his mouth (the spit's flame, the crumbs of a bite), read from the images.
   */
  heldDrawn(): { look: HeldLook; x: number; y: number; alpha: number } | null;
  fxDrawn(): { look: FxLook; x: number; y: number }[];
  /**
   * Each piñata as drawn: whether it is drawn open (GDD-PWR-05). And the walking tacos and the chiles as drawn: where their feet are
   * (GDD-PWR-02), and the middle of their frame, read from the image (GDD-ART-04).
   */
  pinatasDrawn(): boolean[];
  /**
   * GDD-ART-01: all five shared gameplay prop sprite sheets as drawn (frames, look names, visibility, alpha, positions), read straight
   * from the Phaser Image objects.
   */
  propsDrawn(): {
    hilos: { frame: number; look: string; visible: boolean; alpha: number; x: number; y: number }[];
    hiloIcon: { frame: number; look: string; x: number; y: number; visible: boolean };
    veladora: { frame: number; look: string; visible: boolean; x: number; y: number } | null;
    ofrendas: { frame: number; look: string; x: number; y: number }[];
    pinatas: { frame: number; look: string; x: number; y: number }[];
    exit: { frame: number; look: string; x: number; y: number } | null;
  };
  /**
   * GDD-ART-01, GDD-WLD-05: all eight PR 2 shared gameplay prop sprite sheets as drawn (frames, look names, visibility, positions),
   * read straight from the Phaser Image objects (L-010).
   */
  props2(): {
    spikes: { frame: number; look: string; x: number; y: number; visible: boolean }[];
    springs: { frame: number; look: string; x: number; y: number; visible: boolean }[];
    platforms: { frame: number; look: string; x: number; y: number; visible: boolean }[][];
    blocks: { frame: number; look: string; x: number; y: number; visible: boolean }[][];
    doors: { frame: number; look: string; x: number; y: number; visible: boolean }[][];
    keys: { frame: number; look: string; x: number; y: number; visible: boolean }[];
    hudKeys: { frame: number; look: string; x: number; y: number; visible: boolean }[];
    fragiles: { frame: number; look: string; x: number; y: number; visible: boolean }[];
    crumbles: { texture: string; frame: number; look: string; x: number; y: number; visible: boolean }[];
  };
  itemsDrawn(): { x: number; y: number; kind: string; frameAt: { x: number; y: number } }[];
  /** Keys Poncho carries, the keys still drawn on the floor, the doors drawn open, and the key icons on the HUD (GDD-WLD-05). Read from what was drawn. */
  keysHeld(): number;
  keysDrawn(): number;
  doorsDrawn(): boolean[];
  hudKeys(): number;
  /** The claw phase in the simulation, what was drawn for it, and the fragile wall tiles the scene painted (GDD-CMB-02, GDD-WLD-05). */
  claw(): 'idle' | 'windup' | 'swing';
  /** How many swings have started since the page loaded (GDD-CMB-02). */
  swings(): number;
  /**
   * What was drawn for the claw (GDD-CMB-02, GDD-ART-04), read from the images: 'windup' while his frame is clawWind, 'swing' while a swipe
   * frame is shown (the swing and the follow-through after it); and the swipe's look, its middle and whether it is mirrored, or null.
   */
  clawDrawn(): 'none' | 'windup' | 'swing';
  swipeDrawn(): { look: SwipeLook; x: number; y: number; flipX: boolean } | null;
  fragilesDrawn(): number;
  hudPowerIcon(): boolean;
  /** The power-up state painted in Poncho's hand and on the HUD, and the fireballs in the simulation and the ones painted (GDD-PWR-03). */
  heldPowerDrawn(): Power;
  hudPowerDrawn(): Power;
  fireballs(): number;
  /** Fireballs spat since the page loaded, and where the ones in flight are (GDD-PWR-03). */
  spits(): number;
  fireballAt(): { x: number; y: number }[];
  fireballsDrawn(): number;
  /**
   * The enemies in the simulation, and where the scene painted the live ones (GDD-ENM-02). `y` is a Zopilote's flight y, a Murciélago's middle on its
   * loop (GDD-ENM-04), else the feet of a walker where it walked to (GDD-MOV-09: it follows slopes), which is its start's y until it moves.
   * `phase` is `enemyPhase`'s. GDD-ENM-04: a Cacomixtle also has its `ride` (its phase, 'waiting', 'telegraph', 'riding' or 'parked', and `t`, the
   * telegraph's step, 1 to 30, else 0), and its `x` and `y` are its cart's middle and floor (the simulation's, not where it was drawn).
   */
  enemies(): { x: number; y: number; alive: boolean; dir: number; phase: string; ride?: { phase: string; t: number } }[];
  /**
   * Where the scene drew the live enemies, read back from what was drawn (L-010): each sprite's x and, for a walker, its bottom (its feet; a
   * flying Paloma's, lifted by its flight and bobbing), for a Zopilote its middle (its flight y) and a Murciélago's (GDD-ENM-04), with the look of the frame it shows and
   * whether it is mirrored (GDD-ENM-02, GDD-ENM-03). `red`: the frame is a telegraph's red one (`teleRed`, the Armadillo's `tuckRed`: the
   * flash is on in this frame). `white`: the sprite is filled plain white, the Armadillo's flash for the claw ringing off its ball, on the step
   * it rang and the next (GDD-ENM-04). An Armadillo's `x` and `y` are its sprite's: ENEMY_ART.dazedBack px back from its middle while it lies dazed, and shifted off a wall
   * and raised off a slope as `enemyPose` keeps its drawing out of them. `rotation` and `depth` are the image's, read back (L-069; a turn in
   * radians, 0 for all but a Cacomixtle on a slope). GDD-ENM-04: a Cacomixtle's `x` and `y` are its image's on its cart's drawn pose
   * (`cacomixtleOnCart`; `red` is its `standRed`), and its entry also has its `rail` (the place in `Level.rails`) and, read back from the cart's two
   * images the same frame, their place, turn and depth: its own depth lies between theirs.
   */
  enemiesDrawn(): {
    x: number;
    y: number;
    kind: EnemyKind;
    look: EnemyLook;
    flip: boolean;
    red: boolean;
    white: boolean;
    rotation: number;
    depth: number;
    rail?: number;
    cart?: { back: { x: number; y: number; rotation: number; depth: number }; front: { x: number; y: number; rotation: number; depth: number } };
  }[];
  /**
   * GDD-ENM-04, GDD-TEC-03: the enemy sheets the scene has as textures, read from its texture manager (each `enemy-<sheet>` key it holds):
   * every level's sheets, and the Armadillo's only in a level that has one.
   */
  enemySheetsLoaded(): Sheet[];
  /**
   * GDD-ENM-02: the defeated enemies' squash, hit and poof frames as drawn, read back from their images: the kind, the look of the frame, its
   * x and its y (a walker's feet for a squash or hit frame, else the frame's middle).
   */
  defeatsDrawn(): { kind: EnemyKind; look: EnemyLook; x: number; y: number }[];
  /**
   * GDD-BOS-02: Don Zopilote in the run, or null in a level without a boss: the middle of his box, the way he faces, his mode, the steps
   * in it, the hits he has taken and where his dive, drop, sweep or climb goes.
   */
  boss(): { x: number; y: number; dir: number; mode: string; age: number; hits: number; tx: number; ty: number } | null;
  /**
   * GDD-BOS-02: Don Zopilote as last drawn, or null when he was not: his sprite's middle, the way it faces (-1 when it is flipped), the frame of
   * his sheet it shows and what that frame draws: its look, the points on its crown, its wings ('raised', 'lowered' or 'tucked'), its flash
   * ('red', 'white' or null for his own brown) and how many dazed dots it has over his head.
   */
  bossDrawn(): { x: number; y: number; dir: number; frame: number; look: BossLook; crown: number; wings: 'raised' | 'lowered' | 'tucked'; flash: 'red' | 'white' | null; dots: number } | null;
  /**
   * GDD-BOS-02: his crown as last drawn once the last hit knocked it off, or null when none was: the bottom middle of the area its sprite
   * covers (the y it stands on, 224 when it rests on the floor) and whether it shows the tilted frame (the one it spins through in the air).
   */
  bossCrownDrawn(): { x: number; y: number; tilted: boolean } | null;
  /** GDD-BOS-02: his cactus fruit in the run (the middle x, the bottom y, lying or falling), and the ones drawn last frame. */
  fruit(): { x: number; y: number; landed: boolean }[];
  fruitDrawn(): { x: number; y: number; landed: boolean }[];
  /** GDD-BOS-02: the arena's rocks in the run (the middle x, the bottom y, 'rest', 'flying' or 'gone'), and where the ones drawn last frame are. */
  rocks(): { x: number; y: number; mode: string }[];
  rocksDrawn(): { x: number; y: number }[];
  /**
   * GDD-UI-01: the boss bar as drawn: whether its name is shown, the name and its middle's y (game px), how many pips were drawn filled
   * and how many dark with a dimmed edge (a hit taken), and the pips' top.
   */
  bossBar(): { shown: boolean; name: string; nameY: number; pips: number; outlines: number; pipTop: number };
  /** Test hook: Don Zopilote at the start of phase `hits + 1` (`bossStart`), with no fruit, as after a lost life. Nothing in a level without a boss. */
  setBoss(hits: number): void;
  /**
   * GDD-BOS-03: La Estrella in the run, or null in a level without her: the middle of her box across, its bottom, her mode, the steps in
   * it, the hits she has taken, where her drop, bounce, rise or yank goes (in a hang, the x she sways about) and whether she has torn the
   * middle awning away in this fight (`tore`, phase 3's first drop).
   */
  estrella(): { x: number; y: number; mode: string; age: number; hits: number; tx: number; ty: number; tore: boolean } | null;
  /**
   * GDD-BOS-03: La Estrella as last drawn, or null when she was not, read back from her images: her middle (shaken 2 px in her telegraph),
   * the frame of her sheet and what it shows (its look, the hits it shows, the cones left, the flash), whether it is mirrored, the trolley's
   * middle, cable row and frame, the rope's drawn length in px (0 while it is not shown, null once it snapped), width (null while not shown), x and top,
   * her frame's and the trolley's drawn sizes, and the cable's drawn edges.
   */
  estrellaDrawn(): { x: number; y: number; frame: number; look: string; hits: number; cones: number; flash: 'red' | 'white' | null; flipX: boolean; trolleyX: number; trolleyFrame: number; trolleyCableY: number; rope: number | null; ropeX: number | null; ropeTop: number | null; ropeWidth: number | null; size: { w: number; h: number }; trolleySize: { w: number; h: number }; cable: { x0: number; y0: number; x1: number; y1: number } } | null;
  /** GDD-BOS-03: her tejocotes in the run (the middle x, the bottom y, steps before it comes out), and the images drawn last frame (the drawn box's left, top, width and height, the frame of the calyx). */
  tejocotes(): { x: number; y: number; wait: number }[];
  tejocotesDrawn(): { x: number; y: number; w: number; h: number; frame: number }[];
  /** Test hook: La Estrella at the start of phase `hits + 1` (`estrellaStart`), with no tejocotes, as after a lost life. Nothing in a level without her. */
  setEstrella(hits: number): void;
  /**
   * GDD-BOS-04: La Catorce in the run, or null in a level without her: the middle of her box across, her mode, the steps in it, the hits she
   * has taken, the way she faces (-1 left, 1 right), whether her armour holds, and the state of each home tile ('idle', 'warning' or 'gone').
   */
  catorce(): { x: number; mode: string; age: number; hits: number; dir: number; armoured: boolean; home: string[] } | null;
  /**
   * GDD-BOS-04: La Catorce as last drawn, or null when she was not, read back from her images (`lookInfo` of the frame drawn): her body's box
   * (the sprite's drawn corners, `CATORCE_ART.boxX` in from each side and `boxY` down from its top: 64 x 32), the look of her frame, whether
   * it faces left, the lamps it shows lit (0 defeated), its flash ('red' or 'white' by the look, else null), and the plume's drawn box and
   * frame (null when not shown).
   */
  catorceDrawn(): { body: { x0: number; x1: number; y0: number; y1: number }; look: string; left: boolean; lamps: number; flash: 'red' | 'white' | null; plume: { x0: number; x1: number; y0: number; y1: number; frame: number } | null; rock: number } | null;
  /**
   * GDD-BOS-04: her plate "14" as last drawn once she is defeated, or null when none was (not defeated, or a level without her), read back from its image (L-010): its
   * bottom middle `x`, `y`, its drawn box `x0`, `x1`, `y0`, `y1` (its 12 x 12 px cell, whichever frame), the name of
   * its frame (`plate0` level, `plate1` tilted) and its `depth` (3.15: in front of her, 3, and of the burst's pieces, 3.1; under the impact star, 3.25).
   */
  catorcePlateDrawn(): { x: number; y: number; x0: number; x1: number; y0: number; y1: number; look: string; depth: number } | null;
  /**
   * GDD-BOS-04: La Catorce's tells as last drawn, or null in a level without her, read back from the images (the visible ones only): the
   * particles (`kind` 'ring', 'puff', 'brake', 'dust', 'shoe', 'mote', 'grit', 'impact', 'plank', 'nail', 'coal', 'shard' or 'half', the frame's name in `look`, the
   * image's x and y, its drawn box `x0`, `x1`, `y0`, `y1` (what an origin changes and `y` does not), its `depth`, whether it is mirrored), la purga's
   * drawn box (from the image's corners) with its frame and whether it is mirrored, the sparks under her wheels (x, y, frame, mirrored) and the
   * white studs' drawn box and whether it is mirrored; null for la purga and the studs when not shown. `catorceDrawn().rock` is how far her body was drawn from its box (rock, px across).
   * And the shed's floor, as drawn: the two wheel stops (the frame's name, `stop` or `stopBroken`, and the image's bottom middle), the two pairs of pale
   * sleepers (the bottom middle of each), and the low rail's images: how many, each buffer's left edge and whether it is mirrored, and the rails' top y (NaN if they differ).
   */
  catorceFxDrawn(): { particles: { kind: string; look: string; x: number; y: number; x0: number; x1: number; y0: number; y1: number; depth: number; flip: boolean }[]; purga: { x0: number; x1: number; y0: number; y1: number; look: string; flip: boolean } | null; sparks: { x: number; y: number; look: string; flip: boolean }[]; studs: { x0: number; x1: number; y0: number; y1: number; flip: boolean } | null; stops: { look: string; x: number; y: number }[]; sleepers: { x: number; y: number }[]; floor: { rails: number; buffers: { x: number; flip: boolean }[]; y: number } } | null;
  /**
   * GDD-BOS-04: La Catorce's home tiles as last drawn, read from what was drawn (as `crumbles`): their state at that draw, `look` ('ledge' or
   * 'placeholder'), `x` the drawn tile's left edge (its column's edge, 1 px either side while it shakes in its warning), `frame` (1 in its
   * pale flash) and `visible` (false once it is gone). Empty in a level without her.
   */
  homeDrawn(): { col: number; row: number; phase: string; steps: number; look: 'ledge' | 'placeholder'; x: number; frame: number; visible: boolean }[];
  /** Test hook: La Catorce at the start of phase `hits + 1` (`catorceStart`), as after a lost life, her wheel stops as the next step would have them (no shake). Nothing in a level without her. */
  setCatorce(hits: number): void;
  /**
   * Test hook: the cart of rail `i` in `phase` ('waiting' or 'rolling') at `m` px along its rail, as boarded or just back; Poncho is not put in it. Also 'gone', with
   * `empty` its count of steps (GDD-BOS-04: 150 to 179 is the hoist): `{ phase, m, empty }` on the cart, left out when not given.
   */
  setCart(i: number, phase: 'waiting' | 'rolling' | 'gone', m: number, empty?: number): void;
  /**
   * GDD-WLD-19: each liana, in the level's order: its `anchor` and `length`, its state in the run (`phase`, and `k`, `dir`, `s` where the
   * state has them), `grip` the grip's middle where the simulation has it this step (`gripAt`), and `drawn` the vine and the grip as last
   * drawn, read back from their images (L-010), not worked out again: the grip image's middle (`getCenter`, its origin applied), the vine
   * image's rotation in radians (Phaser's, clockwise on screen: negative with the grip right of the anchor), `vineTop` and `vineEnd` the middle
   * of the vine image's top and bottom edges (`getTopCenter`, `getBottomCenter`: its origin, drawn size and rotation applied; the top is where
   * it hangs from, the end where its grip is drawn), both images' depths, whether each is visible and each one's drawn size in game px.
   * Between steps the images are drawn between the two steps' grips (`drawAt`), so `drawn.grip` and `grip` agree only right after a step.
   * Empty without lianas.
   */
  lianas(): { anchor: { x: number; y: number }; length: number; phase: 'free' | 'held' | 'settling'; k?: number; dir?: 1 | -1; s?: number; grip: { x: number; y: number }; drawn: { grip: { x: number; y: number }; rotation: number; vineTop: { x: number; y: number }; vineEnd: { x: number; y: number }; vineDepth: number; gripDepth: number; vineVisible: boolean; gripVisible: boolean; vineSize: { w: number; h: number }; gripSize: { w: number; h: number } } }[];
  /**
   * GDD-WLD-19, GDD-TEC-03: which of the liana's two textures (`selva:liana-vine`, `selva:liana-grip`) the game's texture manager holds. It is
   * shared by every scene of the page and keeps what a scene loaded: both once a level with lianas has loaded in this page, none in a page
   * that opened only levels without.
   */
  lianaTexturesLoaded(): string[];
  /**
   * Test hook: Poncho hanging on liana `i` (`hang`), held at step `k` of its swing to the side `dir`, put in the air and facing `dir`, with jump
   * not held. A different liana he hangs from settles, as after a hit. The next step goes on from there. Like `teleport` only in the drawing:
   * he is drawn there at once, not slid from where he was; the camera follows him, with no cut. Spoils the record (GDD-TEC-09).
   */
  hangOn(i: number, k: number, dir: 1 | -1): void;
  /**
   * Test hook: puts the game's own next frames `fraction` of a step (0 to below 1; any other value throws) after the last step
   * (`FixedStepper.setRemainder`), so they are drawn that far between two steps while the frames last a whole number of steps, as headless
   * Chromium's 60 Hz frames do, or longer than the 5-step cap. A shift of the frames' clock would not do it: a frame
   * longer than the 5-step cap adds exactly 5 steps and loses the shift, so on a slow machine every frame stays at the step itself (L-042). It
   * runs no step and changes nothing in the run, so the record (GDD-TEC-09: the steps and the input each one read) is not spoiled; only the
   * real time at which the next step comes moves.
   */
  setStepRemainder(fraction: number): void;
  /** GDD-MOV-07, GDD-ART-04: whether a wingsuit glide frame (`glide0`..`glide2`) is drawn on Poncho. Read from what was drawn. */
  glideDrawn(): boolean;
  /** GDD-MOV-08: the side the claw marks are drawn on while sliding down a wall (-1 left, 1 right), or 0. Read from what was drawn. */
  clingDrawn(): -1 | 0 | 1;
  /** Test hook: puts Poncho in a power-up state without playing for it. */
  setPower(power: Power): void;
  /** GDD-PWR-04: the steps of the Chile Fantasma left after the last step (`run.fantasma`): 0 when it is not running. */
  fantasma(): number;
  /** Test hook: sets the steps of the Chile Fantasma left, as if it had been eaten (the glow is drawn at once). */
  setFantasma(steps: number): void;
  /**
   * GDD-PWR-04: his glow as drawn last frame, read back from the images: `look` bright, dim, or null when none is drawn; `colour` the tint
   * the copies of his body carry as '#RRGGBB' (null when none is drawn); `copies` the four copies of his body (position, frame in the 'poncho'
   * sheet, visible, mirrored, alpha); `fx` the sparkles, flames and streaks drawn round him (the glow sheet's look, position, alpha).
   */
  glowDrawn(): { look: 'bright' | 'dim' | null; colour: string | null; copies: { x: number; y: number; frame: number; visible: boolean; flipX: boolean; alpha: number }[]; fx: { look: string; x: number; y: number; alpha: number }[] };
}

declare global {
  interface Window {
    __PONCHO__?: PonchoDebug;
  }
}

/** GDD-UI-02: how a scene is made. `entry` is the level it draws; `direct` skips the title (the next level, played at once); `title` replaces the opening title. */
interface PlayOptions {
  readonly entry: LevelEntry;
  readonly direct?: boolean;
  readonly title?: TitleState;
  /** GDD-PRG-02: the saved run to resume, in `entry`'s level: the run starts at its ofrenda by the restart flip. */
  readonly resume?: SavedRun;
  /** GDD-LIFE-05: the lives the run starts with (carried from the level before in the same world, or World 1's saved lives); left out, all seven. */
  readonly lives?: number | undefined;
  /** GDD-LIFE-05: the run is the restart after the last life, lost in another level of the world: Poncho flips in at the level start. */
  readonly restart?: boolean;
  /** GDD-PRG-02: a level replayed from the world map, which leaves the current game alone. */
  readonly replay?: boolean;
}

/** Scenes made so far: the first is 'play', the others need keys of their own, since a removed scene's key is free only after the frame. */
let scenesMade = 0;

/** GDD-PRG-02: set once the tutorial starts in this visit, so it holds where the browser refuses storage. */
let playedThisVisit = false;

/** GDD-UI-02, GDD-PRG-02: the volumes and the language last set in this visit, so a new scene (the next level, a title over another level) keeps them where the browser refuses storage. */
let settingsThisVisit: Settings | null = null;

/** GDD-PRG-02: the progress saved in this visit, so a new scene (Retry, the next level, a title over another level) has it where the browser refuses storage. */
let progressThisVisit: Readonly<Record<string, LevelProgress>> = {};

/** GDD-PRG-02: the saved run as last set in this visit (undefined: not set yet, null: dropped), so a new scene has it where the browser refuses storage. It wins over the storage's. */
let runThisVisit: SavedRun | null | undefined;

/** GDD-LIFE-05, GDD-PRG-02: the lives saved per world as last set in this visit, so a new scene has them where the browser refuses storage. They win over the storage's. */
let worldLivesThisVisit: Readonly<Record<string, number>> = {};

/** GDD-UI-02, GDD-PRG-02: the level each world's run has reached as last set in this visit, so a new scene has it where the browser refuses storage. It wins over the storage's. */
let worldAtThisVisit: Readonly<Record<string, string>> = {};

/** An image's drawn box, from its corners (L-010: what was drawn, not what was asked). */
const drawnBox = (image: Phaser.GameObjects.Image) => {
  const [topLeft, bottomRight] = [image.getTopLeft(), image.getBottomRight()];
  return { x0: topLeft.x, x1: bottomRight.x, y0: topLeft.y, y1: bottomRight.y };
};

/**
 * The box an image shows, its crop applied: the frame's box (`drawnBox`) for an image that is not cropped; for a cropped one, the crop's columns and rows (its `x`,
 * `y`, `width` and `height`, in the frame's own art px, over `ART_SCALE`) from the frame's top left, so a crop of the wrong rows or columns reads as such. Read back from
 * the image (L-010): Phaser keeps the crop it holds unlisted in its types. Neither of the cropped images (the hoist's chain, an empty sling) is flipped upright.
 */
const croppedBox = (image: Phaser.GameObjects.Image) => {
  const box = drawnBox(image);
  if (!image.isCropped) return box;
  const crop: unknown = Reflect.get(image, '_crop');
  const read = (key: 'x' | 'y' | 'width' | 'height') => (typeof crop === 'object' && crop !== null ? Number(Reflect.get(crop, key)) : 0) / ART_SCALE; // a cropped image holds all four
  return { x0: box.x0 + read('x'), x1: box.x0 + read('x') + read('width'), y0: box.y0 + read('y'), y1: box.y0 + read('y') + read('height') };
};

/** GDD-PRG-02, GDD-TEC-10: device time in ms when each world's guest run was last saved in this visit, for storage refusal fallback. */
let worldSavedAtThisVisit: Readonly<Record<string, number>> = {};

/** Returns `window.localStorage` or null if the browser refuses access. */
function safeStorage(): SaveStorage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** GDD-PRG-02: current guest progress slot (localStorage merged with this visit's guest fallback globals). */
function guestVisitSlot(): WalletSlot {
  let raw: string | null = null;
  try {
    raw = safeStorage()?.getItem(SAVE_KEY) ?? null;
  } catch {
    // storage refused
  }
  const save = readSave(raw, 'en', SAVED_LEVELS, SAVED_OFRENDAS, SAVED_WORLDS, SAVED_WORLD_LEVELS);
  return {
    tutorialPlayed: save.tutorialPlayed || playedThisVisit,
    worldLives: { ...save.worldLives, ...worldLivesThisVisit },
    worldAt: { ...save.worldAt, ...worldAtThisVisit },
    worldSavedAt: { ...save.worldSavedAt, ...worldSavedAtThisVisit },
    levels: mergeLevels(save.levels, progressThisVisit),
    run: runThisVisit === undefined ? save.run : runThisVisit,
  };
}

/**
 * GDD-UI-02, GDD-PRG-02, GDD-LIFE-05: how the game opens: on the title over the level "Start" plays, with the lives it gives (`startLevel`:
 * the address, else the saved game: whether the tutorial was started, which levels are cleared, World 1's lives). Where the browser refuses
 * storage nothing is saved yet.
 */
function opening(): PlayOptions {
  let save = DEFAULT_SAVE;
  try {
    save = readSave(window.localStorage.getItem(SAVE_KEY), 'en', SAVED_LEVELS, SAVED_OFRENDAS, SAVED_WORLDS, SAVED_WORLD_LEVELS);
  } catch {
    // storage refused
  }
  return startLevel(window.location.search, save);
}

/** GDD-PRG-02: the progress in use: the signed-in wallet's (GDD-CHAIN-02), else the guest's. */
function activeSlot(): WalletSlot {
  if (CHAIN_FEATURES) {
    const session = walletSession();
    if (session.status === 'wallet') return readWalletSlotCached(session.wallet, safeStorage(), SAVED_LEVELS, SAVED_OFRENDAS, SAVED_WORLDS, SAVED_WORLD_LEVELS);
  }
  return guestVisitSlot();
}

/** GDD-CHAIN-02: which progress `activeSlot` gives now; it changes as a wallet signs in or out and as the server's save is merged in. */
function slotStamp(): string {
  if (!CHAIN_FEATURES) return '';
  const session = walletSession();
  return `${session.status === 'wallet' ? session.wallet : ''} ${walletSaveRevision()}`;
}

/** `from` is removed and `to`, with a key of its own, takes its place and starts. */
function swapScene(from: Phaser.Scene, to: Phaser.Scene): void {
  const scenes = from.game.scene;
  scenes.remove(from.scene.key);
  scenes.add(to.sys.settings.key, to, true);
}

/** GDD-UI-07: the world map, open on the level `on` or, with null, where the current game stands. Its "Back" is the title over the level "Start" plays. */
const mapScene = (language: Settings['language'], on: string | null): MapScene =>
  new MapScene({
    save: activeSlot,
    stamp: slotStamp,
    language,
    on,
    play: (from, pick) => swapScene(from, new PlayScene({ ...pick, direct: true })),
    back: (from, held) => {
      const slot = activeSlot();
      swapScene(from, new PlayScene({ ...startLevel(window.location.search, slot), title: titleAfterMap(held, slot.run !== null) }));
    },
  });

export class PlayScene extends Phaser.Scene {
  private readonly stepper = new FixedStepper();
  // GDD-UI-02: the level played, 0-1, 1-1, 1-2, 1-3, the boss arena 1-4 or a test level. GDD-MOV-06: Poncho collides with its tile grid.
  // The spawn stands on the floor, so its y is the floor level.
  private readonly entry: LevelEntry;
  /** GDD-PRG-01: with the abilities the saved progress unlocks added in `create`, once the progress is read. */
  private level: Level;
  private readonly world: TileGrid;
  private readonly floorY: number;
  private run: RunState;
  private prevPlayer: PlayerState;
  private ticks = 0;
  /** GDD-TEC-09: the record of the run being played; null with the switch off (GDD-CHAIN-01). */
  private recorder: RunRecorder | null = null;
  /**
   * GDD-TEC-09: the abilities `this.level` was built with in `create`. A record's header takes these, not the progress now: a clear later
   * in the same scene (2-4's) changes the progress but not the level the run is played on.
   */
  private unlocked: SceneStart['abilities'] = {};
  /** The step count when the run's phase last changed (`PonchoDebug.phaseSince`). */
  private phaseSince = 0;
  private peak = 0;
  private lastPeak = 0;
  /** GDD-UI-01: the HUD's top left in one container, which `placeHud` keeps clear of a notch: a sprite pair for each life, over them the crack lines' graphics, the power-up icon and the keys. */
  private hud!: Phaser.GameObjects.Container;
  private hudGfx!: Phaser.GameObjects.Graphics;
  /** GDD-ART-07: each life's lost sprite, and the kept one over it. */
  private lifeImages: { lost: Phaser.GameObjects.Image; kept: Phaser.GameObjects.Image }[] = [];
  private hudFilled = 0;
  /** GDD-LIFE-04: the scale the last triangle was drawn at, or null, and the step its pulse started on. */
  private pulseDrawn: number | null = null;
  private pulseStart: number | null = null;
  private platformImages: Phaser.GameObjects.Image[][] = [];
  /** GDD-WLD-10, GDD-WLD-11: the awnings, cordeles and rollos, in a level that has any. */
  private market: MarketThings | null = null;
  /** GDD-WLD-24, GDD-WLD-25: the cenote's water and crusts, in a level that has any. */
  private cenote: CenoteThings | null = null;
  /** GDD-WLD-05, GDD-ENM-05, GDD-WLD-20: World 4's river, its Tejedoras' threads and its rising air, in a level that has any. */
  private selva: SelvaThings | null = null;
  /** GDD-BOS-05: Balam and his sanctuary, in the level that has him. */
  private balam: BalamThings | null = null;
  /** GDD-BOS-06: La Ronca, her water and her arena, in the level that has her. */
  private ronca: RoncaThings | null = null;
  private blockImages: Phaser.GameObjects.Image[][] = [];
  /**
   * GDD-WLD-15, GDD-ART-06: the railway's images (`railLook`, made once: rails do not move), each cart's back layer behind Poncho and its
   * front layer in front of him, and the carts on the step before.
   */
  private railImages: Phaser.GameObjects.Image[] = [];
  private cartBackImages: Phaser.GameObjects.Image[] = [];
  private cartFrontImages: Phaser.GameObjects.Image[] = [];
  /** GDD-ART-06: the look of each cart on its last rolling step, which it keeps while stopped or falling (`cartLook`). */
  private cartLast: CartLook[] = [];
  private prevCarts: readonly CartState[] = [];
  /** GDD-WLD-19: each liana's vine (turned about its anchor) and grip, and the lianas on the step before. */
  private lianaVineImages: Phaser.GameObjects.TileSprite[] = [];
  private lianaGripImages: Phaser.GameObjects.Image[] = [];
  private prevLianas: readonly LianaState[] = [];
  /**
   * GDD-BOS-04: the scoring cart held through the hit-stop (`heldCart`, set by the step it scores on, null again on the next step): its rail and its touch
   * box. The run has it gone by then, so `renderCarts` draws it from here, in its last rolling look, under the impact star.
   */
  private catorceHeld: { rail: number; box: Box } | null = null;
  /** GDD-WLD-15: the angle each cart on its rail was last drawn at, in degrees (`cartPose`), for the debug `carts()`. */
  private cartAngles: number[] = [];
  /** GDD-BOS-04: whether each cart was last drawn as the held one (`catorceHeld`), for the debug `carts()`. */
  private cartHeldDrawn: boolean[] = [];
  /** GDD-BOS-04: whether each cart was last drawn as the one the hoist is lowering (`hoistPose`), for the debug `carts()`. */
  private cartHoistDrawn: boolean[] = [];
  /** GDD-BOS-04: each rail's hoist chain and sling images (made hidden with her; `renderCarts` sets them on every call). */
  private hoistChainImages: Phaser.GameObjects.Image[] = [];
  private hoistSlingImages: Phaser.GameObjects.Image[] = [];
  /** GDD-ENM-04: the pose each cart was last drawn at (`cartPose`, between steps as drawn), which a Cacomixtle riding it is drawn on. */
  private cartPoses: (CartPose | undefined)[] = [];
  private crumbleImages: Phaser.GameObjects.Image[] | null = null;
  private crumblesKey = '';
  /** GDD-WLD-05, GDD-ART-06: in a Sierra level the rock ledge's image for each crumbling tile, else null (PR 2 crumble sprite is drawn). */
  private ledgeImages: Phaser.GameObjects.Image[] | null = null;
  /** How each crumbling tile was last drawn (`PonchoDebug.crumbles`). */
  private crumblesDrawn: { look: 'ledge' | 'crumble'; x: number; frame: number; visible: boolean }[] = [];
  /** GDD-PWR-02, GDD-ART-04: the level's taco pickups, one image each, and what Poncho holds, the claw swipe and the effect at his mouth. */
  private tacoImages: Phaser.GameObjects.Image[] = [];
  /** GDD-PWR-04: the four copies of his body that make the glow's outline, just under it, and the pool of images for what floats round him. */
  private glowCopies: Phaser.GameObjects.Image[] = [];
  private glowSparks: Phaser.GameObjects.Image[] = [];
  private glowTone: GlowTone | null = null;
  private heldImage!: Phaser.GameObjects.Image;
  private swipeImage!: Phaser.GameObjects.Image;
  private fxImage!: Phaser.GameObjects.Image;
  /** GDD-UI-01: the power-up icon on the HUD. */
  private hudPowerImage!: Phaser.GameObjects.Image;
  /** GDD-WLD-04, GDD-PRG-02: one sprite per hilo in the level; saved ones stay visible at `HILO.savedAlpha`. */
  private hiloImages: Phaser.GameObjects.Image[] = [];
  /** GDD-UI-01: the hilo counter's text and its yellow spool icon sprite, and the text and right edge it was last drawn with. */
  private hiloText!: PixelText;
  private hiloIcon!: Phaser.GameObjects.Image;
  private hiloHudKey = '';
  private tacosPainted = 0;
  /** GDD-WLD-05: one sprite per spike and per spring in the level. */
  private spikeImages: Phaser.GameObjects.Image[] = [];
  private springImages: Phaser.GameObjects.Image[] = [];
  /** GDD-PWR-05: one sprite per piñata in the level. */
  private pinataImages: Phaser.GameObjects.Image[] = [];
  /** GDD-PWR-02, GDD-PWR-03: the tacos and chiles out of the piñatas, a pool of images reused frame to frame. */
  private itemImages: Phaser.GameObjects.Image[] = [];
  private doorImages: Phaser.GameObjects.Image[][] = [];
  private keyImages: Phaser.GameObjects.Image[] = [];
  private hudKeyImages: Phaser.GameObjects.Image[] = [];
  private hudKeyCount = 0;
  private itemsDrawn: { x: number; y: number; kind: string; frameAt: { x: number; y: number } }[] = [];
  private hudPower: Power = 'base';
  private heldPower: Power = 'base';
  private fireballGfx!: Phaser.GameObjects.Graphics;
  private fireballsPainted = 0;
  private enemiesPainted: ReturnType<PonchoDebug['enemiesDrawn']> = [];
  /** GDD-ENM-02: World 1's enemies' sprites, and the defeat effects' (`defeatFx`), each a pool of images reused frame to frame. */
  private enemyImages: Phaser.GameObjects.Image[] = [];
  /** GDD-ENM-04: the steps left of each enemy's white flash, after the claw rang off its ball (`stepRang`). */
  private rangLeft: number[] = [];
  private defeatImages: Phaser.GameObjects.Image[] = [];
  private defeats: readonly DefeatFx[] = [];
  private defeatsPainted: ReturnType<PonchoDebug['defeatsDrawn']> = [];
  /** GDD-BOS-02: Don Zopilote and his fruit, the arena's rocks, and what was last drawn of each (`PonchoDebug.bossDrawn` and the rest). */
  private bossSprite!: Phaser.GameObjects.Image;
  private fruitImages: Phaser.GameObjects.Image[] = [];
  private rockImages: Phaser.GameObjects.Image[] = [];
  private crownSprite!: Phaser.GameObjects.Image;
  private crownPainted: ReturnType<PonchoDebug['bossCrownDrawn']> = null;
  private bossPainted: ReturnType<PonchoDebug['bossDrawn']> = null;
  private fruitPainted: { x: number; y: number; landed: boolean }[] = [];
  private rocksPainted: { x: number; y: number }[] = [];
  /** GDD-BOS-03: La Estrella, her rope, trolley and cable (images made only in a level that has her), her tejocotes, and what was last drawn of each (`PonchoDebug.estrellaDrawn`). */
  private estrellaSprite: Phaser.GameObjects.Image | null = null;
  private estrellaTrolley!: Phaser.GameObjects.Image;
  private estrellaRope!: Phaser.GameObjects.TileSprite;
  private estrellaCable!: Phaser.GameObjects.TileSprite;
  private tejocoteImages: Phaser.GameObjects.Image[] = [];
  private estrellaPainted: ReturnType<PonchoDebug['estrellaDrawn']> = null;
  private tejocotesPainted: { x: number; y: number; w: number; h: number; frame: number }[] = [];
  /**
   * GDD-BOS-04: La Catorce's sprite and her armour's plume (images made only in a level that has her), her home tiles (the rock ledge image
   * where perches are, else drawn in `homeGfx`), and what was last drawn of each (`PonchoDebug.catorceDrawn`, `homeDrawn`).
   */
  private catorceSprite!: Phaser.GameObjects.Image;
  private catorcePlumeSprite!: Phaser.GameObjects.Image;
  private catorcePlateSprite!: Phaser.GameObjects.Image;
  private catorcePlatePainted: ReturnType<PonchoDebug['catorcePlateDrawn']> = null;
  private catorcePainted: ReturnType<PonchoDebug['catorceDrawn']> = null;
  /**
   * GDD-BOS-04: her tells' effects (`catorceFx`, `src/ui/catorceFx.ts`): the particles of her smoke, sparks and dust (`catorceFx`, one image
   * each from a pool), la purga's steam, the three sparks under her wheels and the studs' white overlay, and what was last drawn of them
   * (`PonchoDebug.catorceFxDrawn`).
   */
  private catorceFx: readonly CatorceFx[] = [];
  /**
   * GDD-BOS-04: the shed's floor and her phase 3's turn, drawn only: the images of the low rail and the two buffers (`shedFloorLooks`; kept
   * apart from `railImages`, whose counts are the rails' own), the two pairs of pale sleepers, the two wheel stops and which of them are broken (`stepCatorceStops`).
   */
  private catorceStops: CatorceStops = stopsFresh;
  private shedFloorImages: Phaser.GameObjects.Image[] = [];
  private sleeperImages: Phaser.GameObjects.Image[] = [];
  private stopImages: Phaser.GameObjects.Image[] = [];
  private catorceFxImages: Phaser.GameObjects.Image[] = [];
  private catorcePurgaImage!: Phaser.GameObjects.Image;
  private catorceSparkImages: Phaser.GameObjects.Image[] = [];
  private catorceStudsImage!: Phaser.GameObjects.Image;
  private catorceFxPainted: ReturnType<PonchoDebug['catorceFxDrawn']> = null;
  private homeGfx!: Phaser.GameObjects.Graphics;
  private homeImages: Phaser.GameObjects.Image[] | null = null;
  private homePainted: ReturnType<PonchoDebug['homeDrawn']> = [];
  /** GDD-UI-01: the boss bar's name and pips, and how many pips were last drawn filled and how many as an outline. */
  private bossName!: PixelText;
  private bossBarGfx!: Phaser.GameObjects.Graphics;
  private bossPipsPainted = 0;
  private bossOutlinesPainted = 0;
  private readonly fuegoLatch = new InputLatch();
  /** GDD-WLD-05: one sprite per ofrenda in the level. */
  private ofrendaImages: Phaser.GameObjects.Image[] = [];
  private drawnLives = 0;
  private cracks: Crack[] = [];
  private cracksDrawn: { index: number; fillAlpha: number; crackAlpha: number }[] = [];
  /** GDD-UI-01: each life's sprite in the last HUD drawing (`PonchoDebug.hudOutlines`). */
  private lifeSpritesDrawn: ReturnType<PonchoDebug['hudOutlines']> = [];
  private paused = false;
  /** GDD-UI-02: the player's pause, the events that change it since the last frame, and the pause screen. */
  private pauseState: PauseState = PLAYING;
  private pauseEvents: PauseEvent[] = [];
  private pauseScreen!: Phaser.GameObjects.Container;
  private pauseTitle!: PixelText;
  private pausePrompt!: PixelText;
  /** GDD-UI-02, GDD-ART-07: the pause menu's panel, its item texts, the plates under them, and the rows as last laid out. */
  private pausePanel!: UiPanel;
  private pauseItems!: Record<MenuItem, PixelText>;
  private pausePlates!: RowPlates;
  private pauseRows: MenuRow[] = layoutPauseMenu(1);
  /**
   * GDD-UI-02: the results menu on the level clear screen: the chosen row, null until the clear screen comes up (it is opened each time the
   * run enters 'clear', so a fresh run needs no reset), the rows' texts, the plates under them, and the rows as last laid out.
   */
  private results: ResultsMenu | null = null;
  private resultsItems!: Record<ResultsItem, PixelText>;
  private resultsPlates!: RowPlates;
  private resultsRows: MenuRow<ResultsItem>[] = layoutResultsMenu(1);
  /** GDD-UI-02, GDD-AUD-01: the volumes, loaded from the browser's storage (GDD-PRG-02), and the settings screen. */
  private settings: Settings = DEFAULT_SETTINGS;
  /** GDD-UI-02, GDD-PRG-02: whether 0-1 has been started, which decides what "Start" plays. Saved with the settings. */
  private tutorialPlayed = false;
  /** GDD-PRG-02: the saved progress per level (read when the scene was made, with this visit's), and the level's entry as it was before this run's clear (undefined until the clear, and for a level never cleared). */
  private progress: Record<string, LevelProgress> = {};
  private bestBefore: LevelProgress | undefined;
  /** GDD-PRG-02: the saved run (read when the scene was made, with this visit's), which the title's "Continue" row resumes. */
  private savedRun: SavedRun | null = null;
  /** GDD-PRG-02: the run this scene was made to resume (in its own level), and whether it opens the game's title, which opens on "Continue" if a run is saved. */
  private readonly resumeFrom: SavedRun | undefined;
  private readonly opensTitle: boolean;
  /** GDD-LIFE-05: the lives this scene's run starts with (undefined: seven), and whether it is the restart after the last life lost in another level. */
  private readonly startLives: number | undefined;
  private readonly restartsWorld: boolean;
  /** GDD-LIFE-05: set on the press that ends the Siete vidas gastadas screen in a level that is not its world's first, unless in a replay: that first level, which `update` starts. */
  private restartIn: LevelEntry | null = null;
  /** GDD-PRG-02: whether this is a replay: the current game is left alone. */
  private readonly replay: boolean;
  /** GDD-LIFE-05, GDD-PRG-02: the lives saved per world (read when the scene was made, with this visit's). */
  private worldLives: Readonly<Record<string, number>> = {};
  /** GDD-UI-02, GDD-PRG-02: the level each world's run has reached (read when the scene was made, with this visit's). */
  private worldAt: Readonly<Record<string, string>> = {};
  /** GDD-PRG-02, GDD-TEC-10: device time in ms when each world's run was last saved. */
  private worldSavedAt: Readonly<Record<string, number>> = {};
  /** GDD-PRG-02, GDD-CHAIN-02: currently active signed-in wallet address (lowercase), or null for guest save. */
  private activeWallet: string | null = null;
  /** GDD-PRG-02, GDD-CHAIN-02: last `walletSaveRevision()` applied to this scene. */
  private walletRevision = 0;
  private settingsScreen!: Phaser.GameObjects.Container;
  private settingsTitle!: PixelText;
  private settingsPrompt!: PixelText;
  private settingsLabels!: Record<SettingsRow, PixelText>;
  private settingsArrows!: PixelText[];
  private settingsLanguageValue!: PixelText;
  private settingsOpacityValue!: PixelText;
  private settingsLayoutValue!: PixelText;
  private settingsMovementValue!: PixelText;
  private settingsShakeValue!: PixelText;
  private settingsBars!: Phaser.GameObjects.Graphics;
  /** GDD-ART-07: the plates under the settings rows shown. */
  private settingsPlates!: RowPlates;
  private settingsRows: SettingsMenuRow[] = layoutSettingsMenu(1);
  /** GDD-UI-02: the index of the first row the list shows (0 with the list at its top, where it opens), kept by `drawSettings` from the chosen row. */
  private settingsFirst = 0;
  private settingsScrollPainted: ReturnType<PonchoDebug['settingsScroll']> = { first: 0, fit: SETTINGS_ROWS.length, arrows: [], labels: [] };
  /** GDD-UI-02: the language every text was last set in, so a change is seen and the texts are set again. */
  private textLanguage: Language = DEFAULT_SETTINGS.language;
  private settingsPainted: ReturnType<PonchoDebug['settingsDrawn']> = { shown: false, title: '', prompt: '', from: null, rows: [], chosen: null };
  /** GDD-UI-02, GDD-ART-07: the title screen, and its menu's four item texts, the plates under them, and the rows as last laid out. */
  private title: TitleState = TITLE;
  private titleItems!: Record<TitleRowItem, PixelText>;
  private titlePlates!: RowPlates;
  private titleRows: MenuRow<TitleRowItem>[] = layoutTitleMenu(1, false);
  private titleScreen!: Phaser.GameObjects.Container;
  /** GDD-UI-06: the player chip and the player screen, made only with the switch on (GDD-CHAIN-01). */
  private playerView: PlayerView | null = null;
  private titleSubtitle!: PixelText;
  private titlePromptText!: PixelText;
  private titlePoncho!: Phaser.GameObjects.Container;
  private titlePonchoSprite!: Phaser.GameObjects.Image;
  /** The last render interpolation factor, so a paused frame keeps the picture it had. */
  private alpha = 0;
  /** Which ofrendas the drawing shows as used, as a key, so a change of the set itself (not only its size) redraws. */
  private ofrendasKey = '';
  private sfxLog: string[] = [];
  private sfxPlayed: { key: string; rate: number; volume: number }[] = [];
  /** GDD-BOS-04: La Catorce's armour, the game's first looping sound (`catorceLoop` says when it plays; `updateArmour` plays and stops it each frame). */
  private armourLoop: LoopSound | null = null;
  private vibrationLog: number[] = [];
  /** GDD-AUD-02: how far up the scale the hilo notes have climbed. */
  private hiloCombo: HiloCombo = NO_COMBO;
  private devOfrendas = 0;
  private devVeladoras = 0;
  private devKeys?: Record<'lose' | 'ofrenda' | 'veladora', Phaser.Input.Keyboard.Key>;
  /** Poncho (GDD-ART-04): his sheet frame at the box's feet, in a container at the middle of the body box, with the cling placeholder. */
  private body!: Phaser.GameObjects.Container;
  private bodySprite!: Phaser.GameObjects.Image;
  /** GDD-ART-04: which frame shows and what is drawn with it, advanced by each simulation step. */
  private pose: PonchoPose;
  /** GDD-MOV-08: claw marks on the wall side of the body while sliding down a wall (placeholder), and the side drawn. */
  private clingGfx!: Phaser.GameObjects.Graphics;
  private clingPainted: -1 | 0 | 1 = 0;
  private touch!: TouchControls;
  /** GDD-ART-07: the bars beside the picture, on a screen wider than it. */
  private sideBars!: SideBars;
  /** GDD-CTL-02: the gamepads, read once per frame at the top of `update`. */
  private readonly pad = new GamepadReader();
  private keys!: Record<'left' | 'right' | 'jump' | 'claw' | 'fuego', Phaser.Input.Keyboard.Key[]>;
  private fragileImages: Phaser.GameObjects.Image[] = [];
  private fragilesKey = '';
  /** L-006: key presses latched from raw key events, so a tap shorter than a frame still reaches a step. */
  private readonly jumpLatch = new InputLatch();
  /** GDD-LIFE-05: the Siete vidas gastadas screen and its prompt line. */
  private gameOver!: Phaser.GameObjects.Container;
  private gameOverTitle!: PixelText;
  private gameOverSubtitle!: PixelText;
  private gameOverPrompt!: PixelText;
  /** GDD-UI-02: the level clear screen: its title, hilo, time and medal lines. */
  private clearScreen!: Phaser.GameObjects.Container;
  /** The clear screen's dim over the level: under Poncho (depth 9.1) while the screen's panel, lines and menu (depth 9.2) are over him (GDD-UI-02). */
  private clearVeil!: Phaser.GameObjects.Rectangle;
  private clearPanel!: UiPanel;
  private clearTitle!: PixelText;
  /** The hilo and time lines: each an icon and its text; the time line adds the best time or "New best!" (GDD-ART-07). */
  private clearSpool!: Phaser.GameObjects.Image;
  private clearHilos!: PixelText;
  private clearClock!: Phaser.GameObjects.Image;
  private clearTime!: PixelText;
  private clearTimeMore!: PixelText;
  /** The medal line: its name in the medal's colour and "New best!", beside the medal drawn at the block's left (GDD-ART-07). */
  private clearMedal!: Phaser.GameObjects.Image;
  private clearMedalText!: PixelText;
  private clearMedalMore!: PixelText;
  /** How far right of the middle the clear screen's panel and rows stand, off Poncho (`resultsShift`): set when the screen comes up. */
  private clearShift = 0;
  /** What `clearReveal()` reports: the run's `wait` and the lines visible, one entry per frame the screen was drawn. */
  private clearRevealLog: { wait: number; lines: number }[] = [];
  /** GDD-CTL-03: how long the player has steered with the slide stick and when it was last held, and the step of the scene's clock its lesson is at. */
  private lesson = NEW_LESSON;
  private lessonStep = 0;
  /** GDD-UI-05: the device used last, the tip's fade, the tips whose thing is done, the steps for the highlight's pulse, and what was drawn. */
  private device: Device = 'keyboard';
  private tipFade: TipFade = NO_TIP;
  private tipsDoneNow: boolean[];
  private tipStep = 0;
  private tipBox!: Phaser.GameObjects.Container;
  private tipBg!: Phaser.GameObjects.Graphics;
  /** GDD-ART-07: the tip's plate as last drawn (`PonchoDebug.tip`). */
  private tipPlate = { x: 0, y: 0, w: 0, h: 0 };
  private tipText!: PixelText;
  private tipGfx!: Phaser.GameObjects.Graphics;
  private tipPainted: ReturnType<PonchoDebug['tip']> = { index: null, text: '', alpha: 0, device: 'keyboard', highlight: null, grow: 0, button: null, box: { x: 0, y: 0, w: 0, h: 0 } };
  private placeholderLines = false;
  /** GDD-UI-04: where the camera stands, the level x at the screen's left edge. */
  private scrollX = 0;
  /**
   * GDD-UI-04: the camera up and down, moved once per simulation step (`stepCamera`): its state after the last step, its y after the step
   * before (drawn between the two like his body), the y last drawn, and the level's own limits, the backdrop's anchor (0 to 0 in a level
   * one screen tall; each step reads those of his column, `cameraLimitsAt`).
   */
  private cameraY: CameraY = { y: 0, lead: false, look: 'band', ref: 0, still: 0, last: null };
  private prevCameraY = 0;
  private drawnCameraY = 0;
  /** GDD-UI-04: the camera's lead sideways in a rolling cart after the last step (`stepCartLead`), the lead after the step before, and the lead last drawn. */
  private cartLead = 0;
  private prevCartLead = 0;
  private drawnCartLead = 0;
  private readonly cameraBounds: CameraLimits;
  /** GDD-ART-06: the backdrop, the decor and the ground tiles of the level's world. */
  private readonly scenery: Scenery;
  /** GDD-LIFE-03: the veladora sprite (null when the level has none). GDD-WLD-03: the exit arch sprite (null when the level has none). */
  private veladoraImage: Phaser.GameObjects.Image | null = null;
  private exitImage: Phaser.GameObjects.Image | null = null;
  private readonly clawLatch = new InputLatch();
  /** Left and right are latched too: a tap of either ends the Siete vidas gastadas screen (GDD-LIFE-05). */
  private readonly leftLatch = new InputLatch();
  private readonly rightLatch = new InputLatch();
  /**
   * GDD-UI-02: the Left and Right keys down when the pause began, and the ones ignored until released since it ended, each with
   * the `timeDown` of its press, so a key pressed again (while paused, or inside one frame) is a new press.
   */
  private keysAtPause = new Map<Phaser.Input.Keyboard.Key, number>();
  private readonly heldKeys = new Map<Phaser.Input.Keyboard.Key, number>();
  /** GDD-UI-02: the keys (by keyCode) whose press this scene saw go down and not yet up. */
  private readonly keysPressedHere = new Set<number>();
  /** GDD-UI-02: in a level started by a pick on the results menu or the title, the buttons down on the first frame count as already held. */
  private holdAtStart: boolean;
  private swings = 0;
  private spits = 0;
  /** GDD-BOS-01: the steps of hit-stop left, in which the loop runs no step, and how many loop ticks have been held (the debug hook's count). */
  private hold = 0;
  private heldTicks = 0;
  /** GDD-BOS-01: the screen shake running, moved on by each step that runs (a held tick or a pause does not), drawn as the camera's y scroll in `followBody`. */
  private shake: Shake | null = null;
  private clawPainted: 'none' | 'windup' | 'swing' = 'none';

  /**
   * Opens on the level "Start" plays, with the lives it gives (`opening`: the address, else the saved game). A scene made for
   * another level is the next level or this one again, played at once after a pick on the results menu or on the title, the world's first
   * level after the last life was lost in another (GDD-LIFE-05), or the title over the level "Start" now plays.
   */
  constructor({ entry, direct = false, title, resume, lives, restart = false, replay = false }: PlayOptions = opening()) {
    super(scenesMade++ === 0 ? 'play' : `play-${entry.id}-${scenesMade}`);
    this.entry = entry;
    this.level = entry.level;
    this.world = entry.level.world;
    this.floorY = entry.level.spawn.y;
    this.cameraBounds = cameraLimits(entry.level.world.height * TILE);
    this.scenery = sceneryFor(entry.world, isBossLevel(entry.level), entry.place);
    // GDD-UI-02: started by a pick, it plays at once, with no title screen.
    this.holdAtStart = direct;
    if (direct) this.title = { ...TITLE, shown: false };
    else if (title) this.title = title;
    this.resumeFrom = resume;
    this.opensTitle = !direct && !title;
    this.startLives = lives;
    this.restartsWorld = restart;
    this.replay = replay;
    this.run = startRun(this.level);
    this.prevPlayer = this.run.player;
    this.pose = startPose(this.run.player.x);
    this.tipsDoneNow = (entry.tips ?? []).map(() => false);
  }

  preload(): void {
    // GDD-ART-04: his frames in one row (`PONCHO_LOOKS`), each SPRITE_FRAME game px square (192 art px), and the item sheets (always, they
    // are small): the pickups, what he holds, the claw swipe and the effects, their frames in drawing px, two to a game px.
    this.load.spritesheet('poncho', ponchoPng, { frameWidth: SPRITE_FRAME * ART_SCALE, frameHeight: SPRITE_FRAME * ART_SCALE });
    for (const sheet of ITEM_SHEETS) this.load.spritesheet(`poncho-${sheet}`, ITEM_PNGS[sheet], { frameWidth: (ITEM_FRAMES[sheet].w / 2) * ART_SCALE, frameHeight: (ITEM_FRAMES[sheet].h / 2) * ART_SCALE });
    // GDD-ART-01: the shared gameplay prop sheets (PR 1 + PR 2; always loaded).
    this.load.spritesheet('props-hilo', hiloPropPng, { frameWidth: PROPS_ART.hilo.frame.w * ART_SCALE, frameHeight: PROPS_ART.hilo.frame.h * ART_SCALE });
    this.load.spritesheet('props-veladora', veladoraPropPng, { frameWidth: PROPS_ART.veladora.frame.w * ART_SCALE, frameHeight: PROPS_ART.veladora.frame.h * ART_SCALE });
    this.load.spritesheet('props-ofrenda', ofrendaPropPng, { frameWidth: PROPS_ART.ofrenda.frame.w * ART_SCALE, frameHeight: PROPS_ART.ofrenda.frame.h * ART_SCALE });
    this.load.spritesheet('props-pinata', pinataPropPng, { frameWidth: PROPS_ART.pinata.frame.w * ART_SCALE, frameHeight: PROPS_ART.pinata.frame.h * ART_SCALE });
    this.load.spritesheet('props-exit', exitPropPng, { frameWidth: PROPS_ART.exit.frame.w * ART_SCALE, frameHeight: PROPS_ART.exit.frame.h * ART_SCALE });
    this.load.spritesheet('props-spike', spikePropPng, { frameWidth: PROPS_ART.spike.frame.w * ART_SCALE, frameHeight: PROPS_ART.spike.frame.h * ART_SCALE });
    this.load.spritesheet('props-spring', springPropPng, { frameWidth: PROPS_ART.spring.frame.w * ART_SCALE, frameHeight: PROPS_ART.spring.frame.h * ART_SCALE });
    this.load.spritesheet('props-platform', platformPropPng, { frameWidth: PROPS_ART.platform.frame.w * ART_SCALE, frameHeight: PROPS_ART.platform.frame.h * ART_SCALE });
    this.load.spritesheet('props-crusher', crusherPropPng, { frameWidth: PROPS_ART.crusher.frame.w * ART_SCALE, frameHeight: PROPS_ART.crusher.frame.h * ART_SCALE });
    this.load.spritesheet('props-door', doorPropPng, { frameWidth: PROPS_ART.door.frame.w * ART_SCALE, frameHeight: PROPS_ART.door.frame.h * ART_SCALE });
    this.load.spritesheet('props-key', keyPropPng, { frameWidth: PROPS_ART.key.frame.w * ART_SCALE, frameHeight: PROPS_ART.key.frame.h * ART_SCALE });
    this.load.spritesheet('props-fragile', fragilePropPng, { frameWidth: PROPS_ART.fragile.frame.w * ART_SCALE, frameHeight: PROPS_ART.fragile.frame.h * ART_SCALE });
    this.load.spritesheet('props-crumble', crumblePropPng, { frameWidth: PROPS_ART.crumble.frame.w * ART_SCALE, frameHeight: PROPS_ART.crumble.frame.h * ART_SCALE });
    // GDD-ART-07: the menus' and the HUD's drawn parts (always loaded).
    preloadUi(this.load);
    // GDD-ART-06: the backdrop, the decor and the ground sheet of the level's world, and of no other.
    this.scenery.preload(this.load);
    // GDD-BOS-02: Don Zopilote's sheet (BOSS_ART.columns frames across, 35 in all), his cactus fruit (falling, lying) and the arena's rock, only in a level that has him (GDD-TEC-03).
    if (this.level.boss) {
      this.load.spritesheet('boss', donZopilotePng, { frameWidth: BOSS_ART.frameW * ART_SCALE, frameHeight: BOSS_ART.frameH * ART_SCALE });
      this.load.spritesheet('boss-fruit', bossFruitPng, { frameWidth: BOSS_ART.fruitFrame * ART_SCALE, frameHeight: BOSS_ART.fruitFrame * ART_SCALE });
      this.load.image('boss-rock', bossRockPng);
      this.load.spritesheet('boss-crown', bossCrownPng, { frameWidth: BOSS_ART.crownW * ART_SCALE, frameHeight: BOSS_ART.crownH * ART_SCALE });
    }
    // GDD-BOS-03: La Estrella's sheet, her tejocote, trolley, rope and cable, only in a level that has her.
    if (this.level.estrella) {
      const frame = ESTRELLA_ART.frame * ART_SCALE;
      this.load.spritesheet('estrella', estrellaPng, { frameWidth: frame, frameHeight: frame });
      this.load.spritesheet('estrella-tejocote', estrellaTejocotePng, { frameWidth: ESTRELLA_ART.tejocoteFrame * ART_SCALE, frameHeight: ESTRELLA_ART.tejocoteFrame * ART_SCALE });
      this.load.spritesheet('estrella-trolley', estrellaTrolleyPng, { frameWidth: ESTRELLA_ART.trolleyFrame * ART_SCALE, frameHeight: ESTRELLA_ART.trolleyFrame * ART_SCALE });
      this.load.image('estrella-rope', estrellaRopePng);
      this.load.image('estrella-cable', estrellaCablePng);
    }
    // GDD-BOS-04: La Catorce's sheet and her armour's plume, only in a level that has her.
    if (this.level.catorce) {
      this.load.spritesheet('catorce', laCatorcePng, { frameWidth: CATORCE_ART.frameW * ART_SCALE, frameHeight: CATORCE_ART.frameH * ART_SCALE });
      this.load.spritesheet('catorce-plume', catorcePlumePng, { frameWidth: CATORCE_ART.plume.w * ART_SCALE, frameHeight: CATORCE_ART.plume.h * ART_SCALE });
      this.load.image('catorce-fx', catorceFxPng);
      this.load.spritesheet('catorce-plate', catorcePlatePng, { frameWidth: CATORCE_ART.plate.w * ART_SCALE, frameHeight: CATORCE_ART.plate.h * ART_SCALE });
    }
    // GDD-BOS-05: Balam's sheet, only in his sanctuary.
    if (this.level.balam) this.load.spritesheet(BALAM_SHEET, balamPng, { frameWidth: BALAM_FRAME.w * ART_SCALE, frameHeight: BALAM_FRAME.h * ART_SCALE });
    // GDD-ENM-02: the enemies and the defeat poof, one row of frames each (`ENEMY_LOOKS`). Every level loads them, they are small, but the
    // Armadillo's and the Cacomixtle's, each only in a level that has one (GDD-ENM-04, GDD-TEC-03; `sheetsFor`).
    for (const sheet of sheetsFor(this.level)) this.load.spritesheet(`enemy-${sheet}`, ENEMY_PNGS[sheet], { frameWidth: ENEMY_ART.frames[sheet].w * ART_SCALE, frameHeight: ENEMY_ART.frames[sheet].h * ART_SCALE });
    // GDD-WLD-10, GDD-WLD-11: World 2's awning, cordel and rollo sheets, only for a level that has them.
    if (hasMarketThings(this.level)) loadMarketThings(this);
    // GDD-WLD-05, GDD-ART-06: World 3's rock ledge, its two frames a tile each, only in a Sierra level with crumbling tiles (GDD-TEC-03).
    if (this.drawsLedges()) this.load.spritesheet(textureKey('sierra', 'ledge'), ledgePng, { frameWidth: TILE * ART_SCALE, frameHeight: TILE * ART_SCALE });
    // GDD-WLD-17: the rock back wall, its four versions a tile each, only in a level that has back walls (GDD-TEC-03).
    if ((this.level.backWalls ?? []).length > 0) this.load.spritesheet(textureKey('sierra', 'backwall'), backwallPng, { frameWidth: TILE * ART_SCALE, frameHeight: TILE * ART_SCALE });
    // GDD-WLD-15, GDD-ART-06: World 3's railway sheets, only in a level with rails (GDD-TEC-03), and in La Catorce's shed, whose floor is a low rail (GDD-BOS-04).
    if ((this.level.rails ?? []).length > 0 || this.level.catorce) {
      const sheet = (name: string, png: string, size: { w: number; h: number }) => this.load.spritesheet(textureKey('sierra', name), png, { frameWidth: size.w * ART_SCALE, frameHeight: size.h * ART_SCALE });
      sheet('rail', railPng, RAIL_ART);
      sheet('buffer', bufferPng, BUFFER_SIZE);
      sheet('post', postPng, POST_SIZE);
      sheet('vagoneta', vagonetaPng, CART_SIZE);
    }
    // GDD-WLD-19, GDD-ART-06: the liana's vine and grip, only in a level with lianas (GDD-TEC-03).
    if ((this.level.lianas ?? []).length > 0) {
      this.load.image(textureKey('selva', 'liana-vine'), lianaVinePng);
      this.load.image(textureKey('selva', 'liana-grip'), lianaGripPng);
    }
    // GDD-WLD-31, GDD-WLD-32, GDD-WLD-21: the Selva's loose stones, thorns and claw marks, only in a level that has some.
    if (this.drawsRuinasThings()) this.load.spritesheet(RUINAS_THINGS, ruinasThingsPng, { frameWidth: TILE * ART_SCALE, frameHeight: TILE * ART_SCALE });
    // GDD-ENM-06, GDD-ART-06: World 5's animals, each only in a level that has one.
    loadCenoteThings(this.load, this.level);
    loadRoncaThings(this.load, this.level);
    watchLoading(this);
  }

  /**
   * GDD-TEC-03: the sounds, loaded once the level is drawn so the title does not wait for them; one asked for before its file is in is not
   * heard (`playSfx`). `then` runs when they are in, at once in a later scene of the visit. After them the world map's art is fetched ahead.
   */
  private loadSounds(then: () => void): void {
    for (const [name, files] of Object.entries(SFX_FILES)) this.load.audio(`sfx-${name}`, [...files]);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      then();
      fetchMapAhead();
    });
    this.load.start();
  }

  /** GDD-ART-06: a level drawn in the Sierra look dresses its crumbling tiles as the rock ledge; every other keeps the placeholder. */
  private drawsLedges(): boolean {
    return artSetFor(this.entry.world) === 'sierra' && this.level.crumbles.length > 0;
  }

  /** GDD-ART-06: a level drawn in the Selva's look dresses its loose stones, its spikes and its claw marks in the Selva's own (`RUINAS_LOOKS`). */
  private drawsRuinasThings(): boolean {
    return artSetFor(this.entry.world) === 'selva' && this.level.crumbles.length + this.level.spikes.length + (this.level.garras ?? []).length + (this.level.corrientes ?? []).length + (this.level.balam ? 1 : 0) > 0;
  }

  create(): void {
    // GDD-PRG-02: the saved settings and whether the tutorial was started; where the browser refuses storage the game plays with
    // the defaults, and the tutorial counts as started if it was in this visit.
    // GDD-UI-02: a first visit, or a save with no language, takes the browser's.
    const browser = browserLanguage(typeof navigator === 'undefined' ? [] : Array.isArray(navigator.languages) && navigator.languages.length > 0 ? navigator.languages : [navigator.language]);
    let save = readSave(null, browser, SAVED_LEVELS, SAVED_OFRENDAS);
    try {
      save = readSave(window.localStorage.getItem(SAVE_KEY), browser, SAVED_LEVELS, SAVED_OFRENDAS, SAVED_WORLDS, SAVED_WORLD_LEVELS);
    } catch {
      // storage refused
    }
    this.settings = settingsThisVisit ?? save.settings;
    if (CHAIN_FEATURES) registerGuestFallback(guestVisitSlot);
    const session = CHAIN_FEATURES ? walletSession() : null;
    const wallet = session?.status === 'wallet' ? session.wallet : null;
    this.activeWallet = wallet;
    this.walletRevision = CHAIN_FEATURES ? walletSaveRevision() : 0;
    // `wallet` is folded to `null` when `CHAIN_FEATURES` is false (L-025, GDD-CHAIN-01).
    if (wallet !== null) {
      const slot = readWalletSlotCached(wallet, safeStorage(), SAVED_LEVELS, SAVED_OFRENDAS, SAVED_WORLDS, SAVED_WORLD_LEVELS);
      this.tutorialPlayed = slot.tutorialPlayed;
      this.progress = { ...slot.levels };
      this.worldLives = slot.worldLives;
      this.worldAt = slot.worldAt;
      this.worldSavedAt = slot.worldSavedAt;
      this.savedRun = slot.run;
    } else {
      this.tutorialPlayed = save.tutorialPlayed || playedThisVisit;
      // GDD-PRG-02, GDD-WLD-04: the hilos saved in an earlier run count from the start. The sandbox has no saved progress.
      this.progress = mergeLevels(save.levels, progressThisVisit);
      // GDD-LIFE-05: the lives kept per world, this visit's winning where the browser refuses storage.
      this.worldLives = { ...save.worldLives, ...worldLivesThisVisit };
      // GDD-UI-02, GDD-PRG-02: where each world's run is, this visit's winning where the browser refuses storage.
      this.worldAt = { ...save.worldAt, ...worldAtThisVisit };
      this.worldSavedAt = { ...save.worldSavedAt, ...worldSavedAtThisVisit };
      // GDD-PRG-02: the saved run, this visit's winning where the browser refuses storage. The game's title opens on "Continue" if there is one.
      this.savedRun = runThisVisit === undefined ? save.run : runThisVisit;
    }
    // GDD-PRG-01: the glide once 2-4 is cleared, and the wall cling once 3-4 is, in every level (this visit's clears count where the browser
    // refuses storage).
    this.unlocked = unlockedAbilities(this.progress);
    this.level = withUnlocks(this.entry.level, this.unlocked);
    if (this.opensTitle) this.title = titleOpen(this.savedRun !== null);
    // GDD-CTL-02, GDD-UI-07: what the gamepads hold as the title comes back was pressed on the map.
    else if (this.title.shown) this.pad.poll(readGamepads());
    if (!this.title.shown) this.markTutorial();
    // GDD-PRG-02, GDD-UI-02: if boot session restore finished before `create()`, `this.startLives` came from guest `opening()`.
    let initialLives = this.startLives;
    if (this.opensTitle && wallet !== null) {
      const start = startLevel(window.location.search, this.startSave());
      initialLives = start.entry.id === this.entry.id ? start.lives : LIVES_MAX;
    }
    const savedHilos = this.progress[this.entry.id]?.hilos;
    this.run = this.resumeFrom ? resumeRun(this.level, this.resumeFrom, savedHilos) : this.restartsWorld ? restartRun(this.level, savedHilos) : startRun(this.level, savedHilos, initialLives);
    this.beginRecord(this.resumeFrom ? 'resume' : this.restartsWorld ? 'restart' : 'start', savedHilos, initialLives, this.resumeFrom);
    this.cutCamera(); // GDD-UI-04: the level start is a cut
    this.cameras.main.setBackgroundColor(UI_LOOK.night);
    // GDD-ART-01: the canvas is ART_SCALE times larger than the game pixels everything is placed in, so the camera draws them zoomed in
    // from the top left corner, world objects and fixed ones alike.
    this.cameras.main.setOrigin(0, 0).setZoom(ART_SCALE);
    // GDD-ART-06: the world's backdrop, decor and ground tiles, under everything else.
    this.scenery.create(this, this.level);
    // These placeholder lines are drawn in the sandbox only, a test level: the tutorial has tips in their place (GDD-UI-05).
    this.placeholderLines = this.entry.test;
    if (this.placeholderLines) {
      this.add
        .text(BASE_WIDTH / 2, 28, 'PONCHO: Siete Vidas', { fontFamily: 'monospace', fontSize: '16px', color: '#fff3dc' })
        .setOrigin(0.5);
      this.add
        .text(BASE_WIDTH / 2, 48, 'placeholder: arrows or A/D to run, space to jump', {
          fontFamily: 'monospace',
          fontSize: '8px',
          color: '#9ba3c4',
        })
        .setOrigin(0.5);
    }

    // GDD-UI-01: seven life triangles, top-left, above the camera so they stay put.
    this.lifeImages = Array.from({ length: LIVES_MAX }, () => ({ lost: uiImage(this, 'life', 1), kept: uiImage(this, 'life', 0) }));
    this.hudGfx = this.add.graphics();
    this.hud = this.add.container(0, 0).setScrollFactor(0).setDepth(10);
    this.hud.add([...this.lifeImages.map((l) => l.lost), ...this.lifeImages.map((l) => l.kept), this.hudGfx]);
    this.hudPowerImage = this.add.image(0, 0, 'poncho-held', 0).setScale(1 / ART_SCALE).setVisible(false);
    this.hud.add(this.hudPowerImage);
    this.drawHud();
    // GDD-UI-01: the boss bar, top middle, in a boss level only: his name over one pip per hit he has left. Drawn with the HUD.
    this.bossName = new PixelText(this, BASE_WIDTH / 2, BOSS_BAR.nameY, '').setOrigin(0.5).setScrollFactor(0).setDepth(10).setVisible(isBossLevel(this.level));
    this.bossBarGfx = this.add.graphics().setScrollFactor(0).setDepth(10);

    this.ofrendaImages = this.level.ofrendas.map((o) => this.add.image(o.x, o.y, 'props-ofrenda', 0).setOrigin(0.5, 1).setScale(1 / ART_SCALE).setDepth(2));
    this.drawOfrendas();
    const exit = this.level.exit;
    this.exitImage = exit ? this.add.image(exit.x, exit.y, 'props-exit', 0).setOrigin(0.5, 1).setScale(1 / ART_SCALE).setDepth(1) : null;
    this.drawExit();
    const v = this.level.veladora;
    this.veladoraImage = v ? this.add.image(v.col * TILE + TILE / 2, v.row * TILE + TILE / 2, 'props-veladora', 0).setScale(1 / ART_SCALE).setDepth(2) : null;
    this.drawVeladora();
    this.drawSpikes();
    this.drawSprings();
    this.tacoImages = this.level.tacos.map(() => this.add.image(0, 0, 'poncho-taco', 0).setScale(1 / ART_SCALE).setDepth(2));
    this.drawTacos();
    this.hiloImages = (this.level.hilos ?? []).map((h) => this.add.image(h.col * TILE + TILE / 2, h.row * TILE + TILE / 2, 'props-hilo', 0).setScale(1 / ART_SCALE).setDepth(2));
    this.drawHilos();
    // GDD-ART-04: just above his body; the swipe in front of what he holds.
    this.heldImage = this.add.image(0, 0, 'poncho-held', 0).setScale(1 / ART_SCALE).setDepth(3.5).setVisible(false);
    this.fxImage = this.add.image(0, 0, 'poncho-fx', 0).setScale(1 / ART_SCALE).setDepth(3.5).setVisible(false);
    this.swipeImage = this.add.image(0, 0, 'poncho-swipe', 0).setScale(1 / ART_SCALE).setDepth(3.6).setVisible(false);
    // GDD-PWR-04: his glow. Four copies of his frame, solid gold, one drawing pixel off each way, just under his body; what floats round him above it.
    this.glowCopies = glowOffsets().map(() => this.add.image(0, 0, 'poncho', ponchoFrame('idle')).setOrigin(0.5, 1).setScale(1 / ART_SCALE).setDepth(2.9).setTintMode(Phaser.TintModes.FILL).setVisible(false));
    this.glowSparks = Array.from({ length: GLOW_FX_MAX }, () => this.add.image(0, 0, 'poncho-glow', 0).setScale(1 / ART_SCALE).setDepth(3.4).setVisible(false));
    this.fireballGfx = this.add.graphics().setDepth(4);
    if (this.level.boss) {
      this.bossSprite = this.add.image(0, 0, 'boss', 0).setOrigin(0.5).setScale(1 / ART_SCALE).setDepth(3).setVisible(false);
      this.crownSprite = this.add.image(0, 0, 'boss-crown', 0).setOrigin(0.5, 1).setScale(1 / ART_SCALE).setDepth(3).setVisible(false);
    }
    // GDD-UI-01: below the HUD (depth 10): she passes behind the boss bar.
    if (this.level.estrella) {
      // Behind her: the cable, her rope, the trolley on it; she and her tejocotes are at depth 3 with the other bosses.
      this.estrellaCable = this.add.tileSprite(0, ESTRELLA.cableY - 0.5, BASE_WIDTH * ART_SCALE, 4, 'estrella-cable').setOrigin(0).setScale(1 / ART_SCALE).setDepth(2.8);
      this.estrellaRope = this.add.tileSprite(0, 0, 4, 8, 'estrella-rope').setOrigin(0.5, 0).setScale(1 / ART_SCALE).setDepth(2.85).setVisible(false);
      this.estrellaTrolley = this.add.image(0, 0, 'estrella-trolley', 0).setOrigin(0.5, 0).setScale(1 / ART_SCALE).setDepth(2.9).setVisible(false);
      this.estrellaSprite = this.add.image(0, 0, 'estrella', 0).setOrigin(0.5).setScale(1 / ART_SCALE).setDepth(3).setVisible(false);
      this.estrellaCable.setVisible(false);
    }
    // GDD-BOS-04: La Catorce and her plume, below the HUD like La Estrella (the plume just behind her: it does not overlap her painted pixels);
    // her home tiles at the placeholder's depth.
    if (this.level.catorce) {
      this.catorceSprite = this.add.image(0, 0, 'catorce', 0).setOrigin(0).setScale(1 / ART_SCALE).setDepth(3);
      this.catorcePlumeSprite = this.add.image(0, 0, 'catorce-plume', 0).setOrigin(0).setScale(1 / ART_SCALE).setDepth(2.9);
      // Her plate once she is defeated, as Don Zopilote's crown: one image on its bottom middle, never mirrored, in front of her (3) and of the burst's pieces (3.1), under the impact star (3.25).
      this.catorcePlateSprite = this.add.image(0, 0, 'catorce-plate', 0).setOrigin(0.5, 1).setScale(1 / ART_SCALE).setDepth(3.15).setVisible(false);
      // Her tells' sheet is one image: each frame is cut by name, its cell in art px.
      for (const look of CATORCE_FX_LOOKS) {
        const { x, y, w, h } = CATORCE_FX_FRAMES[look];
        this.textures.get('catorce-fx').add(look, 0, x * ART_SCALE, y * ART_SCALE, w * ART_SCALE, h * ART_SCALE);
      }
      const fxImage = (frame: string, depth: number) => this.add.image(0, 0, 'catorce-fx', frame).setScale(1 / ART_SCALE).setDepth(depth).setVisible(false);
      this.catorcePurgaImage = fxImage('purga0', 2.95).setOrigin(0, 1);
      this.catorceSparkImages = [0, 1, 2].map(() => fxImage('spark0', 3.1).setOrigin(0.5, 1));
      this.catorceStudsImage = fxImage('studs', 3.05).setOrigin(0);
      // The shed's floor (GDD-BOS-04): the low rail wall to wall and a buffer at each wall, as `drawRails` draws a rail's; over it the pale sleepers of the
      // drop spots, and the wheel stops over those (set whole or broken on every draw, `drawCatorceFx`).
      this.shedFloorImages = shedFloorLooks(this.level.catorce).map((l) =>
        this.add.image(l.x, l.y, textureKey('sierra', l.sheet), l.sheet === 'rail' ? (RAIL_FRAMES as readonly string[]).indexOf(l.frame) : 0).setOrigin(0).setScale(1 / ART_SCALE).setDepth(1).setFlipX(l.flip),
      );
      this.sleeperImages = dropSleeperLooks(this.level.catorce).map((l) => fxImage(l.look, 1.05).setOrigin(0.5, 1).setPosition(l.x, l.y).setVisible(true));
      this.stopImages = stopLooks(this.catorceStops, this.level.catorce).map((l) => fxImage(l.look, 1.1).setOrigin(0.5, 1).setPosition(l.x, l.y).setVisible(true));
      // The carts' hoist (GDD-BOS-04, "The return"): per rail, its chain from the tie beam (its bottom on the hook) and the sling at its foot, behind the carts' back layer.
      this.hoistChainImages = (this.level.rails ?? []).map(() => fxImage('chain', 2.45));
      this.hoistSlingImages = (this.level.rails ?? []).map(() => fxImage('sling', 2.45));
      this.homeGfx = this.add.graphics().setDepth(1);
      this.homeImages = this.drawsLedges() ? this.level.catorce.home.map((h) => this.add.image(h.col * TILE, h.row * TILE, textureKey('sierra', 'ledge'), 0).setOrigin(0).setScale(1 / ART_SCALE).setDepth(1)) : null;
      this.drawCatorce();
    }
    this.pinataImages = this.level.pinatas.map((p) => this.add.image(p.col * TILE + TILE / 2, p.row * TILE + TILE / 2, 'props-pinata', 0).setScale(1 / ART_SCALE).setDepth(1));
    this.drawPinatas();
    this.doorImages = this.level.doors.map((d) =>
      Array.from({ length: d.height }, (_, r) =>
        this.add.image(d.col * TILE, (d.row + r) * TILE, 'props-door', doorTileFrame(r, d.height)).setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1),
      ),
    );
    this.keyImages = this.level.keys.map((k) =>
      this.add.image(k.col * TILE + TILE / 2, k.row * TILE + TILE / 2, 'props-key', 0).setOrigin(0.5, 0.5).setScale(1 / ART_SCALE).setDepth(2),
    );
    this.drawDoorsAndKeys();
    this.fragileImages = this.level.fragiles.map((f) =>
      this.add.image(f.col * TILE, f.row * TILE, 'props-fragile', 0).setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1),
    );
    this.drawFragiles();
    this.platformImages = this.level.platforms.map((p) => {
      const cols = p.w / TILE;
      return Array.from({ length: cols }, (_, c) =>
        this.add.image(0, 0, 'props-platform', platformTileFrame(c, cols)).setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1),
      );
    });
    this.renderPlatforms(1);
    this.market = hasMarketThings(this.level) ? new MarketThings(this, this.level) : null;
    this.cenote = hasCenoteThings(this.level) ? new CenoteThings(this, this.level) : null;
    this.selva = hasSelvaThings(this.level) ? new SelvaThings(this, this.level) : null;
    this.balam = this.level.balam ? new BalamThings(this, this.level, RUINAS_THINGS, (world) => this.scenery.regrid(world)) : null;
    this.ronca = this.level.ronca ? new RoncaThings(this, this.level, (world) => this.scenery.regrid(world)) : null;
    this.blockImages = (this.level.blocks ?? []).map((b) => {
      const cols = b.w / TILE;
      const rows = b.h / TILE;
      const tiles: Phaser.GameObjects.Image[] = [];
      for (let r = 0; r < rows; r++) {
        const frame = crusherTileFrame(r, rows);
        for (let c = 0; c < cols; c++) {
          tiles.push(this.add.image(0, 0, 'props-crusher', frame).setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1));
        }
      }
      return tiles;
    });
    this.renderBlocks(1);
    this.drawRails();
    // GDD-WLD-15: each cart's back layer behind Poncho (depth 3), its front layer in front of him.
    const rails = this.level.rails ?? [];
    this.cartBackImages = rails.map(() => this.add.image(0, 0, textureKey('sierra', 'vagoneta'), 0).setScale(1 / ART_SCALE).setDepth(2.5).setVisible(false));
    this.cartFrontImages = rails.map(() => this.add.image(0, 0, textureKey('sierra', 'vagoneta'), CART_LOOKS.length).setScale(1 / ART_SCALE).setDepth(3.2).setVisible(false));
    this.cartLast = rails.map(() => 'rolling0');
    // GDD-WLD-19, GDD-ART-05: each liana's vine, its repeat drawn down its length from the anchor, with no outline (scenery), and its grip, the
    // 12 x 12 touch box drawn whole, its middle at the grip's middle.
    const lianas = this.level.lianas ?? [];
    this.lianaVineImages = lianas.map((def) =>
      this.add.tileSprite(def.x, def.y, LIANA_ART.vine.w * ART_SCALE, def.length * ART_SCALE, textureKey('selva', 'liana-vine')).setOrigin(0.5, 0).setScale(1 / ART_SCALE).setDepth(LIANA_VINE_DEPTH),
    );
    this.lianaGripImages = lianas.map((def) => this.add.image(def.x, def.y + def.length, textureKey('selva', 'liana-grip')).setScale(1 / ART_SCALE).setDepth(LIANA_GRIP_DEPTH));
    // GDD-ART-06: Sierra uses rock ledges; Worlds 0-2 and sandbox use the PR 2 desert crumble sprite.
    this.ledgeImages = this.drawsLedges() ? this.level.crumbles.map((c) => this.add.image(c.col * TILE, c.row * TILE, textureKey('sierra', 'ledge'), 0).setOrigin(0).setScale(1 / ART_SCALE).setDepth(1)) : null;
    this.crumbleImages = this.drawsLedges() ? null : this.level.crumbles.map((c) => this.add.image(c.col * TILE, c.row * TILE, this.drawsRuinasThings() ? RUINAS_THINGS : 'props-crumble', 0).setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1));
    this.drawCrumbles();

    // GDD-LIFE-05: the Siete vidas gastadas screen, over the level and under the HUD and the touch buttons (so Jump stays
    // pressable). Hidden until the last life is spent. GDD-ART-07: a panel over the dimmed level.
    const gameOverDim = this.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, uiColour(UI_LOOK.night), UI_PANEL.dim).setOrigin(0);
    const gameOverPanel = new UiPanel(this, UI_PANEL.gameOver.w);
    gameOverPanel.place(panelBox(UI_PANEL.gameOver, UI_PANEL.gameOver.bottom));
    // The seven lives lost, the HUD's at twice their size (28 x 26 game px), 27 px apart and centred together.
    const lostLeft = (BASE_WIDTH - ((LIVES_MAX - 1) * 27 + 28)) / 2;
    const lost = Array.from({ length: LIVES_MAX }, (_, i) => uiImage(this, 'life', 1).setPosition(lostLeft + i * 27, 118).setScale(2 / ART_SCALE));
    this.gameOverTitle = new PixelText(this, BASE_WIDTH / 2, 92, 'Siete vidas gastadas', SCREEN_TITLE).setOrigin(0.5, 0);
    // Below the lives (user, 2026-10-22): "Game over", then the prompt.
    this.gameOverSubtitle = new PixelText(this, BASE_WIDTH / 2, 156, 'Game over', { color: UI_LOOK.gold }).setOrigin(0.5, 0);
    this.gameOverPrompt = new PixelText(this, BASE_WIDTH / 2, 172, 'Press any button to Retry', { color: UI_LOOK.dim }).setOrigin(0.5, 0);
    this.gameOver = this.add.container(0, 0, [gameOverDim, ...gameOverPanel.objects, ...lost, this.gameOverTitle, this.gameOverSubtitle, this.gameOverPrompt]).setScrollFactor(0).setDepth(9).setVisible(false);

    // GDD-UI-02: the level clear screen, built like the game-over screen: over the level, under the HUD and the touch buttons.
    // Hidden until the exit is reached.
    // The dim is its own object at depth 9, so Poncho (9.1) is drawn above it and under the panel, the lines and the menu (9.2), which are in the container.
    this.clearVeil = this.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, uiColour(UI_LOOK.night), UI_PANEL.dim).setOrigin(0).setScrollFactor(0).setDepth(9).setVisible(false);
    this.clearPanel = new UiPanel(this, UI_PANEL.results.w);
    this.clearTitle = new PixelText(this, BASE_WIDTH / 2, 62, 'Level clear!', SCREEN_TITLE).setOrigin(0.5, 0);
    // GDD-ART-07: the medal and the lines beside it, `drawClear` placing their x once the widths are known. The capitals' tops are 92, 108
    // and 124, the icons centred on their line's capitals and the medal's drawing from 87.
    this.clearSpool = this.add.image(0, 96, 'props-hilo', hiloHudFrame()).setOrigin(0, 0.5).setScale(1 / ART_SCALE);
    this.clearHilos = new PixelText(this, 0, 92, '').setOrigin(0, 0);
    this.clearClock = uiImage(this, 'clock').setOrigin(0, 0.5).setPosition(0, 112);
    this.clearTime = new PixelText(this, 0, 108, '').setOrigin(0, 0);
    this.clearTimeMore = new PixelText(this, 0, 108, '').setOrigin(0, 0);
    this.clearMedal = uiImage(this, 'medal').setPosition(0, 87);
    this.clearMedalText = new PixelText(this, 0, 124, '').setOrigin(0, 0);
    this.clearMedalMore = new PixelText(this, 0, 124, '', { color: UI_LOOK.gold }).setOrigin(0, 0);
    // The results menu, drawn like the pause menu; it shows from 1.0 s on, and not while the pause menu is over the screen.
    this.resultsPlates = new RowPlates(this, 'row', 3);
    this.resultsItems = {
      next: new PixelText(this, 0, 0, 'Next level'),
      retry: new PixelText(this, 0, 0, 'Retry'),
      map: new PixelText(this, 0, 0, 'Map'),
    };
    this.clearScreen = this.add
      .container(0, 0, [
        ...this.clearPanel.objects,
        this.clearTitle,
        this.clearSpool,
        this.clearHilos,
        this.clearClock,
        this.clearTime,
        this.clearTimeMore,
        this.clearMedal,
        this.clearMedalText,
        this.clearMedalMore,
        ...this.resultsPlates.objects,
        ...Object.values(this.resultsItems),
      ])
      .setScrollFactor(0)
      .setDepth(9.2)
      .setVisible(false);

    // GDD-UI-05: the tutorial tip's text box, top middle under the HUD, under the screens (depth 8), and its highlight in the level.
    this.tipBg = this.add.graphics();
    this.tipText = new PixelText(this, BASE_WIDTH / 2, TIPS.boxTop + TIPS.boxPad, '', { outline: null, wrap: TIPS.wrapPx, align: 'center' }).setOrigin(0.5, 0);
    this.tipBox = this.add.container(0, 0, [this.tipBg, this.tipText]).setScrollFactor(0).setDepth(8).setVisible(false);
    this.tipGfx = this.add.graphics().setDepth(6);

    // GDD-MOV-06, GDD-ART-04: the container sits at the middle of the body box; the frame stands on its feet (bottom row at the box's
    // bottom), scaled from art pixels to game pixels.
    this.body = this.add
      .container(this.run.player.x, this.run.player.y - HITBOX.height / 2, [
        (this.bodySprite = this.add.image(0, HITBOX.height / 2, 'poncho', ponchoFrame('idle')).setOrigin(0.5, 1).setScale(1 / ART_SCALE)),
        (this.clingGfx = this.add.graphics().setVisible(false)),
      ])
      .setDepth(3);

    const kb = this.input.keyboard;
    if (!kb) throw new Error('Keyboard input is unavailable');
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: [kb.addKey(K.LEFT), kb.addKey(K.A)],
      right: [kb.addKey(K.RIGHT), kb.addKey(K.D)],
      jump: [kb.addKey(K.SPACE), kb.addKey(K.Z), kb.addKey(K.UP), kb.addKey(K.W)],
      claw: [kb.addKey(K.X), kb.addKey(K.J)],
      fuego: [kb.addKey(K.C), kb.addKey(K.K)],
    };
    // Down would scroll the page; the pause menu reads it (and S) from raw events (GDD-UI-02).
    kb.addCapture([K.DOWN, K.S]);
    // The Key 'down' event fires for a press even when it ends before the next frame. It can fire twice for one press, and
    // repeats fire it too (L-006), but pressing a latch again changes nothing, so only latch presses may hang on it.
    for (const k of this.keys.jump) k.on('down', () => this.jumpLatch.press());
    for (const k of this.keys.claw) k.on('down', () => this.clawLatch.press());
    for (const k of this.keys.fuego) k.on('down', () => this.fuegoLatch.press());
    for (const k of this.keys.left) k.on('down', () => this.leftLatch.press());
    for (const k of this.keys.right) k.on('down', () => this.rightLatch.press());

    // GDD-CTL-03: on-screen buttons on touch devices, merged with the keyboard below.
    this.touch = new TouchControls(this);
    this.touch.setPauseTap(() => {
      this.pauseEvents.push('button');
    });

    // GDD-ART-07: the bars beside the picture, made with the scene and removed with it, as the touch buttons are.
    this.sideBars = new SideBars();
    const removeBars = () => this.sideBars.destroy();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, removeBars);
    this.events.once(Phaser.Scenes.Events.DESTROY, removeBars);

    // GDD-UI-01: the hilo counter in the top right, left of the touch pause button where there is one.
    this.hiloIcon = this.add.image(0, 0, 'props-hilo', hiloHudFrame()).setScale(1 / ART_SCALE).setScrollFactor(0).setDepth(10);
    this.hiloText = new PixelText(this, 0, HILO_HUD.textTop, '').setOrigin(1, 0).setScrollFactor(0).setDepth(10);
    this.drawHiloCounter();

    // GDD-UI-02: the pause screen, over the level and the Siete vidas gastadas screen, under the HUD and the touch buttons
    // (so the pause button stays there to resume with).
    // GDD-ART-07: the level dimmed under a panel that holds the title and the menu.
    const dim = this.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, uiColour(UI_LOOK.night), UI_PANEL.dim).setOrigin(0);
    this.pausePanel = new UiPanel(this, UI_PANEL.pause.w);
    this.pauseTitle = new PixelText(this, BASE_WIDTH / 2, UI_PANEL.pause.titleTop, 'Paused', SCREEN_TITLE).setOrigin(0.5, 0);
    // Upright, the whole level is drawn small, so the prompts are set at twice the text size.
    const uprightPrompt = { size: 2, align: 'center' } as const;
    this.pausePrompt = new PixelText(this, BASE_WIDTH / 2, UI_PANEL.pause.prompt.top, '', { ...uprightPrompt, wrap: UI_PANEL.pause.prompt.wrap }).setOrigin(0.5, 0);
    const rowText = (text: string) => new PixelText(this, 0, 0, text, { color: UI_LOOK.dim });
    this.pausePlates = new RowPlates(this, 'row', 3);
    this.pauseItems = {
      resume: rowText('Resume'),
      settings: rowText('Settings'),
      map: rowText('Map'),
    };
    this.pauseScreen = this.add.container(0, 0, [dim, ...this.pausePanel.objects, this.pauseTitle, this.pausePrompt, ...this.pausePlates.objects, this.pauseItems.resume, this.pauseItems.settings, this.pauseItems.map]).setScrollFactor(0).setDepth(9.5).setVisible(false);

    // GDD-UI-02: the settings screen, opened from the pause menu (under the HUD and the touch buttons, like the pause screen) or
    // from the title menu (over everything, like the title screen, but the touch buttons' preview, GDD-CTL-03). It replaces the menu it
    // was opened from.
    const settingsDim = this.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, uiColour(UI_LOOK.night), UI_PANEL.dim).setOrigin(0);
    // GDD-ART-07: the rows fill the height, so this panel has only the top band and runs to the screen's bottom.
    const settingsPanel = new UiPanel(this, UI_PANEL.settings.w, false);
    settingsPanel.place(panelBox(UI_PANEL.settings, BASE_HEIGHT));
    this.settingsTitle = new PixelText(this, BASE_WIDTH / 2, SETTINGS_MENU.titleY, 'Settings', SCREEN_TITLE);
    this.settingsPrompt = new PixelText(this, BASE_WIDTH / 2, 146, '', { ...uprightPrompt, wrap: 260 }).setOrigin(0.5, 0);
    this.settingsPlates = new RowPlates(this, 'row-wide', rowsThatFit(SETTINGS_MENU.rowHeight));
    this.settingsLabels = {
      master: rowText('Master volume').setOrigin(0, 0.5),
      effects: rowText('Effects volume').setOrigin(0, 0.5),
      language: rowText('Language').setOrigin(0, 0.5),
      buttonOpacity: rowText('Button opacity').setOrigin(0, 0.5),
      layout: rowText('Layout').setOrigin(0, 0.5),
      movement: rowText('Movement').setOrigin(0, 0.5),
      shake: rowText('Screen shake').setOrigin(0, 0.5),
      back: rowText('Back'),
    };
    // "<" and ">" for the two volume rows, the language row, the Button opacity row, the Layout row, the Movement row and the Screen shake row, left then right, row by row.
    this.settingsArrows = ['<', '>', '<', '>', '<', '>', '<', '>', '<', '>', '<', '>', '<', '>'].map(rowText);
    // GDD-UI-02: the chosen language's own name, where a volume row's bars are.
    this.settingsLanguageValue = rowText('');
    // GDD-CTL-03: the Button opacity step's name, in the same place.
    this.settingsOpacityValue = rowText('');
    // GDD-CTL-03: the Layout step's name, in the same place.
    this.settingsLayoutValue = rowText('');
    // GDD-CTL-03, GDD-UI-02: the Movement step's name (Buttons or Stick), in the same place.
    this.settingsMovementValue = rowText('');
    // GDD-UI-02: the Screen shake step's name (On or Off), in the same place.
    this.settingsShakeValue = rowText('');
    this.settingsBars = this.add.graphics();
    this.settingsScreen = this.add
      .container(0, 0, [settingsDim, ...settingsPanel.objects, this.settingsTitle, this.settingsPrompt, ...this.settingsPlates.objects, ...Object.values(this.settingsLabels), ...this.settingsArrows, this.settingsLanguageValue, this.settingsOpacityValue, this.settingsLayoutValue, this.settingsMovementValue, this.settingsShakeValue, this.settingsBars])
      .setScrollFactor(0)
      .setDepth(9.5)
      .setVisible(false);
    // Escape or P pauses and resumes; a tap or click anywhere off the menu rows resumes; the touch pause button does both. The keys are read
    // from raw browser events, one per press with auto-repeat ignored: Phaser's Key 'down' event can fire again on the
    // release when a press and release land in one frame (L-006), and here every extra event would toggle the pause back.
    // The menu keys (Up or W, Down or S choose; Left or A, Right or D change a volume; Enter, Space or Z pick) are read the same
    // way (GDD-UI-02). The game reads Left, Right, Space and the rest as buttons too, from its own latches.
    const onPauseKey = (e: KeyboardEvent) => {
      this.device = 'keyboard'; // GDD-UI-05: any key press, a repeat too
      if (e.repeat) return;
      // By keyCode, the key's label, as Phaser matches the other keys: on Dvorak or Colemak the P key still pauses.
      const code = e.keyCode;
      if (code === K.ESC || code === K.P) this.pauseEvents.push('key');
      if (code === K.UP || code === K.W) this.pauseEvents.push('menuUp');
      if (code === K.DOWN || code === K.S) this.pauseEvents.push('menuDown');
      if (code === K.LEFT || code === K.A) this.pauseEvents.push('menuLeft');
      if (code === K.RIGHT || code === K.D) this.pauseEvents.push('menuRight');
      if (code === K.ENTER || code === K.SPACE || code === K.Z) this.pauseEvents.push('pick');
    };
    window.addEventListener('keydown', onPauseKey);
    // GDD-UI-02: a key held down since the level before (the pick on its results menu) shows here only as auto-repeats,
    // which would press it. They are kept from Phaser, read first in the capture phase, so the key counts as up until it is
    // released and pressed again, like a key held through a resume. Its default (scrolling the page) is stopped as Phaser does.
    const onKeyDownFirst = (e: KeyboardEvent) => {
      if (!e.repeat) this.keysPressedHere.add(e.keyCode);
      else if (!this.keysPressedHere.has(e.keyCode)) {
        this.device = 'keyboard'; // GDD-UI-05, as in onPauseKey, which this event does not reach
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const onKeyUpFirst = (e: KeyboardEvent) => this.keysPressedHere.delete(e.keyCode);
    window.addEventListener('keydown', onKeyDownFirst, { capture: true });
    window.addEventListener('keyup', onKeyUpFirst, { capture: true });
    // A pointer is classified by where it went down on every menu at once, never by the state: an Escape and a tap in one frame apply
    // in order, and the state each reaches decides which menu reads the tap.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      // The canvas is ART_SCALE times the game pixels the layouts are in (GDD-ART-01).
      const at = gamePoint(p);
      if (p.wasTouch) this.device = 'touch'; // GDD-UI-05: a finger, not a mouse click
      // GDD-UI-02: a tap on the pause button is told to the scene by the touch controls' own listener (`setPauseTap`), which also sees a
      // tap on a bar beside the picture, so it is not read again here, nor as a tap on a menu at that place.
      if (this.touch.isPauseButton(at.x, at.y)) return;
      const k = this.scale.displaySize.width / BASE_WIDTH;
      // GDD-UI-02: the settings list as drawn last: an arrow's tap box first, else the rows shown at their shown places.
      const all = layoutSettingsMenu(k);
      const fit = rowsThatFit(all[0]!.h);
      const first = this.settingsFirst;
      const arrow = scrollArrowAt(scrollArrows(all, first, fit, k), at.x, at.y);
      // GDD-UI-06: the player chip and the rows of the player screen, as drawn last.
      const tapped = this.playerView?.tapAt(at.x, at.y, k);
      this.pauseEvents.push({
        pause: pauseMenuItemAt(layoutPauseMenu(k), at.x, at.y),
        title: tapped?.chip ? 'chip' : titleMenuItemAt(layoutTitleMenu(k, this.title.hasContinue), at.x, at.y),
        results: resultsMenuItemAt(layoutResultsMenu(k, this.clearShift), at.x, at.y),
        settings: arrow ? { row: arrowTapTarget(arrow, first, fit, all.length).row, side: null } : settingsTapAt(shownSettingsRows(all, first, fit), at.x, at.y),
        player: tapped?.player ?? null,
      });
    });
    // It pauses by itself when the tab or window loses focus, or a phone is turned upright, and never resumes by itself.
    const onBlur = () => this.pauseEvents.push('blur');
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onBlur();
    };
    const touchDevice = this.sys.game.device.input.touch;
    this.device = initialDevice(touchDevice);
    let upright = false;
    const onResize = () => {
      const now = isPortrait(window.screen.orientation?.type, window.innerWidth, window.innerHeight, touchDevice);
      if (now !== upright) this.pauseEvents.push(now ? 'portrait' : 'landscape');
      upright = now;
    };
    onResize();
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize);
    const removeListeners = () => {
      window.removeEventListener('keydown', onPauseKey);
      window.removeEventListener('keydown', onKeyDownFirst, { capture: true });
      window.removeEventListener('keyup', onKeyUpFirst, { capture: true });
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
    // A scene removed for the next level (`startNext`) is destroyed without a shutdown, so both events clean up.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, removeListeners);
    this.events.once(Phaser.Scenes.Events.DESTROY, removeListeners);
    // GDD-BOS-04: the armour's loop is the sound manager's, which outlives the scene, so the scene stops it (a destroy stops it, and is safe twice) on leaving the level, and when it is replaced for the next.
    // It is made once the sounds are in (`loadSounds`).
    const hushArmour = () => {
      this.armourLoop?.destroy();
      this.armourLoop = null;
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, hushArmour);
    this.events.once(Phaser.Scenes.Events.DESTROY, hushArmour);

    // GDD-UI-02, GDD-ART-07: the title screen, over everything: the level standing still in full colour between two serape bands,
    // with no HUD and no Poncho of its own (`hideBehindTitle`). The touch buttons are hidden while it is up.
    const bandTop = uiBand(this, 'band-top', 0, 0, BASE_WIDTH);
    const bandBottom = uiBand(this, 'band-bottom-plain', 0, 256, BASE_WIDTH);
    const logo = uiImage(this, 'logo').setPosition(TITLE_LOGO.x, TITLE_LOGO.y);
    this.titleSubtitle = new PixelText(this, TITLE_LOGO.subtitleX, TITLE_LOGO.subtitleTop, 'Siete Vidas', { size: 2, color: UI_LOOK.gold, shadow: UI_LOOK.crimson }).setOrigin(0.5, 0);
    // His standing frame beside the logo, larger than in the level.
    this.titlePoncho = this.add.container(TITLE_PONCHO.x, TITLE_PONCHO.feetY, [
      (this.titlePonchoSprite = this.add.image(0, 0, 'poncho', ponchoFrame('idle')).setOrigin(0.5, 1).setScale(TITLE_PONCHO.scale / ART_SCALE)),
    ]);
    this.titlePromptText = new PixelText(this, BASE_WIDTH / 2, 190, '', uprightPrompt);
    // The title menu, drawn like the pause menu; upright it gives way to the prompt.
    this.titlePlates = new RowPlates(this, 'row', 4);
    this.titleItems = {
      continue: rowText('Continue'),
      start: rowText('Start'),
      map: rowText('Map'),
      settings: rowText('Settings'),
    };
    this.titleScreen = this.add
      .container(0, 0, [bandTop, bandBottom, logo, this.titleSubtitle, this.titlePoncho, this.titlePromptText, ...this.titlePlates.objects, this.titleItems.continue, this.titleItems.start, this.titleItems.map, this.titleItems.settings])
      .setScrollFactor(0)
      .setDepth(11);
    this.playerView = CHAIN_FEATURES ? new PlayerView(this) : null;
    this.drawTitle();
    this.applyLanguage();

    let hook: PonchoDebug | null = null;
    if (import.meta.env.DEV) {
      hook = {
        state: () => this.run.player,
        ticks: () => this.ticks,
        peakRise: () => this.lastPeak,
        lives: () => this.run.lives.lives,
        phase: () => this.run.phase,
        phaseSince: () => this.phaseSince,
        gameOverDrawn: () => ({ shown: this.gameOver.visible, title: this.gameOverTitle.text, subtitle: this.gameOverSubtitle.text, prompt: this.gameOverPrompt.visible, promptText: this.gameOverPrompt.text }),
        clearDrawn: () => {
          const resultsMarkerY = this.resultsPlates.chosenY();
          return {
            shown: this.clearScreen.visible,
            title: this.clearTitle.text,
            hilos: this.clearHilos.text,
            time: [this.clearTime.text, this.clearTimeMore.text].filter(Boolean).join('  '),
            medal: [this.clearMedalText.text, this.clearMedalMore.text].filter(Boolean).join('  '),
            medalColour: this.clearMedalText.color,
            lines: this.clearLinesVisible(),
            discX: this.clearMedal.x + this.clearMedal.displayWidth / 2,
            textX: this.clearMedalText.x,
            medalWidth: this.clearMedalText.textWidth,
            panel: drawnPanel(this.clearPanel, this.clearTitle, this.clearScreen.y),
            menu: {
              shown: this.clearScreen.visible && this.resultsItems.next.visible,
              items: [this.resultsItems.next.text, this.resultsItems.retry.text, this.resultsItems.map.text],
              colors: [this.resultsItems.next, this.resultsItems.retry, this.resultsItems.map].map((t) => t.color),
              chosen: resultsMarkerY !== null && this.results !== null ? this.results.choice : null,
              markerY: resultsMarkerY === null ? null : resultsMarkerY + this.clearScreen.y,
            },
          };
        },
        resultsMenu: () => this.resultsRows,
        clearReveal: () => this.clearRevealLog,
        level: () => this.entry.id,
        camera: () => ({ scrollX: this.scrollX, viewX: this.cameras.main.getWorldPoint(0, 0).x, scrollY: this.drawnCameraY, viewY: this.cameras.main.scrollY, stepY: this.cameraY.y, fromY: this.prevCameraY, lead: this.cartLead, leadDrawn: this.drawnCartLead, look: this.cameraY.look }),
        backdrop: () => this.scenery.backdrop(),
        backdropLayout: () => this.scenery.backdropLayout(),
        scenery: () => this.scenery.drawn(),
        groundFrame: (tx, ty) => this.scenery.groundFrame(tx, ty),
        groundShown: () => this.scenery.groundShown(),
        backWall: () => this.scenery.backWall(),
        backWallFrame: (tx, ty) => this.scenery.backWallFrame(tx, ty),
        plants: () => this.scenery.plants(),
        tip: () => this.tipPainted,
        tipsDone: () => this.tipsDoneNow,
        wrapTip: (text) => this.tipText.getWrappedText(text),
        placeholderLines: () => this.placeholderLines,
        veladoraDrawn: () => Boolean(this.veladoraImage?.visible),
        exitDrawn: () => Boolean(this.exitImage?.visible),
        invulnerable: () => this.run.invulnerable,
        bodyVisible: () => this.body.visible,
        bodyAlpha: () => this.body.alpha,
        bodyPose: () => ({ x: this.body.x, y: this.body.y + HITBOX.height / 2, rotation: this.body.rotation }),
        clearLayers: () => ({ veil: this.clearVeil.depth, poncho: this.body.depth, lines: this.clearScreen.depth, veilShown: this.clearVeil.visible }),
        ponchoSprite: () => ({
          frame: Number(this.bodySprite.frame.name),
          look: ponchoLookAt(Number(this.bodySprite.frame.name)),
          flipX: this.bodySprite.flipX,
          width: this.bodySprite.displayWidth,
          height: this.bodySprite.displayHeight,
          bottom: this.body.y + this.bodySprite.y,
          centerX: this.body.x + this.bodySprite.x,
        }),
        hudFilled: () => this.hudFilled,
        hudCracking: () => this.cracksDrawn,
        hudPulse: () => this.pulseDrawn,
        hudOutlines: () => this.lifeSpritesDrawn.map((l) => ({ ...l, x: l.x + this.hud.x, y: l.y + this.hud.y })),
        pause: (on) => {
          this.paused = on;
        },
        playerPause: () => this.pauseState,
        pauseDrawn: () => {
          const { resume, settings, map } = this.pauseItems;
          const markerY = this.pausePlates.chosenY();
          return {
            shown: this.pauseScreen.visible,
            title: this.pauseTitle.text,
            prompt: this.pausePrompt.text,
            promptSize: capHeight(this.pausePrompt),
            panel: drawnPanel(this.pausePanel, this.pauseTitle),
            menu: {
              shown: this.pauseScreen.visible && resume.visible,
              items: [resume.text, settings.text, map.text],
              colors: [resume, settings, map].map((t) => t.color),
              chosen: markerY === null ? null : this.pauseState.choice,
              markerY,
            },
          };
        },
        pauseMenu: () => this.pauseRows,
        titleDrawn: () => {
          const { start, map, settings } = this.titleItems;
          const texts = (this.title.hasContinue ? [this.titleItems.continue, start, map, settings] : [start, map, settings]);
          // GDD-UI-06: the tag, red, stands for the chip chosen.
          const chipChosen = this.playerView?.drawn().chip.chosen === true;
          const markerY = chipChosen ? this.playerView!.drawn().chip.box!.textY : this.titlePlates.chosenY();
          return {
            shown: this.titleScreen.visible,
            title: 'PONCHO', // GDD-ART-07: the logo is a picture
            subtitle: this.titleSubtitle.text,
            prompt: this.titlePromptText.text,
            promptSize: capHeight(this.titlePromptText),
            ponchoShown: this.titleScreen.visible && this.titlePoncho.visible,
            ponchoBottom: this.titlePoncho.y + this.titlePonchoSprite.y,
            ponchoRight: this.titlePoncho.x + this.titlePonchoSprite.x + this.titlePonchoSprite.displayWidth / 2,
            menu: {
              shown: this.titleScreen.visible && start.visible,
              items: texts.map((t) => t.text),
              colors: texts.map((t) => t.color),
              chosen: markerY === null ? null : this.title.choice,
              markerY,
            },
          };
        },
        titleMenu: () => this.titleRows,
        playerDrawn: () => this.playerView?.drawn() ?? null,
        setWalletSigner: (signer) => {
          if (CHAIN_FEATURES) setWalletSigner(signer);
        },
        savedRun: () => this.savedRun,
        clock: () => this.run.clock,
        settingsDrawn: () => this.settingsPainted,
        settingsMenu: () => this.settingsRows,
        settingsScroll: () => this.settingsScrollPainted,
        settings: () => this.settings,
        tutorialPlayed: () => this.tutorialPlayed,
        drawAt: (alpha) => {
          if (!this.paused) throw new Error('drawAt() needs the game paused');
          this.renderPlatforms(alpha);
          this.renderBlocks(alpha);
          this.renderCarts(alpha);
          this.renderLianas(alpha);
          this.drawEnemies();
          this.renderBody(alpha);
          this.followBody(alpha);
        },
        tick: (n) => {
          if (!this.paused) throw new Error('tick() needs the game paused');
          for (let i = 0; i < n; i++) this.loopTick({ move: 0, jumpHeld: false });
        },
        step: (n, input = { move: 0, jumpHeld: false }) => {
          if (!this.paused) throw new Error('step() needs the game paused');
          for (let i = 0; i < n; i++) this.simStep(input);
          this.drawHud();
          this.drawCrumbles();
          if (this.level.catorce) this.drawCatorce();
          this.drawTacos();
          this.drawHilos();
          this.drawHiloCounter();
          this.drawPinatas();
          this.drawItems();
          this.drawDoorsAndKeys();
          this.drawFragiles();
          this.renderPlatforms(1);
          this.market?.draw(this.run);
          this.renderBlocks(1);
          this.renderCarts(1);
          this.renderLianas(1);
          this.drawEnemies();
          // The bosses and the bar too: read right after a step, they were the last frame's on a slow machine (L-042).
          this.drawBossBar();
          this.drawBoss();
          this.drawEstrella();
          this.renderBody(1); // draw now, so a test that reads the picture right away sees this step
          this.followBody(1);
          this.drawCenote();
          this.drawOfrendas();
          this.drawVeladora();
          this.drawExit();
          this.drawGameOver();
          this.drawClear();
          this.drawTip();
        },
        ofrendas: () => this.level.ofrendas.map((o, i) => ({ id: o.id, x: o.x, used: Number(this.ofrendaImages[i]!.frame.name) > 0 })),
        platforms: () => this.level.platforms.map((p) => platformAt(p, this.run.platformTick)),
        blocks: () => (this.level.blocks ?? []).map((b) => blockAt(b, this.run.platformTick)),
        carts: () =>
          (this.level.rails ?? []).map((r, i) => {
            const c = this.run.carts[i]!;
            if (this.cartHeldDrawn[i]) {
              // The scoring cart a hit holds is gone in the run and drawn at its touch box: read back from its drawn back image (GDD-BOS-04, L-010).
              const box = drawnBox(this.cartBackImages[i]!);
              return { phase: c.phase, held: true, x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0, flip: this.cartBackImages[i]!.flipX, ...this.cartLooks(i) };
            }
            if (this.cartHoistDrawn[i]) {
              // The cart the hoist is lowering is gone in the run and drawn at the hoist's pose: read back from its drawn back image (GDD-BOS-04, L-010).
              const box = drawnBox(this.cartBackImages[i]!);
              return { phase: c.phase, hoist: true, x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0, flip: this.cartBackImages[i]!.flipX, empty: c.empty ?? 0, ...this.cartLooks(i) };
            }
            if (c.phase === 'gone') return { phase: c.phase };
            const fell = fallingBox(r, c);
            const back = this.cartBackImages[i]!;
            const drawn = { ...this.cartLooks(i), m: c.m, ...(back.visible ? { at: { x: back.x, y: back.y } } : {}) };
            return fell ? { ...fell, phase: c.phase, ...drawn } : { ...cartFloor(r, c), phase: c.phase, angle: this.cartAngles[i] ?? 0, ...drawn };
          }),
        hoistDrawn: () =>
          this.hoistChainImages.map((chain, i) => {
            const sling = this.hoistSlingImages[i]!;
            // The chain's visible part: its crop's rows (from the beam down to the hook's top when the crop is the frame's bottom rows).
            return {
              chain: chain.visible ? { ...croppedBox(chain), depth: chain.depth } : null,
              sling: sling.visible ? { ...drawnBox(sling), depth: sling.depth } : null,
            };
          }),
        rails: () => {
          const frames = (names: readonly string[]) => this.railImages.filter((im) => im.texture.key === textureKey('sierra', 'rail') && names.includes(RAIL_FRAMES[Number(im.frame.name)]!)).length;
          const of = (sheet: string) => this.railImages.filter((im) => im.texture.key === textureKey('sierra', sheet)).length;
          return { tiles: frames(['level', 'slopeUp', 'slopeDown', 'broken']), trestleBents: frames(['bentLevel', 'bentUp', 'bentDown']), buffers: of('buffer'), posts: of('post'), brokenEnds: frames(['broken']) };
        },
        crumbles: () => this.level.crumbles.map((c, i) => ({ ...c, ...this.run.crumbles[i]!, ...this.crumblesDrawn[i]! })),
        cenote: () => this.cenote?.drawn ?? null,
        selva: () => this.selva?.drawn ?? null,
        balam: () => this.run.balam ?? null,
        balamDrawn: () => this.balam?.drawn ?? null,
        setBalam: (hits, more = {}) => {
          if (!this.level.balam) return;
          this.devRun({ ...this.run, balam: { ...balamStart(this.level.balam, hits), ...more } });
        },
        ronca: () => this.run.ronca ?? null,
        roncaDrawn: () => this.ronca?.drawn ?? null,
        setRonca: (hits, more = {}) => {
          if (!this.level.ronca) return;
          this.devRun({ ...this.run, ronca: { ...roncaStart(this.level.ronca, hits), ...more } });
        },
        market: () => ({
          ...(this.market?.drawn ?? { awnings: [], rollos: [] }),
          chain: this.run.player.awningChain ?? 0,
          gone: [...this.run.awningsGone],
          unrolled: this.run.rollos.map((r) => r.steps),
          bounce: this.run.awningBounce,
        }),
        checkpoint: () => this.run.checkpoint,
        power: () => this.run.power,
        tacosDrawn: () => this.tacosPainted,
        hilos: () => ({
          taken: hilosCollected(this.run.hilosTaken),
          total: this.level.hilos?.length ?? 0,
          drawn: this.hiloImages.filter((img) => img.visible && img.alpha === 1).length,
          // L-025: `drawHilos` only sets `alpha < 1` on saved hilos, which always stay visible (`!taken || saved`).
          faded: this.hiloImages.filter((img) => img.alpha < 1).length,
        }),
        progress: () => this.progress,
        hudHilos: () => ({ text: this.hiloText.text, right: this.hiloText.x, top: this.hiloText.y, iconX: this.hiloIcon.x }),
        heldTacoVisible: () => this.heldImage.visible,
        heldDrawn: () => (this.heldImage.visible ? { look: ITEM_LOOKS.held[Number(this.heldImage.frame.name)]!, x: this.heldImage.x, y: this.heldImage.y, alpha: this.heldImage.alpha } : null),
        fxDrawn: () => (this.fxImage.visible ? [{ look: ITEM_LOOKS.fx[Number(this.fxImage.frame.name)]!, x: this.fxImage.x, y: this.fxImage.y }] : []),
        hudPowerIcon: () => this.hudPower !== 'base',
        heldPowerDrawn: () => this.heldPower,
        hudPowerDrawn: () => this.hudPower,
        fireballs: () => this.run.fireballs.length,
        spits: () => this.spits,
        fireballAt: () => this.run.fireballs.map((f) => ({ x: f.x, y: f.y })),
        fireballsDrawn: () => this.fireballsPainted,
        enemies: () => this.run.enemies.map((e, i) => ({ x: e.x, y: e.flight?.y ?? e.loop?.y ?? e.frog?.y ?? e.fish?.y ?? e.thread?.y ?? feetOf(this.level.enemies[i]!, e), alive: e.alive, dir: e.dir, phase: enemyPhase(e), ...(e.ride ? { ride: { phase: e.ride.phase, t: e.ride.t } } : {}) })),
        enemiesDrawn: () => this.enemiesPainted,
        enemySheetsLoaded: () => Object.keys(ENEMY_PNGS).filter((sheet): sheet is Sheet => this.textures.exists(`enemy-${sheet}`)),
        defeatsDrawn: () => this.defeatsPainted,
        boss: () => {
          const b = this.run.boss;
          return b ? { x: b.x, y: b.y, dir: b.dir, mode: b.mode, age: b.age, hits: b.hits, tx: b.tx, ty: b.ty } : null;
        },
        bossDrawn: () => this.bossPainted,
        bossCrownDrawn: () => this.crownPainted,
        fruit: () => this.run.fruit.map((f) => ({ x: f.x, y: f.y, landed: f.landed })),
        fruitDrawn: () => this.fruitPainted,
        rocks: () => this.run.rocks.map((r) => ({ x: r.x, y: r.y, mode: r.mode })),
        rocksDrawn: () => this.rocksPainted,
        bossBar: () => ({ shown: this.bossName.visible, name: this.bossName.text, nameY: this.bossName.y, pips: this.bossPipsPainted, outlines: this.bossOutlinesPainted, pipTop: bossPipBoxes(1, hasLowBar(levelBoss(this.level)) ? 0 : undefined)[0]!.y + this.bossBarGfx.y }),
        setBoss: (hits) => {
          if (!this.level.boss) return;
          this.devRun({ ...this.run, boss: bossStart(this.level.boss, hits), fruit: [] });
        },
        estrella: () => {
          const e = this.run.estrella;
          return e ? { x: e.x, y: e.y, mode: e.mode, age: e.age, hits: e.hits, tx: e.tx, ty: e.ty, tore: e.tore } : null;
        },
        estrellaDrawn: () => this.estrellaPainted,
        tejocotes: () => this.run.tejocotes.map((t) => ({ x: t.x, y: t.y, wait: t.wait })),
        tejocotesDrawn: () => this.tejocotesPainted,
        setEstrella: (hits) => {
          if (!this.level.estrella) return;
          this.devRun({ ...this.run, estrella: estrellaStart(this.level.estrella, hits), tejocotes: [] });
        },
        catorce: () => {
          const c = this.run.catorce;
          return c ? { x: c.x, mode: c.mode, age: c.age, hits: c.hits, dir: c.dir, armoured: c.armoured, home: c.home.map((h) => h.phase) } : null;
        },
        catorceDrawn: () => this.catorcePainted,
        catorcePlateDrawn: () => this.catorcePlatePainted,
        catorceFxDrawn: () => this.catorceFxPainted,
        homeDrawn: () => this.homePainted,
        setCatorce: (hits) => {
          if (!this.level.catorce) return;
          this.devRun({ ...this.run, catorce: catorceStart(this.level.catorce, hits) });
          // The stops as the next step would have them (a phase 3 restart shows the right one broken at once, an earlier phase makes them whole), with no shake.
          this.catorceStops = stepCatorceStops(this.catorceStops, this.run, this.level.catorce).stops;
          this.catorceFx = [];
        },
        setCart: (i, phase, m, empty) => {
          if (this.run.carts[i] === undefined) return;
          this.devRun({ ...this.run, carts: this.run.carts.map((c, k) => (k === i ? { phase, m, ...(empty !== undefined ? { empty } : {}) } : c)) });
        },
        lianas: () =>
          (this.level.lianas ?? []).map((def, i) => {
            const state = this.run.lianas[i]!;
            const vine = this.lianaVineImages[i]!;
            const grip = this.lianaGripImages[i]!;
            const [middle, top, end] = [grip.getCenter(), vine.getTopCenter(), vine.getBottomCenter()];
            return {
              anchor: { x: def.x, y: def.y },
              length: def.length,
              ...state,
              grip: gripAt(def, state),
              drawn: {
                grip: { x: middle.x, y: middle.y },
                rotation: vine.rotation,
                vineTop: { x: top.x, y: top.y },
                vineEnd: { x: end.x, y: end.y },
                vineDepth: vine.depth,
                gripDepth: grip.depth,
                vineVisible: vine.visible,
                gripVisible: grip.visible,
                vineSize: { w: vine.displayWidth, h: vine.displayHeight },
                gripSize: { w: grip.displayWidth, h: grip.displayHeight },
              },
            };
          }),
        lianaTexturesLoaded: () => ['liana-vine', 'liana-grip'].map((name) => textureKey('selva', name)).filter((key) => this.textures.exists(key)),
        setStepRemainder: (fraction) => this.stepper.setRemainder(fraction),
        hangOn: (i, k, dir) => {
          const def = (this.level.lianas ?? [])[i];
          if (def === undefined) return;
          const held = { phase: 'held', k, dir } as const;
          const player = hang({ ...this.run.player, grounded: false, facing: dir }, { move: 0, jumpHeld: false }, def, held, i);
          // Off another liana he hangs from, it settles, as after a hit (`run.ts`): nobody is left holding it. The one he is hung on is set held
          // after, so a hang on the liana he already holds needs no exception (L-025). Only a held one is let go: a life lost on the catch step
          // waits out the respawn with his `liana` set and that liana free (`run.ts` keeps the catch's player and the step before's lianas). No
          // playtest reaches that state: lab-4l has no hazard near a grip (L-025).
          const from = this.run.player.liana;
          const freed = from !== undefined && this.run.lianas[from]?.phase === 'held' ? releaseLiana(this.run.lianas, from) : this.run.lianas;
          this.devRun({ ...this.run, player, lianas: freed.map((s, n) => (n === i ? held : s)) });
          // As a teleport: not drawn sliding from where he was. No camera cut: the camera follows him there (GDD-UI-04; L-025).
          this.prevPlayer = this.run.player;
          this.prevLianas = this.run.lianas;
        },
        // L-010, L-025: read back from bodySprite's drawn frame; stepPose returns 'idle' outside 'playing' (hidden wait, gameover), so body.visible needs no guard.
        glideDrawn: () => ponchoLookAt(Number(this.bodySprite.frame.name)).startsWith('glide'),
        clingDrawn: () => (this.clingGfx.visible ? this.clingPainted : 0),
        setPower: (power) => {
          this.devRun({ ...this.run, power });
          this.drawHud();
        },
        fantasma: () => this.run.fantasma,
        setFantasma: (steps) => {
          this.devRun({ ...this.run, fantasma: steps });
          this.renderBody(1);
        },
        glowDrawn: () => ({
          look: this.glowTone,
          colour: this.glowTone ? `#${this.glowCopies[0]!.tintTopLeft.toString(16).padStart(6, '0').toUpperCase()}` : null,
          copies: this.glowCopies.map((c) => ({ x: c.x, y: c.y, frame: Number(c.frame.name), visible: c.visible, flipX: c.flipX, alpha: c.alpha })),
          fx: this.glowSparks.filter((s) => s.visible).map((s) => ({ look: ITEM_LOOKS.glow[Number(s.frame.name)]!, x: s.x, y: s.y, alpha: s.alpha })),
        }),
        pinatasDrawn: () => this.pinataImages.map((img) => Number(img.frame.name) === 4),
        propsDrawn: () => {
          const iconFrame = Number(this.hiloIcon.frame.name);
          const velFrame = this.veladoraImage ? Number(this.veladoraImage.frame.name) : 0;
          const exitFrameNow = this.exitImage ? Number(this.exitImage.frame.name) : 0;
          return {
            hilos: this.hiloImages.map((img) => {
              const frame = Number(img.frame.name);
              return { frame, look: HILO_LOOKS[frame]!, visible: img.visible, alpha: img.alpha, x: img.x, y: img.y };
            }),
            hiloIcon: { frame: iconFrame, look: HILO_LOOKS[iconFrame]!, x: this.hiloIcon.x, y: this.hiloIcon.y, visible: this.hiloIcon.visible },
            veladora: this.veladoraImage ? { frame: velFrame, look: VELADORA_LOOKS[velFrame]!, visible: this.veladoraImage.visible, x: this.veladoraImage.x, y: this.veladoraImage.y } : null,
            ofrendas: this.ofrendaImages.map((img) => {
              const frame = Number(img.frame.name);
              return { frame, look: OFRENDA_LOOKS[frame]!, x: img.x, y: img.y };
            }),
            pinatas: this.pinataImages.map((img) => {
              const frame = Number(img.frame.name);
              return { frame, look: PINATA_LOOKS[frame]!, x: img.x, y: img.y };
            }),
            exit: this.exitImage ? { frame: exitFrameNow, look: EXIT_LOOKS[exitFrameNow]!, x: this.exitImage.x, y: this.exitImage.y } : null,
          };
        },
        props2: () => {
          const crumbleImgs = this.ledgeImages ?? this.crumbleImages ?? [];
          return {
            spikes: this.spikeImages.map((img) => ({ frame: Number(img.frame.name), look: (this.drawsRuinasThings() ? RUINAS_LOOKS : SPIKE_LOOKS)[Number(img.frame.name)]!, x: img.x, y: img.y, visible: img.visible })),
            springs: this.springImages.map((img) => ({ frame: Number(img.frame.name), look: SPRING_LOOKS[Number(img.frame.name)]!, x: img.x, y: img.y, visible: img.visible })),
            platforms: this.platformImages.map((tiles) => tiles.map((img) => ({ frame: Number(img.frame.name), look: PLATFORM_LOOKS[Number(img.frame.name)]!, x: img.x, y: img.y, visible: img.visible }))),
            blocks: this.blockImages.map((tiles) => tiles.map((img) => ({ frame: Number(img.frame.name), look: CRUSHER_LOOKS[Number(img.frame.name)]!, x: img.x, y: img.y, visible: img.visible }))),
            doors: this.doorImages.map((tiles) => tiles.map((img) => ({ frame: Number(img.frame.name), look: DOOR_LOOKS[Number(img.frame.name)]!, x: img.x, y: img.y, visible: img.visible }))),
            keys: this.keyImages.map((img) => ({ frame: Number(img.frame.name), look: KEY_LOOKS[Number(img.frame.name)]!, x: img.x, y: img.y, visible: img.visible })),
            hudKeys: this.hudKeyImages.map((img) => ({ frame: Number(img.frame.name), look: KEY_LOOKS[Number(img.frame.name)]!, x: img.x + this.hud.x, y: img.y + this.hud.y, visible: img.visible })),
            fragiles: this.fragileImages.map((img) => ({ frame: Number(img.frame.name), look: FRAGILE_LOOKS[Number(img.frame.name)]!, x: img.x, y: img.y, visible: img.visible })),
            crumbles: crumbleImgs.map((img) => ({ texture: img.texture.key, frame: Number(img.frame.name), look: CRUMBLE_LOOKS[Number(img.frame.name)]!, x: img.x, y: img.y, visible: img.visible })),
          };
        },
        itemsDrawn: () => this.itemsDrawn,
        keysHeld: () => this.run.keysHeld,
        keysDrawn: () => this.keyImages.filter((img) => img.visible).length,
        doorsDrawn: () => this.doorImages.map((tiles) => tiles.every((img) => !img.visible)),
        hudKeys: () => this.hudKeyImages.filter((img) => img.visible).length,
        claw: () => this.run.claw.phase,
        swings: () => this.swings,
        hitStop: () => ({ left: this.hold, held: this.heldTicks }),
        shake: () => (this.shake === null ? null : { px: this.shake.px, age: this.shake.age, dying: this.shake.dying, size: shakeSize(this.shake), offset: shakeOffset(this.shake, this.settings.shake === 'on') }),
        cameraScrollY: () => this.cameras.main.scrollY,
        backdropShifts: () => this.scenery.backdropShifts(),
        clawDrawn: () => this.clawPainted,
        swipeDrawn: () => (this.swipeImage.visible ? { look: ITEM_LOOKS.swipe[Number(this.swipeImage.frame.name)]!, x: this.swipeImage.x, y: this.swipeImage.y, flipX: this.swipeImage.flipX } : null),
        fragilesDrawn: () => this.fragileImages.filter((img) => img.visible).length,
        sfx: () => this.sfxLog,
        touch: () => this.touch.debug(),
        sfxLoaded: () => SFX_KEYS.every((key) => this.cache.audio.exists(key)),
        sfxPlayed: () => this.sfxPlayed,
        sfxLoops: () => this.sound.getAll('sfx-armour').filter((sound): sound is LoopRead => !sound.pendingRemove).map((sound) => ({ key: sound.key, playing: sound.isPlaying, loop: sound.loop, volume: sound.currentConfig.volume, starts: STARTS.get(sound) ?? 0 })),
        vibrations: () => this.vibrationLog,
        record: () => {
          const record = this.recorder?.record();
          return record ? writeRecord(record) : null;
        },
        runHash: () => stateHash(this.run),
        loseLife: () => this.setLives(loseLife(this.run.lives)),
        activateOfrenda: (id) => this.setLives(activateOfrenda(this.run.lives, id)),
        teleport: (x, y) => {
          // GDD-WLD-19: off a liana he hangs from, it settles, as after a hit (`run.ts`). Only a held one: a life lost on the catch step leaves his
          // `liana` set with that liana free through the respawn wait, which no playtest reaches (lab-4l has no hazard near a grip; L-025).
          const from = this.run.player.liana;
          const held = from !== undefined && this.run.lianas[from]?.phase === 'held';
          this.devRun({ ...this.run, player: { ...spawn(x, y), grounded: false }, lianas: held ? releaseLiana(this.run.lianas, from) : this.run.lianas });
          this.prevPlayer = this.run.player;
          this.cutCamera(); // GDD-UI-04: a dev teleport is a cut
        },
      };
      // Dev only: L loses a life, O activates a fresh ofrenda, V collects a fresh veladora.
      // Polled with JustDown, not 'keydown-X' events: Phaser 4.2.1 can fire those more than once when several
      // key events land in the same frame (see docs/LESSONS.md L-006).
      this.devKeys = { lose: kb.addKey(K.L), ofrenda: kb.addKey(K.O), veladora: kb.addKey(K.V) };
      // Centred under the controls line, clear of the title and of the hilo counter in the top right (GDD-UI-01).
      if (this.placeholderLines) this.add.text(BASE_WIDTH / 2, 58, 'dev: L lose life, O ofrenda, V veladora', { fontFamily: 'monospace', fontSize: '8px', color: '#9ba3c4' }).setOrigin(0.5);
    }
    // The playtests' hook comes with the sounds, so a playtest hears every one.
    this.loadSounds(() => {
      // A file that failed to load is no sound, and must not stop the game.
      if (this.cache.audio.exists('sfx-armour')) {
        this.armourLoop = this.sound.add('sfx-armour', { loop: true });
        this.armourLoop.on(Phaser.Sound.Events.PLAY, (sound: Phaser.Sound.BaseSound) => STARTS.set(sound, (STARTS.get(sound) ?? 0) + 1));
      }
      if (hook !== null) window.__PONCHO__ = hook;
    });
  }

  /**
   * Placeholder wall cling (GDD-MOV-08): three short pale claw marks, 2 px wide, slanting down the half of the body next to
   * the wall, like the claw button's icon. Redrawn only when the side changes.
   */
  private paintCling(side: -1 | 0 | 1): void {
    this.clingGfx.setVisible(side !== 0);
    if (side === 0 || side === this.clingPainted) return;
    this.clingPainted = side;
    const g = this.clingGfx.clear().lineStyle(2, 0xfff3dc, 1);
    const edge = side * (HITBOX.width / 2 - 2);
    for (const dy of [-4, 0, 4]) g.lineBetween(edge, dy - 2, edge - side * 3, dy + 1);
  }

  /**
   * Crumbling tiles (GDD-WLD-05): in a Sierra level World 3's rock ledge (GDD-ART-06), elsewhere the placeholder, sandy blocks with a
   * crack. While warning they shake sideways and flash pale in turn (`crumbleLook`), so the warning shows by movement and not only by
   * colour (GDD-UI-03); once gone they are not drawn.
   */
  private drawCrumbles(): void {
    this.crumblesKey = this.run.crumbles.map((c) => `${c.phase}${c.steps}`).join();
    this.crumblesDrawn = [];
    this.level.crumbles.forEach((c, i) => {
      const look = crumbleLook(this.run.crumbles[i]!);
      const x = c.col * TILE + look.dx;
      const y = c.row * TILE;
      const ledge = this.ledgeImages?.[i];
      if (ledge) {
        ledge.setPosition(x, y).setFrame(look.frame).setVisible(look.visible);
        this.crumblesDrawn.push({ look: 'ledge', x: ledge.x, frame: Number(ledge.frame.name), visible: ledge.visible });
        return;
      }
      const img = this.crumbleImages![i]!;
      img.setPosition(x, y).setFrame(look.frame).setVisible(look.visible);
      this.crumblesDrawn.push({ look: 'crumble', x: img.x, frame: Number(img.frame.name), visible: img.visible });
    });
  }

  /** The placeholder crumbling tile: a sandy block with a crack, pale in its flash frame. */
  private paintSandyTile(g: Phaser.GameObjects.Graphics, x: number, y: number, frame: 0 | 1): void {
    g.fillStyle(frame === 1 ? 0xe9d3a3 : 0xc9a46a, 1).fillRect(x, y, TILE, TILE);
    g.lineStyle(1, 0x7d6038, 1).strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    g.lineBetween(x + 4, y + 1, x + 8, y + 7).lineBetween(x + 8, y + 7, x + 6, y + 14);
  }

  /**
   * La Catorce (GDD-BOS-04), from `catorcePose`: her frame of the sheet (her look by her mode, her lamps, her flash and her wheels' turn, each
   * facing in the sheet, so never flipped), drawn with her box `CATORCE_ART.boxX`, `boxY` into it, and her armour's plume while it holds; and
   * her home tiles, from the arena's own states and not the level's crumbling ones (`drawHome`). Each image has its position, frame and
   * visibility set every frame (L-069). Nothing is drawn without her.
   */
  private drawCatorce(): void {
    this.catorcePainted = null;
    this.homePainted = [];
    const c = this.run.catorce;
    const def = this.level.catorce!;
    const sprite = this.catorceSprite;
    const plume = this.catorcePlumeSprite;
    sprite.setVisible(c !== null);
    this.drawCatorcePlate(def, c);
    this.homeGfx.clear();
    this.homeImages?.forEach((im) => im.setVisible(false));
    if (!c) {
      plume.setVisible(false);
      this.drawCatorceFx(null);
      return;
    }
    this.drawHome(c.home);
    const pose = catorcePose(def, c);
    // GDD-BOS-04: she rocks back in her telegraph's first steps, drawn only: her sprite and her plume move, her box does not.
    const { rock } = catorceTells(def, c);
    sprite.setPosition(pose.body.x0 - CATORCE_ART.boxX + rock, pose.body.y0 - CATORCE_ART.boxY).setFrame(pose.frame);
    plume.setPosition((pose.plume?.box.x0 ?? 0) + rock, pose.plume?.box.y0 ?? 0).setFrame(pose.plume?.frame ?? 0).setVisible(pose.plume !== null);
    // L-010: what was drawn is read back from the images (their drawn corners, their frames, the plume's visibility), not from the pose.
    // Her box is boxX in from her frame's left and right edges and boxY down from its top, its bottom the frame's: read from the drawn corners, so
    // a changed origin or scale is caught too. The rock is how far that is from the box.
    const [top, bottom] = [sprite.getTopLeft(), sprite.getBottomRight()];
    const [plumeTop, plumeBottom] = [plume.getTopLeft(), plume.getBottomRight()];
    const body = { x0: top.x + CATORCE_ART.boxX, x1: bottom.x - CATORCE_ART.boxX, y0: top.y + CATORCE_ART.boxY, y1: bottom.y };
    this.catorcePainted = {
      body,
      ...lookInfo(Number(sprite.frame.name)),
      plume: plume.visible ? { x0: plumeTop.x, x1: plumeBottom.x, y0: plumeTop.y, y1: plumeBottom.y, frame: Number(plume.frame.name) } : null,
      rock: body.x0 - pose.body.x0,
    };
    this.drawCatorceFx(c);
  }

  /**
   * Her plate (GDD-BOS-04), from `catorcePlate`: hidden while it is null (she is not defeated, or the run has no state for her: a fresh run after a quit has none
   * defeated), else shown at its bottom middle in its level frame or, tilted, its turned one; never mirrored, and not interpolated, as the crown is not. Its position,
   * frame and visibility are set every frame (L-069). Read back from the image (`PonchoDebug.catorcePlateDrawn`, L-010).
   */
  private drawCatorcePlate(def: NonNullable<Level['catorce']>, c: NonNullable<RunState['catorce']> | null): void {
    const plate = c ? catorcePlate(def, c) : null;
    const image = this.catorcePlateSprite.setVisible(plate !== null);
    if (plate) image.setPosition(plate.x, plate.y).setFrame(plate.tilted ? 1 : 0);
    this.catorcePlatePainted = image.visible ? { x: image.x, y: image.y, ...drawnBox(image), look: CATORCE_PLATE_LOOKS[Number(image.frame.name)]!, depth: image.depth } : null;
  }

  /**
   * La Catorce's tells (GDD-BOS-04), after her sprite: each particle (`catorceFxLook`) from a pool of images, la purga's steam along the floor
   * ahead of her, the three sparks under her wheels and the studs' white overlay, from `catorceTells` and `studsBox`. Each image has its frame,
   * origin, depth, mirroring, position and visibility set every frame (L-069); `c` is null when the run has no state for her. What was drawn
   * is read back from the images (`PonchoDebug.catorceFxDrawn`, L-010).
   */
  private drawCatorceFx(c: NonNullable<RunState['catorce']> | null): void {
    const def = this.level.catorce!;
    this.catorceFx.forEach((fx, i) => {
      const look = catorceFxLook(fx);
      while (this.catorceFxImages.length <= i) this.catorceFxImages.push(this.add.image(0, 0, 'catorce-fx', 'puff0').setScale(1 / ART_SCALE));
      // A ring and a puff are smoke behind her, with her plume; the brake sparks and the dust in front of her wheels, the motes and the grit in front of her
      // too, a shoe on the floor behind her wheels (she runs over it). The dust, a shoe, a grain of grit and a hit's pieces (a plank, a nail, the coal ring, a
      // shard, a half of a cart) stand on their bottom. The impact star is in front of the held cart's front layer (3.2) and of her (3): 3.25.
      const smoke = fx.kind === 'ring' || fx.kind === 'puff' || fx.kind === 'steam';
      const stands = fx.kind === 'dust' || fx.kind === 'shoe' || fx.kind === 'grit' || fx.kind === 'plank' || fx.kind === 'nail' || fx.kind === 'coal' || fx.kind === 'shard' || fx.kind === 'half' || fx.kind === 'steam';
      // An empty sling hangs from its top, behind the carts' back layer (2.5) like the hoist's.
      const depth = smoke ? 2.9 : fx.kind === 'shoe' ? 2.95 : fx.kind === 'impact' ? 3.25 : fx.kind === 'sling' ? 2.45 : 3.1;
      const image = this.catorceFxImages[i]!.setFrame(look.look).setOrigin(0.5, stands ? 1 : fx.kind === 'sling' ? 0 : 0.5).setDepth(depth).setFlipX(look.flip).setPosition(look.x, look.y);
      // An empty sling is cut off at the tie beam as it goes up through it (`slingCrop`), and hidden once no row of it is under the beam; every other piece is whole.
      const crop = fx.kind === 'sling' ? slingCrop(look.y) : undefined;
      if (crop) image.setCrop(0, crop.y, CATORCE_FX_FRAMES.sling.w * ART_SCALE, crop.h);
      else image.setCrop();
      image.setVisible(crop !== null);
    });
    // The wheel stops, whole or broken (the pairs of sleepers and the floor are made once and never change).
    stopLooks(this.catorceStops, def).forEach((l, i) => this.stopImages[i]!.setFrame(l.look));
    this.catorceFxImages.forEach((image, i) => i >= this.catorceFx.length && image.setVisible(false));
    const tells = c ? catorceTells(def, c) : null;
    const purga = this.catorcePurgaImage.setVisible(tells?.purga != null);
    if (tells?.purga) purga.setFrame(`purga${tells.purga.frame}`).setFlipX(tells.purga.flip).setPosition(tells.purga.box.x0, tells.purga.box.y1);
    this.catorceSparkImages.forEach((image, i) => {
      const spark = tells?.sparks[i];
      image.setVisible(spark !== undefined);
      if (spark) image.setFrame(`spark${spark.frame}`).setFlipX(spark.flip).setPosition(spark.x, spark.y);
    });
    const studs = c ? studsBox(def, c) : null;
    this.catorceStudsImage.setVisible(studs !== null);
    if (studs) this.catorceStudsImage.setFlipX(c!.dir < 0).setPosition(studs.x0, studs.y0);
    const floorRails = this.shedFloorImages.filter((image) => image.texture.key === textureKey('sierra', 'rail'));
    this.catorceFxPainted = {
      // Every visible image of the pool, so one left showing past the particles' end is read too (named 'stale': no particle has it).
      particles: this.catorceFxImages.flatMap((image, i) => {
        if (!image.visible) return [];
        // A cropped image (an empty sling at the tie beam) shows only its crop's rows.
        const box = croppedBox(image);
        return [{ kind: this.catorceFx[i]?.kind ?? 'stale', look: image.frame.name, x: image.x, y: image.y, x0: box.x0, x1: box.x1, y0: box.y0, y1: box.y1, depth: image.depth, flip: image.flipX }];
      }),
      purga: purga.visible ? { ...drawnBox(purga), look: purga.frame.name, flip: purga.flipX } : null,
      sparks: this.catorceSparkImages.filter((image) => image.visible).map((image) => ({ x: image.x, y: image.y, look: image.frame.name, flip: image.flipX })),
      studs: this.catorceStudsImage.visible ? { ...drawnBox(this.catorceStudsImage), flip: this.catorceStudsImage.flipX } : null,
      stops: this.stopImages.map((image) => ({ look: image.frame.name, x: image.x, y: image.y })),
      sleepers: this.sleeperImages.map((image) => ({ x: image.x, y: image.y })),
      floor: {
        rails: floorRails.length,
        buffers: this.shedFloorImages.filter((image) => image.texture.key === textureKey('sierra', 'buffer')).map((image) => ({ x: image.x, flip: image.flipX })),
        y: floorRails.every((image) => image.y === floorRails[0]!.y) ? floorRails[0]!.y : NaN, // the floor always has its 30 rails (`shedFloorLooks`; a playtest pins the count)
      },
    };
  }

  /**
   * La Catorce's home tiles (GDD-BOS-04) as the crumbling tiles are drawn (`crumbleLook`): whole, shaking and flashing pale in their warning,
   * and not drawn once gone; in a Sierra level the rock ledge, elsewhere the sandy placeholder.
   */
  private drawHome(states: readonly CrumbleState[]): void {
    this.level.catorce!.home.forEach((h, i) => {
      const state = states[i]!;
      const look = crumbleLook(state);
      const x = h.col * TILE + look.dx;
      const y = h.row * TILE;
      const ledge = this.homeImages?.[i];
      if (ledge) {
        ledge.setPosition(x, y).setFrame(look.frame).setVisible(look.visible);
        this.homePainted.push({ ...h, phase: state.phase, steps: state.steps, look: 'ledge', x: ledge.x, frame: Number(ledge.frame.name), visible: ledge.visible });
        return;
      }
      this.homePainted.push({ ...h, phase: state.phase, steps: state.steps, look: 'placeholder', x, frame: look.frame, visible: look.visible });
      if (look.visible) this.paintSandyTile(this.homeGfx, x, y, look.frame);
    });
  }

  /**
   * Moving platforms (GDD-WLD-05, GDD-ART-01): carved teal wood beam tiles (`left`, `mid`, `right`), 8 px thick.
   * Drawn between the last two steps, like Poncho, so he does not slide on it.
   */
  private renderPlatforms(alpha: number): void {
    this.level.platforms.forEach((p, i) => {
      const at = platformAt(p, Math.max(0, this.run.platformTick - 1 + alpha));
      this.platformImages[i]!.forEach((img, c) => img.setPosition(at.x + c * TILE, at.y));
    });
  }

  /**
   * Moving blocks (GDD-WLD-05, GDD-ART-01): carved Aztec stone monolith tiles (`single`, `top`, `mid`, `bottom`).
   * Drawn between the last two steps, like Poncho, so he does not slide on it.
   */
  private renderBlocks(alpha: number): void {
    (this.level.blocks ?? []).forEach((b, i) => {
      const at = blockAt(b, Math.max(0, this.run.platformTick - 1 + alpha));
      const cols = b.w / TILE;
      const rows = b.h / TILE;
      const tiles = this.blockImages[i]!;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          tiles[r * cols + c]!.setPosition(at.x + c * TILE, at.y + r * TILE);
        }
      }
    });
  }

  /**
   * GDD-WLD-15, GDD-ART-06: the railway, an image for each thing `railLook` lists: every rail tile on its sleepers, the trestle's stringers
   * and bents where a rail has no ground under it, the buffers and the broken ends' warning posts (none in a boss arena, which is exempt from the
   * post, GDD-WLD-15), behind Poncho and the carts, in front of the ground tiles. Made once: rails do not move.
   */
  private drawRails(): void {
    const rails = this.level.rails ?? [];
    if (rails.length === 0) return;
    this.railImages = railLook(this.level.world, rails, this.level.world.height, !isBossLevel(this.level)).map((im) => {
      const sheet = im.part === 'buffer' || im.part === 'post' ? im.part : 'rail';
      const frame = sheet === 'rail' ? (RAIL_FRAMES as readonly string[]).indexOf(im.frame) : 0;
      const image = this.add.image(im.x, im.y, textureKey('sierra', sheet), frame).setOrigin(0).setScale(1 / ART_SCALE).setDepth(1).setFlipX(im.flip);
      // A bent's top or leg that reaches the ground is drawn only down to it.
      if (im.height < RAIL_ART.h && sheet === 'rail') image.setCrop(0, 0, RAIL_ART.w * ART_SCALE, im.height * ART_SCALE);
      return image;
    });
  }

  /**
   * GDD-WLD-15, GDD-ART-06: each cart, two images of the vagoneta sheet: its back layer (the back wall's rim and the dark inside) behind
   * Poncho, its front layer (the front wall and the wheels) in front of him, so its front hides his feet on the floor 8 px over the rail's
   * ground and he reads as standing in it. On its rail both are turned together with the rail under its wheels (`cartPose`: level on level
   * rail, 45 degrees on a slope, turning as its wheels pass a join) about the floor under its middle, mirrored for a cart rolling left; the
   * look by its state (`cartLook`). Drawn between the last two steps, like Poncho, so he does not slide in it. A cart falling from a broken end
   * is drawn level at its box, in its last rolling look; a gone one is not drawn, but for the scoring cart held through the hit-stop (`catorceHeld`).
   */
  private renderCarts(alpha: number): void {
    this.cartAngles = [];
    this.cartPoses = [];
    this.cartHeldDrawn = [];
    this.cartHoistDrawn = [];
    (this.level.rails ?? []).forEach((r, i) => {
      const now = this.run.carts[i]!;
      const was = this.prevCarts[i] ?? now;
      const back = this.cartBackImages[i]!;
      const front = this.cartFrontImages[i]!;
      const look = cartLook(now, this.run.clock, this.cartLast[i]!);
      // Gone, it is not drawn, but for the one the hit holds (GDD-BOS-04): the scoring cart, at its touch box, level, in its last rolling look as a falling one.
      const held = this.catorceHeld?.rail === i ? this.catorceHeld.box : null;
      // And the one the hoist is lowering, level, over its start (the pose between the two steps, as Poncho is drawn), in its stopped look: no chock in the air (user,
      // 2026-12-06: "No chock in the air (Recommended)"). `hoistPose` is null outside her arena (a mine's carts have no hoist) and for the held cart (it has just
      // scored, so its count is 0, short of the hoist's), so neither is guarded here.
      const hoist = hoistLerp(hoistPose(this.level, i, was), hoistPose(this.level, i, now), alpha);
      if (this.level.catorce) this.drawHoist(i, hoist);
      if (hoist) {
        this.cartHoistDrawn[i] = true;
        const frame = CART_LOOKS.indexOf('stopped');
        back.setFrame(frame).setVisible(true).setFlipX(r.dir < 0);
        front.setFrame(CART_LOOKS.length + frame).setVisible(true).setFlipX(r.dir < 0);
        for (const image of [back, front]) image.setOrigin(0.5).setRotation(0).setPosition(hoist.x, hoist.cartTop + CART.height / 2);
        return;
      }
      if (look === null && held === null) {
        for (const image of [back, front]) image.setVisible(false);
        return;
      }
      const frame = CART_LOOKS.indexOf(look ?? this.cartLast[i]!);
      back.setFrame(frame).setVisible(true).setFlipX(r.dir < 0);
      front.setFrame(CART_LOOKS.length + frame).setVisible(true).setFlipX(r.dir < 0);
      if (held) {
        this.cartHeldDrawn[i] = true;
        for (const image of [back, front]) image.setOrigin(0.5).setRotation(0).setPosition((held.x0 + held.x1) / 2, (held.y0 + held.y1) / 2);
        return;
      }
      // Falling from a broken end, it is drawn level, from where it was (on the rail on the step it left it) to where it is.
      const fell = fallingBox(r, now);
      if (fell) {
        const from = fallingBox(r, was) ?? { x: r.x + r.dir * was.m - CART.width / 2, y: railGround(r, was.m) - CART.height };
        const [x, y] = [from.x + (fell.x - from.x) * alpha, from.y + (fell.y - from.y) * alpha];
        for (const image of [back, front]) image.setOrigin(0.5).setRotation(0).setPosition(x + CART.width / 2, y + CART.height / 2);
        return;
      }
      // A cart back at its start is drawn there, not slid back along its rail.
      const start = was.m > now.m || was.phase === 'falling' || was.phase === 'gone' ? now : was;
      const pose = cartPose(r, { ...now, m: start.m + (now.m - start.m) * alpha });
      this.cartAngles[i] = (pose.angle * 180) / Math.PI;
      this.cartPoses[i] = pose;
      // Turned about its pose's point, on its floor line at its middle, its bottom `pose.bottom` under it in its own frame.
      for (const image of [back, front]) image.setOrigin(0.5, (CART.height - pose.bottom) / CART.height).setRotation(pose.angle).setPosition(pose.x, pose.y);
    });
  }

  /**
   * GDD-WLD-19: each liana drawn between the last two steps, as Poncho is (`lianaPose`): its grip at the blend of the two steps' grips, its
   * vine, which stays at its anchor, turned toward it. Read from the lianas' states alone, never from `player.liana` (outside 'playing' the two
   * can disagree), so the respawn wait and the screens draw them as they stand.
   */
  private renderLianas(alpha: number): void {
    (this.level.lianas ?? []).forEach((def, i) => {
      const now = this.run.lianas[i]!;
      const pose = lianaPose(def, this.prevLianas[i] ?? now, now, alpha);
      const [vine, grip] = [this.lianaVineImages[i]!, this.lianaGripImages[i]!];
      vine.setRotation(pose.rotation);
      grip.setPosition(pose.grip.x, pose.grip.y);
      // GDD-BOS-05: Balam's come down out of their rings after his first hit.
      if (!this.run.balam) return;
      const out = vineDrop(this.run.balam, i);
      vine.setVisible(out > 0).setScale(1 / ART_SCALE, out / ART_SCALE);
      grip.setVisible(out > 0).setY(def.y + (pose.grip.y - def.y) * out);
    });
  }

  /**
   * GDD-BOS-04, "The return": rail `i`'s hoist images. With a cart coming down (`hoist`) the sling shows at the hook's top and the chain from the tie beam down to it; with none,
   * the sling is hidden and the chain shows only while this rail's empty sling is rising with its hook under the beam (its particle's hook top), else not at all. The chain is the bottom part of its frame
   * (`chainCrop`), so its links move with the hook; its crop is in the frame's own px and does not move the image (Phaser 4 draws the cropped quad from the frame's origin).
   */
  private drawHoist(i: number, hoist: ReturnType<typeof hoistPose>): void {
    const sling = this.hoistSlingImages[i]!;
    const chain = this.hoistChainImages[i]!;
    const rising = hoist ? null : this.catorceFx.find((p) => p.kind === 'sling' && p.i === i);
    const hook = hoist ? { x: hoist.x, y: hoist.hookTop } : rising ? catorceFxLook(rising) : null;
    sling.setFrame('sling').setOrigin(0.5, 0).setDepth(2.45).setVisible(hoist !== null);
    if (hoist) sling.setPosition(hoist.x, hoist.hookTop);
    const crop = hook ? chainCrop(hook.y) : null;
    chain.setFrame('chain').setOrigin(0.5, 1).setDepth(2.45).setVisible(crop !== null);
    if (hook && crop) chain.setPosition(hook.x, hook.y).setCrop(0, crop.y, CATORCE_FX_FRAMES.chain.w * ART_SCALE, crop.h);
    else chain.setCrop();
  }

  /** GDD-ART-06: cart `i`'s look as last drawn, read back from its images (L-010), and their depths; nothing when it is not drawn. */
  private cartLooks(i: number): { look?: CartLook; layers?: { back: number; front: number } } {
    const back = this.cartBackImages[i];
    const front = this.cartFrontImages[i];
    if (!back?.visible || !front) return {};
    const look = CART_LOOKS[Number(back.frame.name)]!;
    if (CART_LOOKS[Number(front.frame.name) - CART_LOOKS.length] !== look) throw new Error(`cart ${i}: its layers show two looks`);
    if (front.flipX !== back.flipX) throw new Error(`cart ${i}: its layers face two ways`);
    return { look, layers: { back: back.depth, front: front.depth } };
  }

  /** GDD-ART-06: after a step, each rolling cart's look, which it keeps once it stops or falls (`cartLook`). */
  private noteCartLooks(): void {
    this.run.carts.forEach((c, i) => {
      if (c.phase === 'rolling') this.cartLast[i] = cartLook(c, this.run.clock, this.cartLast[i]!)!;
    });
  }

  /**
   * Draws every live enemy as an image of its kind's sheet, posed by `enemyPose` (GDD-ENM-02, GDD-ENM-03, GDD-ENM-04); a defeated one is not drawn but
   * goes in a poof (`drawDefeats`).
   */
  private drawEnemies(): void {
    this.enemiesPainted = [];
    const ctx = { clock: this.run.clock, poncho: centre(this.run.player), world: this.level.world, rails: this.level.rails ?? [] };
    let sprites = 0;
    this.level.enemies.forEach((def, i) => {
      const e = this.run.enemies[i]!;
      if (!e.alive) return;
      const kind = sheetOf(def);
      const pose = enemyPose(def, e, ctx);
      const image = this.poolImage(this.enemyImages, sprites++, kind, pose.frame, pose.flip).setPosition(pose.x, pose.y);
      // GDD-ENM-04: a Cacomixtle stands on its cart's drawn pose, turned with it, between the cart's back and front layers (the validator
      // gives its rail a buffer, so its cart is never falling or gone: it always has a pose).
      const rail = kind === 'cacomixtle' ? def.rail! : -1;
      if (kind === 'cacomixtle') {
        const on = cacomixtleOnCart(this.cartPoses[rail]!);
        image.setPosition(on.x, on.y).setRotation(on.rotation).setDepth((this.cartBackImages[rail]!.depth + this.cartFrontImages[rail]!.depth) / 2);
      }
      // GDD-ENM-04: the claw rang off its ball: drawn plain white (`stepRang`).
      if ((this.rangLeft[i] ?? 0) > 0) image.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      // L-010: read back from the image: where it stands, its frame's look and its mirroring, not the pose; red, a telegraph's red frame; white,
      // filled white.
      const look = frameLook(kind, Number(image.frame.name));
      const white = image.tintMode === Phaser.TintModes.FILL && image.tintTopLeft === 0xffffff;
      this.enemiesPainted.push({
        x: image.x, y: image.y, kind, look, flip: image.flipX, red: look === 'teleRed' || look === 'tuckRed' || look === 'standRed', white, rotation: image.rotation, depth: image.depth,
        ...(kind === 'cacomixtle' ? { rail, cart: { back: layerOf(this.cartBackImages[rail]!), front: layerOf(this.cartFrontImages[rail]!) } } : {}),
      });
    });
    this.enemyImages.forEach((image, i) => image.setVisible(i < sprites));
  }

  /**
   * The `index`th image of `pool`, made if the pool is that short, showing `frame` of `sheet`'s sheet, mirrored when `flip`, at depth 3 and
   * at the scale of the art (GDD-ART-01), standing on its bottom middle or centred as the sheet's frames are (`centred`). Visible, with no
   * tint, depth 3 and no turn (L-069: an image drawn white for the Armadillo's rang flash, or turned and set between a cart's layers for a
   * Cacomixtle, last frame may show another enemy now).
   */
  private poolImage(pool: Phaser.GameObjects.Image[], index: number, sheet: Sheet, frame: number, flip: boolean): Phaser.GameObjects.Image {
    while (pool.length <= index) pool.push(this.add.image(0, 0, `enemy-${sheet}`, 0).setScale(1 / ART_SCALE).setDepth(3));
    const image = pool[index]!.setTexture(`enemy-${sheet}`, frame).setFlipX(flip).setVisible(true).clearTint().setDepth(3).setRotation(0);
    return centred(sheet) ? image.setOrigin(0.5) : image.setOrigin(0.5, 1);
  }

  /**
   * GDD-ENM-02, GDD-ENM-03: the defeated enemies' last frames (`defeatFx`): squashed by a stomp or knocked by the claw or a fireball, then a
   * poof, one image each.
   */
  private drawDefeats(): void {
    this.defeatsPainted = this.defeats.map((fx, i) => {
      const look = defeatLook(fx);
      const image = this.poolImage(this.defeatImages, i, look.sheet, look.frame, look.flip).setPosition(look.x, look.y);
      // L-010: read back from the image: its sheet's frame and where it stands.
      return { kind: fx.kind, look: frameLook(look.sheet, Number(image.frame.name)), x: image.x, y: image.y };
    });
    this.defeatImages.forEach((image, i) => image.setVisible(i < this.defeats.length));
  }

  /**
   * Don Zopilote (GDD-BOS-02): one image of his sheet, its middle on his box's middle and mirrored about it when he faces left (GDD-ART-05).
   * The frame is the one `bossFrame` picks for his pose: wings up, down or tucked, a crown of a point for each hit he has left, the body
   * flashing red in his telegraph and white when hurt or defeated, three pale dots over his head while he is stuck or lies defeated. Then his crown
   * once he is defeated, as one image of its own, and his cactus fruit:
   * a red tuna with pale spines, falling or lying, one image each. Nothing is drawn without a boss.
   */
  private drawBoss(): void {
    this.bossPainted = null;
    this.crownPainted = null;
    this.fruitPainted = [];
    const b = this.run.boss;
    if (!this.level.boss) return;
    this.bossSprite.setVisible(b !== null);
    const crown = b ? bossCrown(this.level.boss, b) : null;
    this.crownSprite.setVisible(crown !== null);
    if (crown) this.crownSprite.setPosition(crown.x, crown.y).setFrame(crown.tilted ? 1 : 0);
    // L-010: read back from the sprite: the middle and the bottom edge of what it covers (so its origin counts), and its frame.
    const covered = this.crownSprite.getBounds();
    this.crownPainted = this.crownSprite.visible ? { x: covered.centerX, y: covered.bottom, tilted: Number(this.crownSprite.frame.name) === 1 } : null;
    if (!b) {
      this.fruitImages.forEach((image) => image.setVisible(false));
      return;
    }
    this.bossSprite.setPosition(b.x, b.y).setFrame(bossFrame(bossPose(b, this.level.boss.floor))).setFlipX(b.dir < 0);
    // L-010: what was drawn is read back from the sprite (its place, its mirroring, its frame), not from the pose.
    const frame = Number(this.bossSprite.frame.name);
    this.bossPainted = { x: this.bossSprite.x, y: this.bossSprite.y, dir: this.bossSprite.flipX ? -1 : 1, frame, ...bossFrameInfo(frame) };
    while (this.fruitImages.length < this.run.fruit.length) this.fruitImages.push(this.add.image(0, 0, 'boss-fruit', 0).setOrigin(0.5).setScale(1 / ART_SCALE).setDepth(3));
    this.fruitImages.forEach((image, i) => {
      const f = this.run.fruit[i];
      image.setVisible(f !== undefined);
      if (!f) return;
      image.setPosition(f.x, f.y - FRUIT.size / 2).setFrame(f.landed ? 1 : 0);
      this.fruitPainted.push({ x: image.x, y: image.y + FRUIT.size / 2, landed: Number(image.frame.name) === 1 });
    });
  }

  /**
   * La Estrella (GDD-BOS-03), from `estrellaPose`: the cable across the top of the arena with her trolley on it, her rope down to her top cone's
   * tip, and her frame of the sheet (her look by her mode, her hits, Poncho's side of her and her sway, mirrored in a glide to the left),
   * each one image. Then her tejocotes: one image each, the calyx turning as it rolls. Nothing is drawn without her.
   */
  private drawEstrella(): void {
    this.estrellaPainted = null;
    this.tejocotesPainted = [];
    const e = this.run.estrella;
    const sprite = this.estrellaSprite;
    if (sprite) for (const part of [sprite, this.estrellaTrolley, this.estrellaRope, this.estrellaCable]) part.setVisible(e !== null);
    this.tejocoteImages.forEach((image) => image.setVisible(false));
    if (!e || !sprite) return;
    const pose = estrellaPose(e, this.run.player, this.level.estrella!);
    sprite.setPosition(pose.x, pose.y).setFrame(pose.frame).setFlipX(pose.flipX);
    this.estrellaTrolley.setPosition(pose.trolley.x, pose.trolley.y - ESTRELLA_ART.trolleyCable).setFrame(pose.trolley.frame);
    // The rope shows from the trolley's eye to her top cone's tip, behind both; none while her tip is above the eye, or once it snapped.
    const rope = pose.rope && pose.rope.end > pose.rope.top ? pose.rope : null;
    this.estrellaRope.setVisible(rope !== null);
    if (rope) this.estrellaRope.setPosition(rope.x, rope.top).setSize(4, (rope.end - rope.top) * ART_SCALE);
    // L-010: what was drawn is read back from the images (their places, their frames, their mirroring), not from the pose; every place from
    // the image's drawn centre or edge, never its origin, so a changed origin is caught too.
    const frame = Number(sprite.frame.name);
    const drawnAt = sprite.getCenter();
    this.estrellaPainted = {
      x: drawnAt.x,
      y: drawnAt.y,
      frame,
      ...estrellaFrameInfo(frame),
      flipX: sprite.flipX,
      trolleyX: this.estrellaTrolley.getTopCenter().x,
      trolleyFrame: Number(this.estrellaTrolley.frame.name),
      // The row of the cable the trolley's image rides on, and where the rope's image starts: read back from the images' drawn edges, not their
      // origins, so a changed origin is caught too (L-010).
      trolleyCableY: this.estrellaTrolley.getTopCenter().y + ESTRELLA_ART.trolleyCable,
      rope: this.estrellaRope.visible ? this.estrellaRope.displayHeight : pose.rope ? 0 : null,
      ropeWidth: this.estrellaRope.visible ? this.estrellaRope.displayWidth : null,
      ropeX: rope ? this.estrellaRope.getTopCenter().x : null,
      ropeTop: rope ? this.estrellaRope.getTopCenter().y : null,
      // How big her frame and the trolley are drawn, and the cable's drawn edges: a scale or an origin changed on any of them is caught too.
      size: { w: sprite.displayWidth, h: sprite.displayHeight },
      trolleySize: { w: this.estrellaTrolley.displayWidth, h: this.estrellaTrolley.displayHeight },
      cable: { x0: this.estrellaCable.getTopLeft().x, y0: this.estrellaCable.getTopLeft().y, x1: this.estrellaCable.getBottomRight().x, y1: this.estrellaCable.getBottomRight().y },
    };
    const boxes = tejocoteBoxes(this.run.tejocotes);
    while (this.tejocoteImages.length < boxes.length) this.tejocoteImages.push(this.add.image(0, 0, 'estrella-tejocote', 0).setOrigin(0.5).setScale(1 / ART_SCALE).setDepth(3));
    boxes.forEach((t, i) => {
      const image = this.tejocoteImages[i]!.setVisible(true).setPosition(t.x + t.w / 2, t.y + t.h / 2).setFrame(t.frame);
      // Its drawn box, place and size in one, from the image's bounds (L-010).
      const b = image.getBounds();
      if (image.visible) this.tejocotesPainted.push({ x: b.x, y: b.y, w: b.width, h: b.height, frame: Number(image.frame.name) });
    });
  }

  /** The arena's rocks (GDD-BOS-02), resting or flying: a red sandstone rock, one image each. A broken one is not drawn. */
  private drawRocks(): void {
    this.rocksPainted = [];
    const rocks = this.run.rocks.filter((r) => r.mode !== 'gone');
    while (this.rockImages.length < this.run.rocks.length) this.rockImages.push(this.add.image(0, 0, 'boss-rock').setOrigin(0.5).setScale(1 / ART_SCALE).setDepth(2));
    this.rockImages.forEach((image, i) => {
      const r = rocks[i];
      image.setVisible(r !== undefined);
      if (!r) return;
      image.setPosition(r.x, r.y - ROCK.size / 2);
      this.rocksPainted.push({ x: image.x, y: image.y + ROCK.size / 2 });
    });
  }

  /** GDD-UI-01: the boss bar's pips: one filled for each hit the boss has left, from the left, a dark one for each one taken. None without a boss. */
  private drawBossBar(): void {
    const g = this.bossBarGfx.clear();
    this.bossPipsPainted = 0;
    this.bossOutlinesPainted = 0;
    const bar = bossBar(this.level, this.run);
    if (!bar) return;
    bossPipBoxes(bar.pips, hasLowBar(levelBoss(this.level)) ? this.bossName.textWidth : undefined).forEach((p, i) => {
      const filled = i < bar.left;
      // GDD-ART-07: a 1 px ink line outside the pip, then its 1 px edge and its inside: red with a cream edge while he has the hit, dark with
      // a dimmed edge once it is taken (GDD-UI-03: dark against red, not two hues).
      g.fillStyle(uiColour(UI_LOOK.ink), 1).fillRect(p.x - 1, p.y - 1, p.w + 2, p.h + 2);
      g.fillStyle(uiColour(filled ? UI_LOOK.cream : UI_LOOK.dim), 1).fillRect(p.x, p.y, p.w, p.h);
      g.fillStyle(uiColour(filled ? UI_LOOK.red : UI_LOOK.night), 1).fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      if (filled) this.bossPipsPainted++;
      else this.bossOutlinesPainted++;
    });
  }

  /** Fireballs in flight (GDD-PWR-03): an orange ball with a pale yellow core. */
  private drawFireballs(): void {
    this.fireballGfx.clear();
    this.fireballsPainted = this.run.fireballs.length;
    for (const f of this.run.fireballs) {
      this.fireballGfx.fillStyle(0xe8602d, 1).fillCircle(f.x, f.y - FIREBALL.size / 2, FIREBALL.size / 2);
      this.fireballGfx.fillStyle(0xffe27a, 1).fillCircle(f.x, f.y - FIREBALL.size / 2, FIREBALL.size / 4);
    }
  }

  /**
   * The taco pickups still waiting in the level (GDD-PWR-02), each centred on its square in the middle of its tile, floating by the run's
   * clock (`pickupLook`, GDD-ART-04). Drawn every frame.
   */
  private drawTacos(): void {
    this.tacosPainted = 0;
    this.level.tacos.forEach((t, i) => {
      const image = this.tacoImages[i]!.setVisible(!this.run.tacosTaken[i]);
      if (!image.visible) return;
      this.tacosPainted++;
      image.setFrame(itemFrame('taco', pickupLook('taco', this.run.clock))).setPosition(t.col * TILE + TILE / 2, t.row * TILE + TILE / 2);
    });
  }

  /**
   * The hilos not yet collected (GDD-WLD-04), each in the next serape colour with 3-frame animation, and the ones saved in an earlier run
   * (GDD-PRG-02) faded and static. One collected in this run is hidden.
   */
  private drawHilos(): void {
    (this.level.hilos ?? []).forEach((_h, i) => {
      const saved = Boolean(this.run.hilosSaved[i]);
      const taken = Boolean(this.run.hilosTaken[i]);
      const visible = !taken || saved;
      const img = this.hiloImages[i]!;
      img.setVisible(visible);
      if (visible) img.setAlpha(saved ? HILO.savedAlpha : 1).setFrame(hiloFrame(i, this.run.clock, saved));
    });
  }

  /**
   * GDD-UI-01: a yellow spool icon and "collected/total", right-aligned to the screen's edge, or to the touch pause button. Redrawn
   * when the text, the right edge or the top inset changes, which `update()` checks every frame.
   */
  private drawHiloCounter(): void {
    const pause = this.touch.debug().buttons.find((b) => b.id === 'pause');
    const text = hiloCounterText(hilosCollected(this.run.hilosTaken), this.level.hilos?.length ?? 0);
    const right = hiloCounterRight(pause);
    const { top } = this.touch.safeInsets();
    const key = `${text}|${right}|${top}`;
    if (key === this.hiloHudKey) return;
    this.hiloHudKey = key;
    this.hiloText.setText(text);
    const place = hiloPlace(right, this.hiloText.textWidth, top);
    this.hiloText.setPosition(place.x, place.y);
    this.hiloIcon.setPosition(place.iconX, place.iconY);
  }

  /**
   * GDD-PWR-05, GDD-ART-01: hanging folk-art piñatas with 2-frame tassel sway (normal or Chile Fantasma special), switching to the broken
   * shell frame once opened.
   */
  private drawPinatas(): void {
    this.level.pinatas.forEach((p, i) => {
      this.pinataImages[i]!.setFrame(pinataFrame(Boolean(this.run.pinatasOpen[i]), Boolean(p.special), this.run.clock, i));
    });
  }

  /** GDD-WLD-24, GDD-WLD-25, GDD-BOS-06, GDD-WLD-05: the water, the crusts, La Ronca and the dive's lines, Balam, and World 4's river, once his body and the camera are placed. */
  private drawCenote(): void {
    this.cenote?.draw(this.run, this.body.x, this.body.y + HITBOX.height / 2, this.scrollX);
    this.balam?.draw(this.run);
    this.ronca?.draw(this.run, this.body.x, this.body.y + HITBOX.height / 2);
    this.selva?.draw(this.run, this.scrollX);
  }

  /** Fragile walls (GDD-WLD-05, GDD-ART-01): cracked wooden cedar crate sprites; broken tiles are hidden. */
  private drawFragiles(): void {
    this.fragilesKey = this.run.fragilesBroken.join();
    this.fragileImages.forEach((img, i) => {
      img.setVisible(!this.run.fragilesBroken[i]);
    });
  }

  /**
   * Doors and keys (GDD-WLD-05, GDD-ART-01): studded mahogany doors hidden when open, and bobbing gold skeleton keys
   * animating by the run's clock until picked up.
   */
  private drawDoorsAndKeys(): void {
    this.doorImages.forEach((tiles, i) => {
      const visible = !this.run.doorsOpen[i];
      for (const img of tiles) img.setVisible(visible);
    });
    this.keyImages.forEach((img, i) => {
      img.setVisible(!this.run.keysTaken[i]).setFrame(keyFrame(i, this.run.clock));
    });
  }

  /**
   * The tacos walking about after a piñata (GDD-PWR-02) and the chiles on top of them (GDD-PWR-03), drawn where the simulation has them:
   * standing on their feet, no bob frame below them (`itemAt`), floating by the run's clock like the level's tacos (GDD-ART-04).
   */
  private drawItems(): void {
    while (this.itemImages.length < this.run.items.length) this.itemImages.push(this.add.image(0, 0, 'poncho-taco', 0).setScale(1 / ART_SCALE).setDepth(2));
    this.itemImages.forEach((image, i) => {
      const it = this.run.items[i];
      image.setVisible(it !== undefined);
      if (!it) return;
      const at = itemAt(it.kind, it.x, it.y);
      image.setTexture(`poncho-${it.kind}`, itemFrame(it.kind, pickupLook(it.kind, this.run.clock))).setPosition(at.x, at.y);
    });
    this.itemsDrawn = this.run.items.map((it, i) => ({ x: it.x, y: it.y, kind: it.kind, frameAt: { x: this.itemImages[i]!.x, y: this.itemImages[i]!.y } }));
  }

  /** Springs (GDD-WLD-05, GDD-ART-01): crimson-and-cream feria bounce pad sprites. */
  private drawSprings(): void {
    this.springImages = this.level.springs.map((sp) =>
      this.add.image(sp.col * TILE, sp.row * TILE, 'props-spring', 0).setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(1),
    );
  }

  /** Spikes (GDD-WLD-05, GDD-ART-06): world-adapted spike sprites inside the lower half that hurts. */
  private drawSpikes(): void {
    if (this.drawsRuinasThings()) {
      const at = (col: number, row: number, look: RuinasLook, flip: boolean, depth: number) =>
        this.add.image(col * TILE, row * TILE, RUINAS_THINGS, RUINAS_LOOKS.indexOf(look)).setOrigin(0).setScale(1 / ART_SCALE).setFlipX(flip).setDepth(depth);
      this.spikeImages = this.level.spikes.map((s) => at(s.col, s.row, s.side === undefined ? 'thornFloor' : 'thornWall', s.side === 1, 2));
      // GDD-WLD-21: cut into the face of the wall he holds on to.
      for (const g of this.level.garras ?? []) at(g.col + g.side!, g.row, 'garras', g.side === 1, 1);
      for (const c of this.level.corrientes ?? []) for (let col = c.col0; col <= c.col1; col++) at(col, c.row1 + 1, 'vent', false, 1);
      return;
    }
    const frame = spikeFrame(artSetFor(this.entry.world));
    this.spikeImages = this.level.spikes.map((s) =>
      this.add.image(s.col * TILE, (s.row + 1) * TILE - SPIKE.height, 'props-spike', frame).setOrigin(0, 0).setScale(1 / ART_SCALE).setDepth(2),
    );
  }

  /**
   * GDD-WLD-05, GDD-ART-01: unlit shrine before activation, then 3-frame marigold candle flame flicker once lit.
   */
  private drawOfrendas(): void {
    this.level.ofrendas.forEach((o, i) => {
      const used = this.run.lives.used.has(`ofrenda:${o.id}`);
      this.ofrendaImages[i]!.setFrame(ofrendaFrame(used, this.run.clock));
    });
    this.ofrendasKey = this.usedKey();
  }

  /**
   * GDD-WLD-03, GDD-ART-01, GDD-ART-06: per-world finish portal (`desierto`, `mercado`, `sierra`) with 3-frame pennant/decoration cycle;
   * a level without an exit has none.
   */
  private drawExit(): void {
    if (this.exitImage) this.exitImage.setFrame(exitFrame(artSetFor(this.entry.world), this.run.clock));
  }

  /**
   * GDD-LIFE-03, GDD-ART-01: red glass veladora candle with 3-frame flame flicker; hidden once used, or when the level has none.
   */
  private drawVeladora(): void {
    const v = this.level.veladora;
    if (!v) return;
    // L-025: `veladoraImage` is created in `create()` whenever `this.level.veladora` is defined.
    const visible = !veladoraUsed(this.run.lives, v);
    this.veladoraImage!.setVisible(visible);
    if (visible) this.veladoraImage!.setFrame(veladoraFrame(this.run.clock));
  }

  /** GDD-AUD-02: a hilo note is the one sound played faster, `semitones` above its root. */
  private playSfx(name: 'ofrenda' | SfxName, semitones?: number): void {
    this.sfxLog.push(semitones === undefined ? name : `${name}:${semitones}`);
    const rate = semitones === undefined ? 1 : noteRate(semitones);
    // GDD-UI-02, GDD-AUD-01: every sound effect plays at Master times Effects. The log holds what the audio system was given.
    const options = { rate, volume: sfxVolume(this.settings) };
    if (!this.cache.audio.exists(`sfx-${name}`)) return; // still loading (GDD-TEC-03)
    this.sound.play(`sfx-${name}`, options);
    this.sfxPlayed.push({ key: `sfx-${name}`, ...options });
  }

  /** GDD-CTL-03: a vibration where the platform supports it; the log holds what the browser was given. */
  private vibrate(ms: number): void {
    if (typeof navigator.vibrate !== 'function') return;
    this.vibrationLog.push(ms);
    navigator.vibrate(ms);
  }

  private usedKey(): string {
    return this.level.ofrendas.map((o) => (this.run.lives.used.has(`ofrenda:${o.id}`) ? '1' : '0')).join('');
  }

  /** GDD-TEC-09: a dev key or test hook changes the lives outside a step, so the run's record can no longer reproduce it. */
  private setLives(lives: RunState['lives']): void {
    this.devRun({ ...this.run, lives });
    this.drawHud();
  }

  /** GDD-TEC-09: a change of the run by a dev key or test hook, outside a step: the record of the run is spoiled. */
  private devRun(next: RunState): void {
    this.recorder?.spoil();
    this.run = next;
  }

  /**
   * GDD-TEC-09: a new record, where a run begins (`create`, "Continue" over this level). With the switch off there is none (GDD-CHAIN-01).
   * `lives` is a 'start''s; `resume` a 'resume''s saved run.
   */
  private beginRecord(how: SceneStart['how'], hilos: readonly boolean[] | undefined, lives?: number, resume?: SavedRun): void {
    this.recorder = CHAIN_FEATURES
      ? new RunRecorder(sceneHeader({ id: this.entry.id, how, lives, hilos, hiloCount: this.level.hilos?.length ?? 0, abilities: this.unlocked, resume, sim: SIM_VERSION }))
      : null;
  }

  /**
   * GDD-UI-01: the HUD kept clear of a notch, by the insets the touch buttons use: the lives, the power-up icon and the keys in from the
   * left and top ones, the boss bar and the tip's plate down by the top one. The hilo counter goes with the pause button (`drawHiloCounter`).
   */
  private placeHud(): void {
    const { left, top } = this.touch.safeInsets();
    this.hud.setPosition(left, top);
    // GDD-BOS-06: a bar at the bottom of the screen is under no notch.
    const low = hasLowBar(levelBoss(this.level));
    const name = low ? lowNameAt(bossBar(this.level, this.run)!.pips) : { x: BASE_WIDTH / 2, y: BOSS_BAR.nameY + top };
    this.bossName.setPosition(name.x, name.y);
    this.bossBarGfx.setY(low ? 0 : top);
    this.tipBox.setY(top);
  }

  /** GDD-UI-01: a red triangle per life, a dark one per lost life. */
  private drawHud(): void {
    this.hudGfx.clear();
    this.hudFilled = 0;
    // GDD-LIFE-02: a life lost since the last drawing starts a crack on its triangle.
    this.cracks = updateCracks(this.cracks, this.drawnLives, this.run.lives.lives, this.ticks);
    this.drawnLives = this.run.lives.lives;
    this.cracksDrawn = [];
    // GDD-UI-01: a small icon of the power-up state, to the right of the triangles: the taco (GDD-ART-04's tacoFood), in Fuego the taco
    // and the chile in his paw (chileHeld). Nothing in Base.
    this.hudPower = this.run.power;
    this.hudPowerImage.setVisible(this.run.power !== 'base').setFrame(itemFrame('held', this.run.power === 'fuego' ? 'chileHeld' : 'tacoFood'));
    this.hudPowerImage.setPosition(LIVES_HUD.left + 7 * (LIVES_HUD.width + LIVES_HUD.gap) + 6, LIVES_HUD.top + 5);
    // GDD-WLD-05, GDD-UI-01: one small skeleton key sprite per key Poncho carries, after the power-up icon.
    this.hudKeyCount = this.run.keysHeld;
    while (this.hudKeyImages.length < this.run.keysHeld) {
      const key = this.add.image(0, 0, 'props-key', keyHudFrame()).setScale(1 / ART_SCALE);
      this.hudKeyImages.push(key);
      this.hud.add(key);
    }
    this.hudKeyImages.forEach((img, i) => {
      img.setPosition(LIVES_HUD.left + 7 * (LIVES_HUD.width + LIVES_HUD.gap) + 34 + i * 9, LIVES_HUD.top + 5).setVisible(i < this.run.keysHeld);
    });
    // GDD-LIFE-04: with one life left, its triangle pulses, counted from the step the lives dropped to one.
    this.pulseStart = updatePulseStart(this.pulseStart, this.run.lives.lives, this.ticks);
    this.pulseDrawn = lastLifePulse(this.run.lives.lives, this.ticks - (this.pulseStart ?? 0));
    this.lifeSpritesDrawn = [];
    layoutLives(this.run.lives.lives).forEach((triangle, index) => {
      const at = drawnLife(triangle, index === 0 ? this.pulseDrawn : null);
      const { filled } = triangle;
      // GDD-ART-07: the lost sprite is always there, the kept one over it: opaque for a life, fading while it cracks, hidden once lost.
      const { lost, kept } = this.lifeImages[index]!;
      lost.setPosition(at.x, at.y).setScale(at.scale / ART_SCALE);
      kept.setPosition(at.x, at.y).setScale(at.scale / ART_SCALE).setAlpha(1).setVisible(filled);
      this.lifeSpritesDrawn.push({ index, filled, x: lost.x, y: lost.y, scale: lost.scaleX * ART_SCALE });
      if (filled) {
        this.hudFilled++;
        return;
      }
      const frame = crackFrame(this.cracks.find((c) => c.index === index) ?? { index, start: Infinity }, this.ticks);
      if (frame) {
        // Cracking: the red triangle fades out over the lost one, and a crack line shows across it.
        this.cracksDrawn.push({ index, ...frame });
        kept.setAlpha(frame.fillAlpha).setVisible(true);
        const line = crackLine(triangle);
        this.hudGfx.lineStyle(1, uiColour(UI_LOOK.cream), frame.crackAlpha).beginPath().moveTo(line[0]!, line[1]!);
        for (let i = 2; i < line.length; i += 2) this.hudGfx.lineTo(line[i]!, line[i + 1]!);
        this.hudGfx.strokePath();
      }
    });
  }

  /** GDD-LIFE-05: the screen is up while the run shows it; its prompt only once a press would be taken (after 1.0 s). */
  private drawGameOver(): void {
    const shown = this.run.phase === 'gameover';
    this.gameOver.setVisible(shown);
    this.gameOverPrompt.setVisible(shown && this.run.wait >= GAME_OVER.lockoutSteps);
  }

  /**
   * GDD-UI-02: the level clear screen is up while the run shows it, its panel and title from the first frame. Its hilo line, time line and
   * medal line (the medal and its name, in its colour) appear as `revealedLines` says; its results menu from 1.0 s on (`resultsShown`),
   * the chosen row on the red plate, the greyed "Next level" darker, and hidden while the pause menu is over the screen. The rows follow the
   * window, since they grow on a small screen. GDD-ART-07: the panel and all on it stand off Poncho (`resultsShift`).
   */
  private drawClear(): void {
    const shown = this.run.phase === 'clear';
    if (shown && !this.clearScreen.visible) {
      this.clearRevealLog = [];
      // He stays where he is on this screen, so the panel's place is set once, as the screen comes up.
      this.clearShift = resultsShift(this.run.player.x - this.scrollX);
    }
    this.resultsRows = layoutResultsMenu(this.scale.displaySize.width / BASE_WIDTH, this.clearShift);
    // On a low screen the rows stand higher than their top (`layoutResultsMenu`), and the whole screen with them.
    const raise = RESULTS_MENU.top - this.resultsRows[0]!.y;
    const drawnRows = this.resultsRows.map((r) => ({ ...r, y: r.y + raise }));
    this.clearScreen.setY(-raise).setVisible(shown);
    this.clearVeil.setVisible(shown);
    if (shown) {
      const box = panelBox(UI_PANEL.results, bottomUnder(drawnRows), this.clearShift);
      const middle = box.x + box.w / 2;
      this.clearPanel.place(box);
      this.clearTitle.setX(middle);
      const lines = revealedLines(this.run);
      const t = TEXT[this.settings.language];
      const kind = medal(this.run, this.level);
      // GDD-UI-02: the best time before this run, or "New best!"; the medal line adds "New best!" for a better medal. Nothing for a first clear and the sandbox.
      const timeMore = bestTimeSuffix(this.run.clock, this.bestBefore?.bestSteps ?? null, t);
      const medalMore = medalSuffix(kind, this.bestBefore?.medal ?? null, t.newBest);
      this.clearSpool.setVisible(lines >= 1);
      this.clearHilos.setText(`${hilosCollected(this.run.hilosTaken)}/${this.level.hilos?.length ?? 0}`).setVisible(lines >= 1);
      this.clearClock.setVisible(lines >= 2);
      this.clearTime.setText(clearTime(this.run.clock)).setVisible(lines >= 2);
      this.clearTimeMore.setText(timeMore).setColor(timeMore === t.newBest ? UI_LOOK.gold : UI_LOOK.dim).setVisible(lines >= 2);
      this.clearMedal.setFrame({ bronze: 0, silver: 1, gold: 2 }[kind]).setVisible(lines >= 3);
      this.clearMedalText.setText(t[kind]).setColor(MEDAL_ART.shades[kind][0]).setVisible(lines >= 3);
      this.clearMedalMore.setText(medalMore).setVisible(lines >= 3);
      const block = resultsBlock(
        { hilos: this.clearHilos.textWidth, time: this.clearTime.textWidth, timeMore: this.clearTimeMore.textWidth, medal: this.clearMedalText.textWidth, medalMore: this.clearMedalMore.textWidth },
        middle,
      );
      // The medal's image has 1 px of room round its drawing; the spool stands 1 px left of the column.
      this.clearMedal.setX(block.medalX - 1);
      this.clearSpool.setX(block.columnX - 1);
      this.clearClock.setX(block.columnX);
      this.clearHilos.setX(block.textX);
      this.clearTime.setX(block.textX);
      this.clearTimeMore.setX(block.timeMoreX);
      this.clearMedalText.setX(block.columnX);
      this.clearMedalMore.setX(block.medalMoreX);
      // Only the screen's first 2 s, which the playtests read, so a screen left up for long does not grow the log.
      if (this.run.wait <= 2 * GAME_OVER.lockoutSteps) this.clearRevealLog.push({ wait: this.run.wait, lines: this.clearLinesVisible() });
    }
    const menuShown = this.results !== null && resultsShown(this.run) && !this.pauseState.paused; // resultsShown includes 'the screen is up'
    const chosenAt = menuShown ? this.resultsRows.findIndex((r) => r.item === this.results!.choice) : -1;
    this.resultsPlates.draw(drawnRows, chosenAt, menuShown);
    for (const [i, row] of drawnRows.entries()) {
      const greyed = row.item === 'next' && !this.hasNext();
      const colour = i === chosenAt ? UI_LOOK.cream : greyed ? UI_LOOK.greyed : UI_LOOK.dim;
      this.resultsItems[row.item].setPosition(row.x + row.w / 2, row.y + row.h / 2).setColor(colour).setVisible(menuShown);
    }
  }

  /** How many of the clear screen's hilo, time and medal lines are visible, counted from the drawn objects (the medal line counts if its disc or its text is). */
  private clearLinesVisible(): number {
    return [this.clearHilos.visible, this.clearTime.visible, this.clearMedalText.visible || this.clearMedal.visible].filter(Boolean).length;
  }

  /**
   * GDD-CTL-03 "Slide stick": the slide stick's lesson. Its demonstration plays until the player has steered long enough, which is saved with the
   * settings, and over the settings screen's Movement row; once learned, the idle stick fades while nothing holds it. In steps of the scene's
   * clock, since the simulation stands still under a menu.
   */
  private teachStick(): void {
    const menu = this.title.shown ? this.title : this.pauseState.paused ? this.pauseState : null;
    const inPlay = menu === null;
    if (!this.paused) this.lessonStep = Math.floor((this.time.now * 60) / 1000);
    const step = this.lessonStep;
    this.lesson = stickLesson(this.lesson, { step, push: this.touch.stickPushed, held: this.touch.stickHeld, inPlay });
    if (!this.settings.stickTaught && stickLearned(this.lesson)) {
      this.settings = { ...this.settings, stickTaught: true };
      this.writeSettings();
    }
    const taught = this.settings.stickTaught === true;
    this.touch.demo(demoPlays({ row: menu?.settings ?? null, inPlay, taught, device: this.device }) ? step : null);
    this.touch.rest(taught && stickRests(this.lesson, step));
  }

  /**
   * GDD-UI-05: the tutorial tip. A dark box with its text at the top middle of the screen, and its thing in the level outlined with a
   * dashed line that grows and shrinks with a small arrow above it, all at the fade's opacity; the touch button it names is outlined
   * too. Nothing is drawn at opacity 0.
   */
  private drawTip(): void {
    const tip = this.tipFade.index !== null ? this.entry.tips?.[this.tipFade.index] : undefined;
    const alpha = tip ? this.tipFade.alpha : 0;
    const shown = tip !== undefined && alpha > 0;
    this.tipBox.setVisible(shown).setAlpha(alpha);
    this.tipGfx.clear();
    let highlight: ReturnType<PonchoDebug['tip']>['highlight'] = null;
    let drawnGrow = 0;
    if (shown) {
      this.tipText.setText(tipText(tip, this.device, this.settings.language, this.settings.movement));
      const w = this.tipText.textWidth;
      const h = this.tipText.textHeight;
      this.drawTipPlate({ x: BASE_WIDTH / 2 - w / 2 - TIPS.boxSide, y: TIPS.boxTop, w: w + 2 * TIPS.boxSide, h: h + 2 * TIPS.boxPad });
      if (tip.highlight) {
        highlight = highlightBox(tip.highlight);
        const beat = pulse(this.tipStep);
        const grow = beat * TIPS.growPx;
        drawnGrow = grow;
        const [x, y, bw, bh] = [highlight.x - grow, highlight.y - grow, highlight.w + 2 * grow, highlight.h + 2 * grow];
        this.tipGfx.lineStyle(1, uiColour(UI_LOOK.cream), alpha);
        dashedRect(this.tipGfx, x, y, bw, bh);
        const tipY = y - TIPS.arrowGapPx - beat * TIPS.bobPx;
        this.tipGfx.fillStyle(uiColour(UI_LOOK.cream), alpha).fillTriangle(x + bw / 2 - TIPS.arrowPx / 2, tipY - TIPS.arrowPx, x + bw / 2 + TIPS.arrowPx / 2, tipY - TIPS.arrowPx, x + bw / 2, tipY);
      }
    }
    // GDD-UI-05: the touch button is outlined only while touch is the device used last.
    this.touch.highlight(shown && this.device === 'touch' ? (tip.button ?? null) : null, pulse(this.tipStep), alpha);
    this.tipPainted = {
      index: shown ? this.tipFade.index : null,
      text: shown ? this.tipText.text : '',
      alpha,
      device: this.device,
      highlight,
      grow: drawnGrow,
      button: shown ? (tip.button ?? null) : null,
      box: shown ? { ...this.tipPlate, y: this.tipPlate.y + this.tipBox.y } : { x: 0, y: 0, w: 0, h: 0 },
    };
  }

  /** GDD-ART-07: the tip's plate, night with a 1 px ink edge, and inside each end a red strip with a 1 px ink line on both its sides. */
  private drawTipPlate(box: { x: number; y: number; w: number; h: number }): void {
    const { x, y, w, h } = box;
    const s = TIPS.stripPx;
    const g = this.tipBg.clear();
    g.fillStyle(uiColour(UI_LOOK.ink), 1).fillRect(x - 1, y, w + 2, h);
    g.fillStyle(uiColour(UI_LOOK.night), 1).fillRect(x + s + 1, y + 1, w - 2 * (s + 1), h - 2);
    g.fillStyle(uiColour(UI_LOOK.red), 1).fillRect(x, y, s, h).fillRect(x + w - s, y, s, h);
    this.tipPlate = box;
  }

  /**
   * GDD-UI-04: the camera follows the body where it is drawn, and stands still while it is hidden. Sideways it follows the point `x + lead`,
   * the lead drawn `alpha` of the way between its last two steps; up and down it is drawn `alpha` of the way between its last two steps,
   * at whole art pixels.
   */
  private followBody(alpha: number): void {
    this.drawnCartLead = cartLeadDraw(this.prevCartLead, this.cartLead, alpha);
    this.scrollX = followCamera(this.scrollX, this.body.visible ? this.body.x + this.drawnCartLead : null, this.world.width * TILE);
    this.drawnCameraY = cameraDrawY(this.prevCameraY, this.cameraY.y, alpha);
    // GDD-BOS-01: the screen shake moves the whole picture up and down: the camera draws the level `offset` lower (a positive offset draws it
    // down, so the camera goes up from its y) and the far backdrop, which the camera does not move (a scroll factor of 0), is drawn the same
    // offset lower. The HUD, the touch buttons and the screens (scroll factor 0, not shifted) stay still.
    const offset = shakeOffset(this.shake, this.settings.shake === 'on');
    const scrollY = cameraScroll(this.drawnCameraY, offset);
    this.cameras.main.setScroll(this.scrollX, scrollY);
    // GDD-ART-06: the far layers move at a share of the scroll, in art pixels of their textures, and in a tall level sink by their shares
    // of the camera's rise above its lowest. GDD-TEC-03: only the ground and decor in view at the scroll are shown.
    this.scenery.follow(this.scrollX, scrollY, this.drawnCameraY, this.cameraBounds.bottom, offset);
  }

  /** GDD-UI-04: the cut (`cutCameraY`, and the lead sideways 0), with nothing to draw between. */
  private cutCamera(): void {
    this.cameraY = cutCameraY(this.run, this.level);
    this.prevCameraY = this.cameraY.y;
    this.cartLead = 0;
    this.prevCartLead = 0;
  }

  /**
   * GDD-UI-04: one step of the camera after the step from `before`: up and down (`stepCameraY`), and the y it is drawn from towards it, and
   * the lead sideways (`stepCartLead`), drawn from the lead before the step; the step he appears (a respawn) is a cut, drawn from the new lead.
   */
  private stepCamera(before: RunState): void {
    const stepped = stepCameraY(this.cameraY, before, this.run, this.level);
    this.cameraY = stepped.camera;
    this.prevCameraY = stepped.from;
    const lead = stepCartLead(this.cartLead, before, this.run, this.level);
    this.prevCartLead = ponchoShown(this.run) && !ponchoShown(before) ? lead : this.cartLead;
    this.cartLead = lead;
  }

  /**
   * One tick of the game's own loop: held while a hit-stop runs, else a step, a hit on a boss starting the hold (GDD-BOS-01). Whether a step ran. A held tick runs no step
   * and is no step for the latched presses: they wait for the first step after it.
   */
  private loopTick(input: PlayerInput): boolean {
    if (this.hold > 0) {
      this.hold--;
      this.heldTicks++;
      return false;
    }
    const before = this.run;
    this.simStep(input);
    this.hold = hitStopSteps(before, this.run);
    // The hit's frame stays on screen: Poncho is not drawn sliding from the step before it to the hit's during the hold, nor the camera (up and down, nor its lead sideways),
    // nor a cart rolling, falling or coming down on the hoist (GDD-BOS-01, GDD-WLD-15), nor a liana swinging (GDD-WLD-19, GDD-BOS-01). The lianas' line has no
    // test until a level holds both a boss and a liana: no boss level has lianas.
    if (this.hold > 0) {
      this.prevPlayer = this.run.player;
      this.prevCarts = this.run.carts;
      this.prevLianas = this.run.lianas;
      this.prevCameraY = this.cameraY.y;
      this.prevCartLead = this.cartLead;
    }
    return true;
  }

  /** One fixed simulation step with the given input. */
  private simStep(input: PlayerInput): void {
    const before = this.run;
    const after = stepRun(before, input, this.level);
    // GDD-LIFE-05: the press that ends the Siete vidas gastadas screen restarts the world at its first level. Where that is another level
    // (1-1, after 1-2), `update` starts it as a scene of its own, and this one keeps the screen up until then, its run unchanged. A replay
    // starts its own level again, in this scene (GDD-PRG-02).
    const start = this.replay ? this.entry : worldStart(this.entry);
    if (restarts(before, after) && start.id !== this.entry.id) {
      this.restartIn = start;
      return;
    }
    this.run = after;
    this.recorder?.step(input); // GDD-TEC-09: the step the run took, with the input it read
    // GDD-BOS-04: the wheel stops after the step, then everything that reads them (the shake of one breaking, the dust of her slams).
    // Her state is in the run through every step of her level (`stepRun`), so only the level is asked.
    const stops = this.level.catorce ? stepCatorceStops(this.catorceStops, this.run, this.level.catorce) : { stops: this.catorceStops, shake: null };
    this.catorceStops = stops.stops;
    // GDD-BOS-01: also on the debug `step()`, which is a real step. The bigger of a slam's shake (1 px) and a stop's (2 px): a stop breaks mid-charge and a slam is at
    // her stop, so no step has both in her fight (unreachable in 3-4 today).
    const slam = shakeStarts(before, after, this.level);
    this.shake = nextShake(this.shake, slam !== null && (stops.shake === null || slam.px >= stops.shake.px) ? slam : stops.shake);
    this.defeats = stepDefeats(this.defeats, before, this.run, this.level);
    this.cenote?.step(before, this.run);
    this.selva?.step(before, this.run);
    this.ronca?.step(before, this.run);
    this.catorceFx = stepCatorceFx(this.catorceFx, before, this.run, this.level, this.catorceStops); // GDD-BOS-04: also on the debug `step()`; the hit-stop runs no step, so they hold still
    this.catorceHeld = this.level.catorce ? heldCart(before, this.run, this.level) : null; // and the cart the hit holds, with them
    this.rangLeft = stepRang(this.rangLeft, this.run);
    const { sounds, combo } = stepSounds(before, this.run, this.hiloCombo, this.level);
    this.hiloCombo = combo;
    for (const sound of sounds) this.playSfx(sound.name, sound.semitones);
    for (const sound of catorceSounds(before, this.run, this.level)) this.playSfx(sound.name, sound.semitones); // GDD-BOS-04: after the others, the same way
    for (const sound of balamSounds(before, this.run)) this.playSfx(sound.name, sound.semitones); // GDD-BOS-05: and Balam's
    for (const sound of roncaSounds(before, this.run)) this.playSfx(sound.name, sound.semitones); // GDD-BOS-06: so La Ronca's
    const vibration = stepVibration(before, this.run);
    if (vibration !== null) this.vibrate(vibration);
    // Do not smear the picture across a respawn: only interpolate while playing on both sides of the step.
    this.prevPlayer = before.phase === 'playing' && this.run.phase === 'playing' ? before.player : this.run.player;
    this.prevCarts = before.phase === 'playing' && this.run.phase === 'playing' ? before.carts : this.run.carts;
    this.prevLianas = before.phase === 'playing' && this.run.phase === 'playing' ? before.lianas : this.run.lianas;
    this.noteCartLooks();
    this.stepCamera(before);
    this.ticks++;
    if (this.run.phase !== before.phase) this.phaseSince = this.ticks;
    if (this.run.phase === 'clear' && before.phase !== 'clear') {
      this.results = openResults(this.hasNext());
      if (inGame(this.entry)) this.saveClear(); // a test level has no exit; one built ahead of its place (GDD-WLD-26) saves nothing
    } else if (inGame(this.entry) && this.run.phase === 'gameover' && before.phase !== 'gameover') {
      // GDD-PRG-02, GDD-LIFE-05: the hilos the run collected are kept for good, and the current game moves on (`moveGame`). A test level
      // touches none of them.
      this.setProgress(recordHilos(this.progress[this.entry.id], this.run));
      this.moveGame('gameover');
      this.writeProgress();
      // `activeWallet` is only non-null with `CHAIN_FEATURES`, and `syncCurrentWalletSlot` gates its body on `CHAIN_FEATURES` (L-025).
      if (this.activeWallet !== null) this.syncCurrentWalletSlot(this.activeWallet);
    } else if (inGame(this.entry) && !this.replay && this.run.checkpointIndex > before.checkpointIndex) {
      this.setSavedRun(checkpointRun(this.run, this.entry.id)); // GDD-PRG-02: the checkpoint moved on
      this.writeProgress();
    }
    // GDD-UI-05: the tutorial tips follow Poncho by steps, so they stand still with the game.
    const tips = this.entry.tips;
    if (tips) {
      this.tipsDoneNow = nextTipsDone(this.tipsDoneNow, tips, before, this.run, this.level);
      this.tipFade = stepTipFade(this.tipFade, activeTip(tips, this.run.player.x, this.run.phase, this.tipsDoneNow));
      this.tipStep++;
    }
    this.pose = stepPose(this.pose, before, this.run);
    if (before.claw.phase === 'idle' && this.run.claw.phase === 'windup') this.swings++;
    this.spits += this.run.fireballs.filter((f) => f.age === 0).length;
    const { player } = this.run;
    if (player.grounded) {
      if (this.peak > 0) this.lastPeak = this.peak;
      this.peak = 0;
    } else {
      this.peak = Math.max(this.peak, this.floorY - player.y);
    }
  }

  /**
   * Draws Poncho. Interpolated between the last two simulation states while playing. While waiting to respawn he is
   * hidden and then flips in; after it he blinks while invulnerable (GDD-LIFE-02).
   */
  private renderBody(alpha: number): void {
    const lerp = (a: number, b: number) => a + (b - a) * alpha;
    const { player } = this.run;
    if (this.run.phase === 'gameover' || (this.run.phase === 'respawning' && isOutOfLives(this.run.lives))) {
      // GDD-LIFE-05: no flip after the last life; he stays hidden until the screen is done and the restart flips him in.
      this.body.setVisible(false);
    } else if (this.run.phase === 'respawning') {
      // GDD-LIFE-02: hidden at first, then he drops in above the respawn point, turning once, and lands feet-first.
      const pose = flipPose(this.run.wait);
      const at = respawnPoint(this.run, this.level);
      // GDD-ART-04: the turn is drawn by the flip's frames (`stepPose`), so the body itself is not turned.
      this.body.setPosition(at.x, at.y - pose.dy - HITBOX.height / 2).setRotation(0).setVisible(pose.visible);
    } else {
      this.body.setPosition(lerp(this.prevPlayer.x, player.x), lerp(this.prevPlayer.y, player.y) - HITBOX.height / 2).setRotation(0).setVisible(true);
    }
    // GDD-UI-02, GDD-ART-04: on the clear screen he plays the victory above the veil and under the screen's lines and menu.
    this.body.setDepth(this.run.phase === 'clear' ? 9.1 : 3);
    this.bodySprite.setFrame(this.pose.frame).setFlipX(this.pose.flip);
    this.paintCling(this.run.phase === 'playing' && player.clinging === true ? (player.wallSide ?? 0) : 0);
    // The blink phase comes from the invulnerability counter, so it is the same every time: bright for the first
    // 0.1 s after a respawn, then dim and bright in turn.
    // GDD-ART-04: the victory on the clear screen is drawn whole, even when he reached the exit blinking after a hit.
    this.body.setAlpha(this.run.phase !== 'clear' && Math.floor(this.run.invulnerable / BLINK_STEPS) % 2 === 1 ? 0.3 : 1);
    // GDD-PWR-01, GDD-ART-04: in Taco he holds a taco at his frame's hand, mirrored with him; it follows the body, blink and all. The claw
    // swipe sits on the claw's box, the spit's flame and the crumbs of a bite at his frame's mouth (`ponchoParts`).
    const parts = ponchoParts(this.pose, { ...player, x: this.body.x, y: this.body.y + HITBOX.height / 2 }, this.run.claw);
    const place = (image: Phaser.GameObjects.Image, sheet: ItemSheet, part: { look: ItemLook; x: number; y: number } | null, flip: boolean) => {
      image.setVisible(part !== null && this.body.visible);
      if (part) image.setFrame(itemFrame(sheet, part.look)).setPosition(part.x, part.y).setFlipX(flip);
    };
    place(this.heldImage, 'held', parts.held, this.pose.flip);
    this.heldImage.setAlpha(this.body.alpha);
    place(this.swipeImage, 'swipe', parts.swipe, this.run.claw.dir < 0);
    place(this.fxImage, 'fx', parts.fx, this.pose.flip);
    this.heldPower = this.heldImage.visible ? this.run.power : 'base';
    // L-010: what was drawn for the claw, read back from the images: his wind-up frame, or a swipe frame shown.
    const look = ponchoLookAt(Number(this.bodySprite.frame.name));
    this.clawPainted = this.swipeImage.visible ? 'swing' : this.body.visible && look === 'clawWind' ? 'windup' : 'none';
    this.drawGlow();
  }

  /**
   * GDD-PWR-04: his glow, drawn after the body's frame, position and alpha are final (L-033). While the Chile Fantasma runs, in play and
   * with the body drawn, four copies of his frame (the same texture, frame, mirroring and alpha, so they hide with him and blink with him)
   * sit one drawing pixel off him each way, tinted solid gold (pale gold for the last 2 s); the sparkles, flame and streaks of `glowFx` float
   * round his middle. Otherwise every one of them is hidden, on the clear and game over screens too.
   */
  private drawGlow(): void {
    const { player } = this.run;
    const tone = this.run.phase === 'playing' && this.body.visible ? glowLook(this.run.fantasma) : null;
    this.glowTone = tone;
    const offsets = glowOffsets();
    this.glowCopies.forEach((copy, i) => {
      copy.setVisible(tone !== null);
      if (tone === null) return;
      copy
        .setFrame(this.pose.frame)
        .setFlipX(this.pose.flip)
        .setPosition(this.body.x + this.bodySprite.x + offsets[i]!.x, this.body.y + this.bodySprite.y + offsets[i]!.y)
        .setAlpha(this.body.alpha)
        .setTint(parseInt(glowColour(tone).slice(1), 16));
    });
    const fx = glowFx(this.run.clock, tone, glowMotion(player), player.facing);
    this.glowSparks.forEach((image, i) => {
      const f = fx[i];
      image.setVisible(f !== undefined);
      if (f) image.setFrame(itemFrame('glow', f.look)).setFlipX(f.flip).setPosition(this.body.x + f.x, this.body.y + f.y).setAlpha(this.body.alpha);
    });
  }

  override update(_time: number, deltaMs: number): void {
    const dev = this.devKeys;
    if (dev) {
      if (Phaser.Input.Keyboard.JustDown(dev.lose)) this.setLives(loseLife(this.run.lives));
      if (Phaser.Input.Keyboard.JustDown(dev.ofrenda)) this.setLives(activateOfrenda(this.run.lives, `dev-${this.devOfrendas++}`));
      if (Phaser.Input.Keyboard.JustDown(dev.veladora)) this.setLives(collectVeladora(this.run.lives, `dev-${this.devVeladoras++}`));
    }

    this.touch.setFuego(this.run.power === 'fuego'); // the Fuego button is there only in the Fuego state (GDD-CTL-03)
    // GDD-CTL-03: the buttons kept clear of the safe-area insets first, so this frame's fingers and everything drawn by the buttons'
    // places (the hilo counter goes by the pause button, GDD-UI-01) use where they are now (L-033).
    this.touch.updateSafeArea();
    this.placeHud();
    // GDD-CTL-02: the gamepads, read once per frame (browsers report them only when asked, so they cannot be latched, GDD-CTL-04).
    this.pauseEvents.push(...this.pad.poll(readGamepads()));
    if (this.pad.active()) this.device = 'pad'; // GDD-UI-05
    let input = this.readInput();
    if (this.holdAtStart) {
      this.holdAtStart = false;
      input = this.endPause();
    }

    const settingsBefore = this.settings;
    const volumeChanged = () => this.settings.master !== settingsBefore.master || this.settings.effects !== settingsBefore.effects;
    const languageChanged = () => this.settings.language !== settingsBefore.language;
    const opacityChanged = () => this.settings.buttonOpacity !== settingsBefore.buttonOpacity;
    const layoutChanged = () => this.settings.layout !== settingsBefore.layout;
    const movementChanged = () => this.settings.movement !== settingsBefore.movement;
    const shakeChanged = () => this.settings.shake !== settingsBefore.shake;
    const settingsChanged = () => volumeChanged() || languageChanged() || opacityChanged() || layoutChanged() || movementChanged() || shakeChanged();

    if (CHAIN_FEATURES) this.syncActiveWalletSave();

    // GDD-UI-02: the title screen. While it is up no step runs, and the pause events go to it: the title menu, its settings screen,
    // a tap that starts the level; Escape, P and losing focus do nothing on the menu. The button that started the level counts as
    // already held, as after a resume.
    if (this.title.shown) {
      const frame = titleFrame(this.title, this.pauseEvents, buttonsDown(input), this.settings, CHAIN_FEATURES ? playerEvent : null);
      this.title = frame.state;
      this.settings = frame.settings;
      this.pauseEvents = [];
      if (CHAIN_FEATURES && frame.playerAction === 'account') {
        const action = accountAction(playerState(serverConfig(), walletSession()));
        if (action === 'signIn') {
          void startWalletSignIn({
            site: { domain: window.location.host, uri: window.location.origin },
            onSignedIn: (wallet, fetchFn, isStillActive) =>
              syncWalletOnAuth({
                wallet,
                fetchFn,
                storage: safeStorage(),
                shape: { levels: SAVED_LEVELS, worlds: SAVED_WORLD_LEVELS },
                ofrendas: SAVED_OFRENDAS,
                worlds: SAVED_WORLDS,
                isStillActive,
              }).then(() => undefined),
          });
        } else if (action === 'signOut') void startWalletSignOut();
      }
      if (!this.title.shown) {
        if (settingsChanged()) this.writeSettings();
        if (frame.start === 'map') {
          this.openMap();
          return;
        }
        // GDD-UI-02: "Start" plays what the address or the save says; "Continue" resumes the saved run in its level (GDD-PRG-02). A level
        // other than the one behind the title starts at once as a scene of its own, the press held.
        const saved = frame.start === 'continue' ? this.savedRun! : null;
        const start = startLevel(window.location.search, this.startSave());
        const level = saved ? levelById(saved.level)! : start.entry;
        if (level.id !== this.entry.id) {
          if (saved) this.replaceWith({ entry: level, direct: true, resume: saved });
          else this.startNext(level, start.lives);
          return;
        }
        this.markTutorial();
        if (saved) this.resumeHere(saved);
        input = this.endPause();
      }
      // No step runs while the title stays up, so the title frame is what uses the latched presses: they are spent, or a Left
      // tapped on the settings screen would stay pending and make the held Left look like a new press at the next frame.
      else this.consumeLatches();
    }

    // GDD-UI-02: apply the pause events since the last frame, in order. While paused no step runs; on resume
    // every button down counts as already held, so a press made while paused does nothing until pressed again.
    // Picking Map leaves the level for the world map (GDD-UI-07).
    // GDD-UI-02: while the level clear screen shows its results menu, the events go to it (and through it to the pause).
    const wasPaused = this.pauseState.paused;
    let pick: ResultsItem | null = null;
    let frame: { state: PauseState; map: boolean; settings: Settings };
    if (this.results !== null && resultsShown(this.run)) {
      const shown = resultsFrame(this.pauseState, this.results, this.pauseEvents, this.hasNext(), this.settings);
      this.results = shown.menu;
      pick = shown.pick;
      frame = { state: shown.pause, map: pick === 'map', settings: shown.settings };
    } else frame = pauseFrame(this.pauseState, this.pauseEvents, this.settings);
    this.pauseEvents = [];
    this.settings = frame.settings;
    if (frame.map) {
      if (settingsChanged()) this.writeSettings();
      this.openMap();
      return;
    }
    if (pick !== null) {
      // The next level, or this one again, as a fresh scene at once with the press held (GDD-UI-02), with the lives at the clear if it is
      // in the same world (GDD-LIFE-05), or with seven where it is a replay (GDD-PRG-02).
      if (settingsChanged()) this.writeSettings();
      if (pick === 'next') this.replaceWith({ ...this.nextLevel()!, direct: true });
      else this.replaceWith({ ...retryPick(this.entry, this.run.lives.lives, this.replay), direct: true });
      return;
    }
    this.pauseState = frame.state;
    if (!wasPaused && this.pauseState.paused) this.notePause();
    if (wasPaused && !this.pauseState.paused) input = this.endPause();

    // GDD-PRG-02: a change is saved at once. GDD-UI-02: a volume change plays the jump sound at the new volume, so the player hears
    // it, and a language, Button opacity, Layout, Movement or Screen shake change plays nothing; a setting already at its end changes nothing, so nothing is saved or played.
    if (settingsChanged()) this.writeSettings();
    if (volumeChanged()) this.playSfx('jump');

    let stepped = false;
    if (!this.paused && !this.pauseState.paused && !this.title.shown) {
      this.alpha = this.stepper.advance(deltaMs / 1000, () => {
        if (this.loopTick(input)) stepped = true;
      });
    } else if (this.paused) {
      this.alpha = 1;
    }
    // GDD-LIFE-05: the restart after the last life lost in another level: the world's first level starts at once as a scene of its own,
    // as the next level does (the press held, GDD-UI-02), with the restart's flip at its start.
    if (this.restartIn) {
      this.replaceWith({ entry: this.restartIn, direct: true, restart: true });
      return;
    }
    const alpha = this.alpha;
    // A latched tap is spent once a step has used it; if the frame ran no step it waits for the next one.
    if (stepped) this.consumeLatches();
    // Redraw when the lives change, and on every step while a triangle is cracking.
    if (this.run.lives.lives !== this.drawnLives || this.cracks.length > 0 || this.pulseDrawn !== null || this.run.power !== this.hudPower || this.run.keysHeld !== this.hudKeyCount) this.drawHud();
    this.drawDoorsAndKeys();
    this.drawTacos();
    this.drawHilos();
    this.drawHiloCounter();
    this.drawBossBar();
    this.drawPinatas();
    if (this.run.fragilesBroken.join() !== this.fragilesKey) this.drawFragiles();
    this.drawItems();
    this.drawFireballs();
    // The carts first: a Cacomixtle is drawn on the pose its cart was just drawn at (GDD-ENM-04).
    this.renderCarts(alpha);
    this.renderLianas(alpha);
    this.drawEnemies();
    this.drawDefeats();
    this.drawBoss();
    this.drawEstrella();
    if (this.level.catorce) this.drawCatorce();
    this.drawRocks();
    if (this.run.crumbles.map((c) => `${c.phase}${c.steps}`).join() !== this.crumblesKey) this.drawCrumbles();
    const key = this.usedKey();
    // GDD-AUD-02: the marimba plays when an ofrenda is used for the first time, not when a restart resets them.
    // L-025: `countUsed(key) > countUsed(this.ofrendasKey)` already implies `key !== this.ofrendasKey`.
    const activated = countUsed(key) > countUsed(this.ofrendasKey);
    this.drawOfrendas();
    if (activated) this.playSfx('ofrenda');

    this.renderPlatforms(alpha);
    this.market?.draw(this.run);
    this.renderBlocks(alpha);
    this.drawVeladora();
    this.drawExit();
    this.renderBody(alpha);
    this.followBody(alpha);
    this.drawCenote();
    // GDD-UI-02: from the frame of a language change every text is drawn in the new language.
    if (this.settings.language !== this.textLanguage) this.applyLanguage();
    // GDD-CTL-03: the touch buttons are drawn at the Button opacity in use from this frame.
    this.touch.setOpacity(this.settings.buttonOpacity);
    // GDD-CTL-03: and laid out at the Layout in use from this frame.
    this.touch.setLayout(this.settings.layout);
    // GDD-CTL-03, GDD-UI-02: with the left and right buttons or the slide stick, as the Movement in use from this frame says.
    this.touch.setMovement(this.settings.movement);
    // GDD-CTL-03 "In the menus": what of the touch buttons is drawn, from this frame's title, pause and results menu (all applied
    // above), before `drawTip()` asks for a tip's outline, which is drawn only round live buttons (L-033).
    // `resultsShown` alone: the results menu is opened at the clear's first step, a second before it shows.
    this.touch.setDrawn(touchDrawn(this.title, this.pauseState, resultsShown(this.run)));
    // GDD-CTL-03: after `setDrawn`, which says whether the stick is live, and before `drawTip()`, whose outline gives way to the demonstration (L-033).
    this.teachStick();
    this.drawGameOver();
    this.drawClear();
    this.drawTip();
    this.drawPause();
    this.drawTitle();
    this.drawSettings();
    // GDD-ART-07: the bars beside the picture, bright while the title is up and muted in a level, after this frame has said which (L-033). The
    // picture's place is the rectangle Phaser keeps of its canvas.
    this.sideBars.update(this.scale.canvasBounds, !this.title.shown);
    this.updateArmour();
  }

  /**
   * GDD-BOS-04: the armour's loop, each frame (the pause is per frame, not per step): played when `catorceLoop` wants it and it is not playing (Phaser starts a sound on a locked context
   * all the same, GDD-AUD-01, and it is heard from the unlock), stopped when it wants none, and at the Effects
   * volume now (the settings screen's row takes hold at once). The pause is the player's pause menu, its settings screen and the title (`pauseState.paused`, `title.shown`), not the
   * test hook's `pause()`, which only holds the steps still.
   */
  private updateArmour(): void {
    if (this.armourLoop === null) return; // its file is not in (GDD-TEC-03)
    const wants = catorceLoop(this.run, this.level, this.pauseState.paused || this.title.shown) !== null;
    // Phaser's `stop` does nothing to a sound that is not playing (so no guard on it), but its `play` starts a sound that is playing again from its beginning.
    if (!wants) this.armourLoop.stop();
    else if (!this.armourLoop.isPlaying) this.armourLoop.play();
    this.armourLoop.volume = sfxVolume(this.settings);
  }

  /**
   * GDD-PRG-02: on the step Poncho reaches the exit of a level whose progress is saved, the run's hilos, medal and time join the
   * saved ones. `bestBefore` is the level's entry from before, which the clear screen compares with (GDD-UI-02). The sandbox, a test
   * level, is never saved (GDD-PRG-02): it has no exit so it never clears, and `readSave` drops any id outside `SAVED_LEVELS`.
   */
  private saveClear(): void {
    this.bestBefore = this.progress[this.entry.id];
    this.setProgress(recordClear(this.bestBefore, this.run, this.level));
    this.moveGame('clear');
    this.writeProgress();
    // `activeWallet` is only non-null with `CHAIN_FEATURES`, and `syncCurrentWalletSlot` gates its body on `CHAIN_FEATURES` (L-025).
    if (this.activeWallet !== null) this.syncCurrentWalletSlot(this.activeWallet);
  }

  /**
   * GDD-PRG-02, GDD-LIFE-05, GDD-UI-02: the current game after this run's clear or its Siete vidas gastadas screen: the world's lives (those
   * at the exit, or 0: it restarts at its first level with seven, however that is reached), where its run goes on, the device time of that
   * (GDD-TEC-10), and no saved run. A replay leaves all of it alone. The caller writes the save.
   */
  private moveGame(event: 'clear' | 'gameover'): void {
    if (this.replay) return;
    // GDD-LIFE-05: the lives at the exit are the ones the world keeps ("Start" plays its run's level with them); at the screen there are none left.
    this.setWorldLives(worldLivesAfter(this.worldLives, this.entry, this.run.lives.lives));
    // GDD-UI-02, GDD-PRG-02: the run goes on to the next level of the world, or starts anew after its last or at the screen.
    this.setWorldAt(worldAtAfter(this.worldAt, this.entry, event));
    // GDD-PRG-02, GDD-TEC-10: device time of this world run's save, in ms.
    this.setWorldSavedAt(worldSavedAtAfter(this.worldSavedAt, this.entry, Date.now()));
    this.setSavedRun(null);
  }

  /** GDD-PRG-02: this level's saved progress is now `now`, kept for the visit too (when guest) where the browser refuses storage; the caller writes the save. */
  private setProgress(now: LevelProgress): void {
    this.progress = { ...this.progress, [this.entry.id]: now };
    if (this.activeWallet === null) progressThisVisit = { ...progressThisVisit, [this.entry.id]: now };
  }

  /** GDD-LIFE-05, GDD-PRG-02: the lives saved per world are now `now`, kept for the visit too (when guest) where the browser refuses storage; the caller writes the save. */
  private setWorldLives(now: Readonly<Record<string, number>>): void {
    this.worldLives = now;
    if (this.activeWallet === null) worldLivesThisVisit = now;
  }

  /** GDD-UI-02, GDD-PRG-02: where each world's run is now `now`, kept for the visit too (when guest) where the browser refuses storage; the caller writes the save. */
  private setWorldAt(now: Readonly<Record<string, string>>): void {
    this.worldAt = now;
    if (this.activeWallet === null) worldAtThisVisit = now;
  }

  /** GDD-PRG-02, GDD-TEC-10: when each world's run was last saved in ms, kept for the visit too (when guest) where the browser refuses storage. */
  private setWorldSavedAt(now: Readonly<Record<string, number>>): void {
    this.worldSavedAt = now;
    if (this.activeWallet === null) worldSavedAtThisVisit = now;
  }

  /** GDD-UI-02, GDD-LIFE-05: what "Start" reads: whether the tutorial has started, the progress, the lives saved per world and where each world's run is. */
  private startSave(): StartSave {
    return { tutorialPlayed: this.tutorialPlayed, levels: this.progress, worldLives: this.worldLives, worldAt: this.worldAt };
  }

  /** GDD-PRG-02: the saved run is now `run` (null drops it), kept for the visit (when guest) where the browser refuses storage; the caller writes the save. */
  private setSavedRun(run: SavedRun | null): void {
    this.savedRun = run;
    if (this.activeWallet === null) runThisVisit = run;
  }

  /** Snapshot of the currently active progress slot (without settings). */
  private currentWalletSlot(): WalletSlot {
    return {
      tutorialPlayed: this.tutorialPlayed,
      worldLives: this.worldLives,
      worldAt: this.worldAt,
      worldSavedAt: this.worldSavedAt,
      levels: this.progress,
      run: this.savedRun,
    };
  }

  /** GDD-PRG-02: writes browser-local settings to `SAVE_KEY` without touching guest progress/levels/run while signed into a wallet. */
  private writeSettings(): void {
    settingsThisVisit = this.settings;
    try {
      if (this.activeWallet === null) {
        window.localStorage.setItem(
          SAVE_KEY,
          saveText({ settings: this.settings, tutorialPlayed: this.tutorialPlayed, worldLives: this.worldLives, worldAt: this.worldAt, worldSavedAt: this.worldSavedAt, levels: this.progress, run: this.savedRun }),
        );
      } else {
        const guest = readSave(window.localStorage.getItem(SAVE_KEY), this.settings.language, SAVED_LEVELS, SAVED_OFRENDAS, SAVED_WORLDS, SAVED_WORLD_LEVELS);
        window.localStorage.setItem(SAVE_KEY, saveText({ ...guest, settings: this.settings }));
      }
    } catch {
      // storage refused: the settings last until the page closes
    }
  }

  /** GDD-PRG-02, GDD-CHAIN-02: writes active progress/levels/run to guest `SAVE_KEY` or the active wallet's browser slot (never touches `SAVE_KEY` while signed in). */
  private writeProgress(): void {
    if (CHAIN_FEATURES && this.activeWallet !== null) {
      saveWalletSlotLocal(this.activeWallet, this.currentWalletSlot(), safeStorage());
      return;
    }
    try {
      window.localStorage.setItem(
        SAVE_KEY,
        saveText({ settings: this.settings, tutorialPlayed: this.tutorialPlayed, worldLives: this.worldLives, worldAt: this.worldAt, worldSavedAt: this.worldSavedAt, levels: this.progress, run: this.savedRun }),
      );
    } catch {
      // storage refused: the progress lasts until the page closes
    }
  }

  /** GDD-PRG-02, GDD-TEC-10, GDD-CHAIN-02: syncs ONLY the active wallet's browser slot to `POST /api/v1/save` on clear or game over. */
  private syncCurrentWalletSlot(wallet: string): void {
    // Required so the bundler drops `syncWalletInSession` and `/api/v1/save` from class method bodies when `CHAIN_FEATURES` is false (L-114).
    if (!CHAIN_FEATURES) return;
    const startEpoch = walletEpoch();
    const slot = this.currentWalletSlot();
    void syncWalletInSession({
      wallet,
      slot,
      fetchFn: (url, init) => fetch(url, init),
      storage: safeStorage(),
      shape: { levels: SAVED_LEVELS, worlds: SAVED_WORLD_LEVELS },
      // `startWalletSignOut`, `loadWalletSession` and `startWalletSignIn` all advance `walletEpoch` (L-025).
      isStillActive: () => walletEpoch() === startEpoch,
    });
  }

  /** GDD-PRG-02, GDD-CHAIN-02: switches active save slot whenever wallet session or wallet sync revision changes (sign-in, boot restore, sign-out, in-session merge). */
  private syncActiveWalletSave(): void {
    if (!CHAIN_FEATURES) return;
    const session = walletSession();
    const wanted = session.status === 'wallet' ? session.wallet : null;
    const rev = walletSaveRevision();
    if (wanted === this.activeWallet && rev === this.walletRevision) return;
    this.activeWallet = wanted;
    this.walletRevision = rev;
    const slot = wanted !== null ? readWalletSlotCached(wanted, safeStorage(), SAVED_LEVELS, SAVED_OFRENDAS, SAVED_WORLDS, SAVED_WORLD_LEVELS) : guestVisitSlot();
    this.tutorialPlayed = slot.tutorialPlayed;
    this.progress = { ...slot.levels };
    this.worldLives = slot.worldLives;
    this.worldAt = slot.worldAt;
    this.worldSavedAt = slot.worldSavedAt;
    this.savedRun = slot.run;
    if (this.title.shown) {
      // GDD-TEC-09, L-110: only rebuild `this.unlocked` and `this.level` alongside a fresh run and recorder header on the title screen,
      // never mid-run while a recording is active (a scene transition reads the updated progress in `create`).
      this.unlocked = unlockedAbilities(this.progress);
      this.level = withUnlocks(this.entry.level, this.unlocked);
      this.title = titleWithContinue(this.title, this.savedRun !== null);
      const start = startLevel(window.location.search, this.startSave());
      const lives = start.entry.id === this.entry.id ? start.lives : LIVES_MAX;
      const savedHilos = this.progress[this.entry.id]?.hilos;
      this.run = startRun(this.level, savedHilos, lives);
      this.beginRecord('start', savedHilos, lives);
      this.prevPlayer = this.run.player;
      this.prevCarts = this.run.carts;
      // No lianas' step before to set (`prevLianas`): no step runs under the title, and the way to it (`create`) leaves every liana at rest (L-025).
      this.drawnLives = this.run.lives.lives;
      this.cracks = [];
      this.pulseStart = null;
      this.drawHud();
    }
  }

  /**
   * GDD-UI-02: sets every text that switches with the Language row in the language in use (the table in `src/ui/text.ts`) and notes
   * the language, so `update()` sets them again on the frame it changes. "Hilos", the language names and the sandbox's placeholder
   * lines are the same in every language, and the tips and the upright prompts read the language where they are drawn.
   */
  private applyLanguage(): void {
    const t = TEXT[this.settings.language];
    this.titleItems.continue.setText(t.continue);
    this.titleItems.start.setText(t.start);
    this.titleItems.map.setText(t.map);
    this.titleItems.settings.setText(t.settings);
    this.pauseTitle.setText(t.paused);
    this.pauseItems.resume.setText(t.resume);
    this.pauseItems.settings.setText(t.settings);
    this.pauseItems.map.setText(t.map);
    this.settingsTitle.setText(t.settings);
    this.settingsLabels.master.setText(t.master);
    this.settingsLabels.effects.setText(t.effects);
    this.settingsLabels.language.setText(t.language);
    this.settingsLabels.buttonOpacity.setText(t.buttonOpacity);
    this.settingsLabels.layout.setText(t.layout);
    this.settingsLabels.movement.setText(t.movement);
    this.settingsLabels.shake.setText(t.shake);
    this.settingsLabels.back.setText(t.back);
    this.gameOverSubtitle.setText(t.gameOver);
    this.gameOverPrompt.setText(t.retry);
    this.clearTitle.setText(t.levelClear);
    // GDD-UI-01: the name of the level's boss (none in a level without one, where the name is hidden).
    const boss = levelBoss(this.level);
    this.bossName.setText(boss === null ? '' : t[BOSS_NAMES[boss]]);
    this.resultsItems.next.setText(t.next);
    this.resultsItems.retry.setText(t.retryLevel);
    this.resultsItems.map.setText(t.map);
    this.textLanguage = this.settings.language;
  }

  /** Spends every latched press (L-006): a step has used them, or no step will (the title screen). */
  private consumeLatches(): void {
    this.jumpLatch.consume();
    this.clawLatch.consume();
    this.fuegoLatch.consume();
    this.leftLatch.consume();
    this.rightLatch.consume();
    this.touch.consume();
  }

  /** GDD-UI-02: the game pauses. The fingers and the Left and Right keys down now keep pressing after it. */
  private notePause(): void {
    this.touch.notePause();
    this.pad.notePause();
    this.keysAtPause = new Map([...this.keys.left, ...this.keys.right].filter((k) => k.isDown).map((k) => [k, k.timeDown]));
  }

  /** What the keys, the touch controls and the gamepads press now. They work together: any can move or jump (GDD-CTL-01, GDD-CTL-02, GDD-CTL-03). */
  private readInput(): PlayerInput {
    const touch = this.touch.read();
    const pad = this.pad.input(); // the last poll: the same pad for every read in a frame
    // GDD-UI-02: a Left or Right key held back since a pause counts as up until it is released.
    for (const [k, t] of this.heldKeys) if (!k.isDown || k.timeDown !== t) this.heldKeys.delete(k);
    const leftKey = effectiveHeld(downExcept(this.keys.left, this.heldKeys), this.leftLatch);
    const rightKey = effectiveHeld(downExcept(this.keys.right, this.heldKeys), this.rightLatch);
    // Left and right also go in raw, before they cancel out in `move`: the Siete vidas gastadas screen counts a press of either (GDD-LIFE-05).
    return {
      left: leftKey || touch.left === true || pad.left === true,
      right: rightKey || touch.right === true || pad.right === true,
      move: Math.max(-1, Math.min(1, (rightKey ? 1 : 0) - (leftKey ? 1 : 0) + touch.move + pad.move)),
      jumpHeld: effectiveHeld(down(this.keys.jump), this.jumpLatch) || touch.jumpHeld || pad.jumpHeld,
      claw: effectiveHeld(down(this.keys.claw), this.clawLatch) || touch.claw === true || pad.claw === true,
      fuego: effectiveHeld(down(this.keys.fuego), this.fuegoLatch) || touch.fuego === true || pad.fuego === true,
    };
  }

  /**
   * GDD-UI-02: the level goes on after a resume or the title screen. A finger or a Left or Right key that went down meanwhile is
   * no game press: it is ignored until it lifts, so the input is read again without it. Every button down counts as already held.
   */
  private endPause(): PlayerInput {
    this.touch.holdBack();
    this.pad.holdBack();
    for (const k of [...this.keys.left, ...this.keys.right]) if (k.isDown && this.keysAtPause.get(k) !== k.timeDown) this.heldKeys.set(k, k.timeDown);
    this.keysAtPause = new Map();
    // A quick tap of Left or Right while paused is spent too. Jump, claw and Fuego taps are held by `resumeHeld` instead.
    this.leftLatch.consume();
    this.rightLatch.consume();
    const now = this.readInput();
    this.run = resumeHeld(this.run, now);
    this.recorder?.held(now); // GDD-TEC-09: the same buttons, held outside any step
    return now;
  }

  /**
   * GDD-PRG-02: "Continue" over this scene's own level: the run is the saved one, flipping in at its ofrenda (`resumeRun`). The picture
   * is told of it as a restart: the lives saved are no lives just lost (no crack), and the ofrendas used are no marimba.
   */
  private resumeHere(saved: SavedRun): void {
    const savedHilos = this.progress[this.entry.id]?.hilos;
    this.run = resumeRun(this.level, saved, savedHilos);
    this.beginRecord('resume', savedHilos, undefined, saved);
    this.prevCarts = this.run.carts;
    this.defeats = [];
    // No effects of La Catorce to clear here, nor a held cart (`catorceHeld`), nor a liana swung on the step before (`prevLianas`; a resumed run's lianas are at rest): no step runs under the title, and the way to it (`create`) leaves none (L-025).
    this.rangLeft = [];
    this.drawnLives = this.run.lives.lives;
    this.cracks = [];
    this.drawHud();
    this.drawOfrendas();
  }

  /** GDD-UI-02, GDD-PRG-02: what "Next level" plays (`nextPick`), or null where there is none (3-4, World 3's last level, or a test level). */
  private nextLevel(): MapPick | null {
    return nextPick({ ...this.startSave(), run: this.savedRun }, this.entry, this.run.lives.lives, this.replay);
  }

  /** GDD-UI-02: whether the results menu's "Next level" row can be chosen. */
  private hasNext(): boolean {
    return this.nextLevel() !== null;
  }

  /**
   * GDD-UI-02: a level picked over another on the title screen starts at once: a fresh run in a scene of its own, which draws that level
   * and takes the place of this one, with `lives` (GDD-LIFE-05; left out, seven). Its first frame counts the buttons down as already held,
   * so the press does not jump, claw or spit there.
   */
  private startNext(next: LevelEntry, lives?: number): void {
    this.replaceWith({ entry: next, direct: true, lives });
  }

  /** This scene is removed and a fresh one, with its own key, takes its place and starts. */
  private replaceWith(options: PlayOptions): void {
    swapScene(this, new PlayScene(options));
  }

  /** GDD-UI-07: the world map takes this scene's place, open on the level left where `leftOn` says so, else where the current game stands. */
  private openMap(): void {
    swapScene(this, mapScene(this.settings.language, leftOn(this.savedRun, this.entry.id, this.replay)));
  }

  /** GDD-UI-02, GDD-PRG-02: 0-1 counts as played from the moment it starts, by "Start", "Continue" or the world map, and that is saved. */
  private markTutorial(): void {
    if (this.entry.id !== TUTORIAL_ID || this.tutorialPlayed) return;
    this.tutorialPlayed = true;
    if (this.activeWallet === null) playedThisVisit = true;
    this.writeProgress();
  }

  /**
   * GDD-UI-02, GDD-ART-07: the pause screen. Sideways it shows the menu, the chosen item on the red plate; upright the menu is hidden
   * and the prompt asks to turn the device sideways. The rows follow the window, since they grow on a small screen, and the panel ends
   * under them, or upright under the prompt. While the settings screen is open it takes the pause screen's place.
   */
  private drawPause(): void {
    const settingsOpen = this.pauseState.settings !== null;
    this.pauseScreen.setVisible(this.pauseState.paused && !settingsOpen);
    const upright = this.pauseState.portrait;
    this.pausePrompt.setText(upright ? TEXT[this.settings.language].sideways : '');
    this.pauseRows = layoutPauseMenu(this.scale.displaySize.width / BASE_WIDTH);
    // On a low screen the rows stand higher than their top (`layoutPauseMenu`), and the panel and its title with them.
    const raise = upright ? 0 : PAUSE_MENU.top - this.pauseRows[0]!.y;
    this.pauseTitle.setY(UI_PANEL.pause.titleTop - raise);
    this.pausePanel.place(panelBox({ w: UI_PANEL.pause.w, top: UI_PANEL.pause.top - raise }, bottomUnder(upright ? [promptBox(this.pausePrompt.textHeight)] : this.pauseRows)));
    for (const row of this.pauseRows) {
      const chosen = row.item === this.pauseState.choice;
      this.pauseItems[row.item].setPosition(row.x + row.w / 2, row.y + row.h / 2).setColor(chosen ? UI_LOOK.cream : UI_LOOK.dim).setVisible(!upright);
    }
    this.pausePlates.draw(this.pauseRows, this.pauseRows.findIndex((r) => r.item === this.pauseState.choice), !upright);
  }

  /**
   * GDD-UI-02, GDD-ART-07: the title screen and its prompt line, which tells an upright phone to turn sideways first. Sideways the title
   * menu is there, the chosen item on the red plate, as the pause menu; upright it is hidden. While the settings screen is open it
   * takes the title screen's place.
   */
  private drawTitle(): void {
    this.titleScreen.setVisible(this.title.shown && this.title.settings === null && this.title.player === null);
    // The touch buttons press again from the frame the title goes, not one frame later; what of them is drawn comes from `setDrawn`.
    this.touch.setHidden(this.title.shown);
    this.titlePromptText.setText(titlePrompt(this.title.portrait, TEXT[this.settings.language].sideways));
    const upright = this.title.portrait;
    this.titleRows = layoutTitleMenu(this.scale.displaySize.width / BASE_WIDTH, this.title.hasContinue);
    this.titleItems.continue.setVisible(false); // the loop shows it again while a run is saved
    for (const row of this.titleRows) {
      const chosen = row.item === this.title.choice;
      this.titleItems[row.item].setPosition(row.x + row.w / 2, row.y + row.h / 2).setColor(chosen ? UI_LOOK.cream : UI_LOOK.dim).setVisible(!upright);
    }
    // With the player chip chosen, which is no row of the menu and turns red itself, no plate is red.
    this.titlePlates.draw(this.titleRows, this.titleRows.findIndex((r) => r.item === this.title.choice), !upright);
    // GDD-UI-06: the chip and the player screen, with the safe-area insets and the language of this frame.
    this.playerView?.draw(this.title, this.settings.language, this.scale.displaySize.width / BASE_WIDTH, this.touch.safeInsets());
    this.hideBehindTitle();
  }

  /**
   * GDD-ART-07: while the title is up, its settings and player screens too, the level behind shows no HUD and no Poncho. Its enemies,
   * hilos and the rest stay.
   */
  private hideBehindTitle(): void {
    const { shown } = this.title;
    // Nothing else shows or hides these once they are made, so they are set both ways.
    this.hud.setVisible(!shown);
    this.bossName.setVisible(!shown && isBossLevel(this.level));
    this.bossBarGfx.setVisible(!shown);
    this.hiloIcon.setVisible(!shown);
    this.hiloText.setVisible(!shown);
    if (!shown) return;
    // The rest are shown again by their own drawing: the tip by `drawTip` and Poncho, what he holds, his claw and glow by `renderBody`
    // on every frame, the power-up icon and the keys by `drawHud` when they change (the run under the title is fresh, with neither).
    for (const object of [this.tipBox, this.body, this.heldImage, this.swipeImage, this.fxImage, ...this.glowCopies, ...this.glowSparks]) object.setVisible(false);
  }

  /**
   * GDD-UI-02, GDD-ART-07: the settings screen, open from the pause menu or the title menu. Sideways it shows the rows that fit, the chosen one
   * cream on the red plate and the others dimmed on dark ones; a volume row has "<" and ">" and its bars, the Language row "<" and ">" and the language's own name
   * where the bars would be, the Button opacity, Layout, Movement and Screen shake rows "<" and ">" and the step's name there (GDD-CTL-03).
   * Where not all eight fit (on every screen) the list scrolls by whole rows, just far enough to show the chosen one, with a triangle on the title's line
   * while rows are hidden below (at the right) or above (at the left). Upright the rows and arrows
   * are hidden and the prompt asks to turn the device sideways; the chosen row and the scroll are kept. The rows follow the window.
   */
  private drawSettings(): void {
    const fromTitle = this.title.shown && this.title.settings !== null;
    const fromPause = !this.title.shown && this.pauseState.paused && this.pauseState.settings !== null;
    const row = fromTitle ? this.title.settings : fromPause ? this.pauseState.settings : null;
    const from = fromTitle ? 'title' : fromPause ? 'pause' : null;
    const upright = fromTitle ? this.title.portrait : this.pauseState.portrait;
    this.settingsScreen.setVisible(row !== null).setDepth(fromTitle ? 11 : 9.5);
    this.settingsPrompt.setText(row !== null && upright ? TEXT[this.settings.language].sideways : '');
    const k = this.scale.displaySize.width / BASE_WIDTH;
    const all = layoutSettingsMenu(k);
    const fit = rowsThatFit(all[0]!.h);
    // GDD-UI-02: the list scrolls just far enough to show the chosen row; with the screen closed it is at its top (row 0), so it opens there.
    // Upright the rows are hidden and the list keeps its scroll: the upright rows' height would scroll it. (A screen closed while upright
    // needs no reset here: it opens with Master volume chosen, which brings the list to its top, L-025.)
    if (!upright) this.settingsFirst = scrollFirst(row === null ? 0 : SETTINGS_ROWS.indexOf(row), this.settingsFirst, fit, all.length);
    this.settingsRows = shownSettingsRows(all, this.settingsFirst, fit);
    const painted: ReturnType<PonchoDebug['settingsDrawn']>['rows'] = [];
    const show = row !== null && !upright;
    this.settingsBars.clear();
    this.settingsPlates.draw(this.settingsRows, this.settingsRows.findIndex((r) => r.item === row), show);
    this.settingsLanguageValue.setVisible(false);
    this.settingsOpacityValue.setVisible(false);
    this.settingsLayoutValue.setVisible(false);
    this.settingsMovementValue.setVisible(false);
    this.settingsShakeValue.setVisible(false);
    this.settingsArrows.forEach((a) => a.setVisible(false));
    Object.values(this.settingsLabels).forEach((l) => l.setVisible(false));
    const arrows = show ? scrollArrows(all, this.settingsFirst, fit, k) : [];
    for (const a of arrows) {
      this.settingsBars.fillStyle(uiColour(UI_LOOK.cream), 1);
      if (a.dir === 'below') this.settingsBars.fillTriangle(a.x, a.y, a.x + a.w, a.y, a.x + a.w / 2, a.y + a.h);
      else this.settingsBars.fillTriangle(a.x + a.w / 2, a.y, a.x, a.y + a.h, a.x + a.w, a.y + a.h);
    }
    let arrow = 0;
    for (const r of this.settingsRows) {
      const label = this.settingsLabels[r.item];
      const chosen = r.item === row;
      const colour = chosen ? UI_LOOK.cream : UI_LOOK.dim;
      label.setVisible(show);
      if (r.item === 'back') {
        label.setPosition(r.x + r.w / 2, r.y + r.h / 2).setColor(colour);
        if (show) painted.push({ item: r.item, label: label.text, value: null, color: label.color });
        continue;
      }
      label.setPosition(r.x + SETTINGS_MENU.labelInset, r.y + r.h / 2).setColor(colour);
      const left = this.settingsArrows[arrow++]!;
      const right = this.settingsArrows[arrow++]!;
      left.setPosition(r.x + SETTINGS_MENU.arrowInset, r.y + r.h / 2).setColor(colour).setVisible(show);
      right.setPosition(r.x + r.w - SETTINGS_MENU.arrowInset, r.y + r.h / 2).setColor(colour).setVisible(show);
      if (r.item === 'language') {
        const name = LANGUAGE_NAMES[this.settings.language];
        this.settingsLanguageValue.setText(name).setPosition(languageValueX(r), r.y + r.h / 2).setColor(colour).setVisible(show);
        if (show) painted.push({ item: r.item, label: label.text, value: name, color: this.settingsLanguageValue.color, valueX: this.settingsLanguageValue.x });
        continue;
      }
      if (r.item === 'buttonOpacity') {
        const name = TEXT[this.settings.language][this.settings.buttonOpacity];
        this.settingsOpacityValue.setText(name).setPosition(languageValueX(r), r.y + r.h / 2).setColor(colour).setVisible(show);
        if (show) painted.push({ item: r.item, label: label.text, value: name, color: this.settingsOpacityValue.color, valueX: this.settingsOpacityValue.x });
        continue;
      }
      if (r.item === 'layout') {
        const name = TEXT[this.settings.language][this.settings.layout];
        this.settingsLayoutValue.setText(name).setPosition(languageValueX(r), r.y + r.h / 2).setColor(colour).setVisible(show);
        if (show) painted.push({ item: r.item, label: label.text, value: name, color: this.settingsLayoutValue.color, valueX: this.settingsLayoutValue.x });
        continue;
      }
      if (r.item === 'movement') {
        const name = TEXT[this.settings.language][this.settings.movement];
        const value = this.settingsMovementValue.setText(name).setPosition(languageValueX(r), r.y + r.h / 2).setColor(colour).setVisible(show);
        // L-010: this row is reported from what its text object holds, not from what was handed to it (the other steps rows are older code
        // and still report their variables).
        if (value.visible) painted.push({ item: r.item, label: label.text, value: value.text, color: value.color, valueX: value.x, valueY: value.y });
        continue;
      }
      if (r.item === 'shake') {
        const name = TEXT[this.settings.language][this.settings.shake];
        this.settingsShakeValue.setText(name).setPosition(languageValueX(r), r.y + r.h / 2).setColor(colour).setVisible(show);
        if (show) painted.push({ item: r.item, label: label.text, value: name, color: this.settingsShakeValue.color, valueX: this.settingsShakeValue.x });
        continue;
      }
      if (!show) continue;
      const value = this.settings[r.item];
      for (const bar of volumeBars(r, value)) {
        // Whole px: in a row of an odd height the bars' middle falls on half a px.
        const y = Math.round(bar.y);
        if (bar.filled) this.settingsBars.fillStyle(uiColour(colour), 1).fillRect(bar.x, y, bar.w, bar.h);
        else this.settingsBars.lineStyle(1, uiColour(chosen ? UI_LOOK.crimson : UI_LOOK.greyed), 1).strokeRect(bar.x + 0.5, y + 0.5, bar.w - 1, bar.h - 1);
      }
      painted.push({ item: r.item, label: label.text, value, color: label.color });
    }
    this.settingsScrollPainted = { first: this.settingsFirst, fit, arrows, labels: SETTINGS_ROWS.filter((r) => this.settingsLabels[r].visible) };
    this.settingsPainted = {
      shown: this.settingsScreen.visible,
      title: this.settingsTitle.text,
      prompt: this.settingsPrompt.text,
      from,
      rows: painted,
      chosen: show ? row : null,
    };
  }
}
