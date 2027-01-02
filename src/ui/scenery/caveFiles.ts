// GDD-ART-06: World 5's pictures (`scripts/art/make-cenote.mjs`), as URLs Vite serves. Only the files of the level's place are loaded, and the shared ones (GDD-TEC-03).
import bocaFar from '../../../assets/sprites/cenote/far-boca.png';
import bocaNear from '../../../assets/sprites/cenote/near-boca.png';
import bocaBack from '../../../assets/sprites/cenote/back-boca.png';
import bocaRock from '../../../assets/sprites/cenote/rock-boca.png';
import rioFar from '../../../assets/sprites/cenote/far-rio.png';
import rioNear from '../../../assets/sprites/cenote/near-rio.png';
import rioBack from '../../../assets/sprites/cenote/back-rio.png';
import rioRock from '../../../assets/sprites/cenote/rock-rio.png';
import aguasFar from '../../../assets/sprites/cenote/far-aguas.png';
import aguasNear from '../../../assets/sprites/cenote/near-aguas.png';
import aguasBack from '../../../assets/sprites/cenote/back-aguas.png';
import aguasRock from '../../../assets/sprites/cenote/rock-aguas.png';
import campanarioFar from '../../../assets/sprites/cenote/far-campanario.png';
import campanarioNear from '../../../assets/sprites/cenote/near-campanario.png';
import campanarioBack from '../../../assets/sprites/cenote/back-campanario.png';
import campanarioRock from '../../../assets/sprites/cenote/rock-campanario.png';
import campanarioRockOpen from '../../../assets/sprites/cenote/rock-campanario-open.png';
import sky from '../../../assets/sprites/cenote/sky.png';
import rim from '../../../assets/sprites/cenote/rim.png';
import net from '../../../assets/sprites/cenote/net.png';
import laja from '../../../assets/sprites/cenote/laja.png';
import muro from '../../../assets/sprites/cenote/muro.png';
import type { CavePlace } from './looks';

/** A place's pictures by the name its texture key gives them: the two strips of cave, what stands still behind the rock, the rock, and in the arena the rock without its banks. */
export const CAVE_FILES: Readonly<Record<CavePlace, Readonly<Record<string, string>>>> = {
  boca: { far: bocaFar, near: bocaNear, back: bocaBack, rock: bocaRock },
  rio: { far: rioFar, near: rioNear, back: rioBack, rock: rioRock },
  aguas: { far: aguasFar, near: aguasNear, back: aguasBack, rock: aguasRock },
  campanario: { far: campanarioFar, near: campanarioNear, back: campanarioBack, rock: campanarioRock, 'rock-open': campanarioRockOpen },
};

/** What every place has: the open sky and the sunlit wall under it, the net of light in the water, and the crusts. */
export const CAVE_SHARED = { sky, rim, net, laja, muro } as const;
