// GDD-UI-06: the texts of the player chip and the player screen, in each language, the working labels (user, 2026-12-01: "Working labels for
// now (Recommended)"; the Spanish and German are the main session's placeholders). Pure data, no Phaser. They are kept out of `src/ui/text.ts`,
// which every build holds: only code behind the switch (`CHAIN_FEATURES`, GDD-CHAIN-01) imports this file. "Back" is `TEXT[lang].back`, and
// "Poncho" is a name, the same in every language.
import type { Language } from '../sim/settings';

export interface ChainText {
  readonly guest: string;
  readonly player: string;
  readonly connectWallet: string;
  readonly signOut: string;
  readonly signingIn: string;
  readonly hero: string;
  readonly noServer: string;
}

export const CHAIN_TEXT: Record<Language, ChainText> = {
  en: {
    guest: 'Guest',
    player: 'Player',
    connectWallet: 'Connect wallet',
    signOut: 'Sign out',
    signingIn: 'Signing in\u2026',
    hero: 'Hero',
    noServer: 'Game server out of reach',
  },
  es: {
    guest: 'Invitado',
    player: 'Jugador',
    connectWallet: 'Conectar billetera',
    signOut: 'Cerrar sesión',
    signingIn: 'Iniciando sesión\u2026',
    hero: 'Héroe',
    noServer: 'Servidor del juego fuera de alcance',
  },
  de: {
    guest: 'Gast',
    player: 'Spieler',
    connectWallet: 'Wallet verbinden',
    signOut: 'Abmelden',
    signingIn: 'Anmelden\u2026',
    hero: 'Held',
    noServer: 'Spielserver nicht erreichbar',
  },
};
