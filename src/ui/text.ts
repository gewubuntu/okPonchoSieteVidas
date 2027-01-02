// GDD-UI-02: every text on screen that switches with the Language row, in each language. Pure data, no Phaser. The names "PONCHO",
// "Siete Vidas" and "Siete vidas gastadas", the language names and the sandbox's placeholder lines are the same in every language.
import type { Language } from '../sim/settings';

export interface UiText {
  /** GDD-PRG-02: the title menu's row that resumes the saved run. */
  readonly continue: string;
  readonly start: string;
  readonly tutorial: string;
  readonly settings: string;
  readonly paused: string;
  readonly resume: string;
  /** GDD-UI-07: the menus' row that opens the world map. */
  readonly map: string;
  readonly sideways: string;
  readonly master: string;
  readonly effects: string;
  readonly language: string;
  /** GDD-CTL-03: the Button opacity row's name and its three steps. */
  readonly buttonOpacity: string;
  readonly low: string;
  readonly medium: string;
  readonly high: string;
  /** GDD-CTL-03: the Layout row's name and its two steps. */
  readonly layout: string;
  readonly standard: string;
  readonly mirrored: string;
  /** GDD-CTL-03, GDD-UI-02: the Movement row's name and its two steps. */
  readonly movement: string;
  readonly buttons: string;
  readonly stick: string;
  /** GDD-UI-02: the Screen shake row's name and its two steps. */
  readonly shake: string;
  readonly on: string;
  readonly off: string;
  readonly back: string;
  readonly gameOver: string;
  readonly retry: string;
  readonly levelClear: string;
  /** The results menu's rows besides `map` (GDD-UI-02): "Next level" and "Retry" (`retry` is the game-over prompt). */
  readonly next: string;
  readonly retryLevel: string;
  /** GDD-UI-02: the best time's word, as in "Best 1:58", and the mark of a new best. */
  readonly best: string;
  readonly newBest: string;
  /** The medal lines, by `Medal` (GDD-PRG-03). */
  readonly bronze: string;
  readonly silver: string;
  readonly gold: string;
  /** GDD-BOS-02, GDD-UI-01: Don Zopilote's name on the boss bar, the same in every language. Each boss has its key (`BOSS_NAMES` in `bossBar.ts`). */
  readonly zopilote: string;
  /** GDD-BOS-03, GDD-UI-01: La Estrella's name on the boss bar, the same in every language. */
  readonly estrella: string;
  /** GDD-BOS-04, GDD-UI-01: La Catorce's name on the boss bar, the same in every language. */
  readonly catorce: string;
  /** GDD-BOS-05, GDD-UI-01: Balam's name on the boss bar, the same in every language. */
  readonly balam: string;
  /** GDD-BOS-06, GDD-UI-01: La Ronca's name on the boss bar, the same in every language. */
  readonly ronca: string;
  /** GDD-UI-07: the world map's pick, for the current game and for a level cleared before, and the word before the number of a level without a name. */
  readonly play: string;
  readonly replay: string;
  readonly level: string;
}

/** GDD-UI-02: the table of texts. The Spanish and German are Proposed. */
export const TEXT: Record<Language, UiText> = {
  en: {
    continue: 'Continue',
    start: 'Start',
    tutorial: 'Tutorial',
    settings: 'Settings',
    paused: 'Paused',
    resume: 'Resume',
    map: 'Map',
    sideways: 'Turn your device sideways',
    master: 'Master volume',
    effects: 'Effects volume',
    language: 'Language',
    buttonOpacity: 'Button opacity',
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    layout: 'Layout',
    standard: 'Standard',
    mirrored: 'Mirrored',
    movement: 'Movement',
    buttons: 'Buttons',
    stick: 'Stick',
    shake: 'Screen shake',
    on: 'On',
    off: 'Off',
    back: 'Back',
    gameOver: 'Game over',
    retry: 'Press any button to Retry',
    levelClear: 'Level clear!',
    next: 'Next level',
    retryLevel: 'Retry',
    best: 'Best',
    newBest: 'New best!',
    bronze: 'Bronze medal',
    silver: 'Silver medal',
    gold: 'Gold medal',
    zopilote: 'Don Zopilote',
    estrella: 'La Estrella',
    catorce: 'La Catorce',
    balam: 'Balam',
    ronca: 'La Ronca',
    play: 'Play',
    replay: 'Replay',
    level: 'Level',
  },
  es: {
    continue: 'Continuar',
    start: 'Jugar',
    tutorial: 'Tutorial',
    settings: 'Configuración',
    paused: 'Pausa',
    resume: 'Continuar',
    map: 'Mapa',
    sideways: 'Gira tu dispositivo de lado',
    master: 'Volumen general',
    effects: 'Volumen de efectos',
    language: 'Idioma',
    buttonOpacity: 'Opacidad de botones',
    low: 'Baja',
    medium: 'Media',
    high: 'Alta',
    layout: 'Disposición',
    standard: 'Estándar',
    mirrored: 'Invertida',
    movement: 'Movimiento',
    buttons: 'Botones',
    stick: 'Stick',
    shake: 'Temblor de pantalla',
    on: 'Sí',
    off: 'No',
    back: 'Volver',
    gameOver: 'Fin del juego',
    retry: 'Presiona cualquier botón para reintentar',
    levelClear: '¡Nivel superado!',
    next: 'Siguiente nivel',
    retryLevel: 'Reintentar',
    best: 'Récord',
    newBest: '¡Nuevo récord!',
    bronze: 'Medalla de bronce',
    silver: 'Medalla de plata',
    gold: 'Medalla de oro',
    zopilote: 'Don Zopilote',
    estrella: 'La Estrella',
    catorce: 'La Catorce',
    balam: 'Balam',
    ronca: 'La Ronca',
    play: 'Jugar',
    replay: 'Repetir',
    level: 'Nivel',
  },
  de: {
    continue: 'Weiter',
    start: 'Spielen',
    tutorial: 'Tutorial',
    settings: 'Einstellungen',
    paused: 'Pause',
    resume: 'Weiter',
    map: 'Karte',
    sideways: 'Dreh dein Gerät quer',
    master: 'Gesamtlautstärke',
    effects: 'Effektlautstärke',
    language: 'Sprache',
    buttonOpacity: 'Tastendeckkraft',
    low: 'Niedrig',
    medium: 'Mittel',
    high: 'Hoch',
    layout: 'Anordnung',
    standard: 'Standard',
    mirrored: 'Gespiegelt',
    movement: 'Bewegung',
    buttons: 'Tasten',
    stick: 'Stick',
    shake: 'Bildschirmwackeln',
    on: 'An',
    off: 'Aus',
    back: 'Zurück',
    gameOver: 'Spiel vorbei',
    retry: 'Drücke eine Taste für einen neuen Versuch',
    levelClear: 'Level geschafft!',
    next: 'Nächstes Level',
    retryLevel: 'Nochmal',
    best: 'Bestzeit',
    newBest: 'Neuer Rekord!',
    bronze: 'Bronzemedaille',
    silver: 'Silbermedaille',
    gold: 'Goldmedaille',
    zopilote: 'Don Zopilote',
    estrella: 'La Estrella',
    catorce: 'La Catorce',
    balam: 'Balam',
    ronca: 'La Ronca',
    play: 'Spielen',
    replay: 'Nochmal',
    level: 'Level',
  },
};

/** GDD-UI-02: the Language row shows the chosen language's own name, never translated. */
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', es: 'Español', de: 'Deutsch' };
