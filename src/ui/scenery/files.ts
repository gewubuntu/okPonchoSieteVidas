// GDD-ART-06: the image files of each art set (`scripts/art/make-desert.mjs`, `scripts/art/make-mercado.mjs`, `scripts/art/make-sierra.mjs`,
// `scripts/art/make-selva.mjs`), as URLs Vite serves (World 3's canyon, mine, peaks and engine shed, World 4's ruins). Only the files of the
// level's world, and in Worlds 3 and 4 of its place, are loaded (GDD-TEC-03).
import desiertoSkyStrips from '../../../assets/sprites/desierto/sky-strips.png';
import desiertoSun from '../../../assets/sprites/desierto/sun.png';
import desiertoCloud0 from '../../../assets/sprites/desierto/cloud-0.png';
import desiertoCloud1 from '../../../assets/sprites/desierto/cloud-1.png';
import desiertoCloud2 from '../../../assets/sprites/desierto/cloud-2.png';
import desiertoCloud3 from '../../../assets/sprites/desierto/cloud-3.png';
import desiertoMountains from '../../../assets/sprites/desierto/mountains.png';
import desiertoFarDesert from '../../../assets/sprites/desierto/far-desert.png';
import desiertoGround from '../../../assets/sprites/desierto/ground.png';
import desiertoPlants from '../../../assets/sprites/desierto/plants.png';
import mercadoSkyStrips from '../../../assets/sprites/mercado/sky-strips.png';
import mercadoCloud0 from '../../../assets/sprites/mercado/cloud-0.png';
import mercadoCloud1 from '../../../assets/sprites/mercado/cloud-1.png';
import mercadoCloud2 from '../../../assets/sprites/mercado/cloud-2.png';
import mercadoFarTown from '../../../assets/sprites/mercado/far-town.png';
import mercadoMidRoofs from '../../../assets/sprites/mercado/mid-roofs.png';
import mercadoPlaza from '../../../assets/sprites/mercado/plaza.png';
import mercadoGround from '../../../assets/sprites/mercado/ground.png';
import mercadoDecor from '../../../assets/sprites/mercado/decor.png';
import sierraSkyStrips from '../../../assets/sprites/sierra/sky-strips.png';
import sierraCloud0 from '../../../assets/sprites/sierra/cloud-0.png';
import sierraCloud1 from '../../../assets/sprites/sierra/cloud-1.png';
import sierraCloud2 from '../../../assets/sprites/sierra/cloud-2.png';
import sierraCloud3 from '../../../assets/sprites/sierra/cloud-3.png';
import sierraFarBarranca from '../../../assets/sprites/sierra/far-barranca.png';
import sierraMidBarranca from '../../../assets/sprites/sierra/mid-barranca.png';
import sierraGround from '../../../assets/sprites/sierra/ground.png';
import sierraDecor from '../../../assets/sprites/sierra/decor.png';
import minaSkyStrip from '../../../assets/sprites/sierra/sky-mina.png';
import minaFar from '../../../assets/sprites/sierra/far-mina.png';
import minaMid from '../../../assets/sprites/sierra/mid-mina.png';
import minaGround from '../../../assets/sprites/sierra/ground-mina.png';
import minaDecor from '../../../assets/sprites/sierra/decor-mina.png';
import casaMid from '../../../assets/sprites/sierra/mid-casa.png';
import cumbresFar from '../../../assets/sprites/sierra/far-cumbres.png';
import cumbresMid from '../../../assets/sprites/sierra/mid-cumbres.png';
import selvaSkyStrips from '../../../assets/sprites/selva/sky-strips.png';
import selvaSun from '../../../assets/sprites/selva/sun.png';
import selvaCloud0 from '../../../assets/sprites/selva/cloud-0.png';
import selvaCloud1 from '../../../assets/sprites/selva/cloud-1.png';
import selvaCloud2 from '../../../assets/sprites/selva/cloud-2.png';
import selvaFarRuinas from '../../../assets/sprites/selva/far-ruinas.png';
import selvaMidRuinas from '../../../assets/sprites/selva/mid-ruinas.png';
import selvaGround from '../../../assets/sprites/selva/ground.png';
import selvaDecor from '../../../assets/sprites/selva/decor.png';
import type { BandSet, Place } from './looks';

export interface ArtFiles {
  /** The sky's dither strips, one frame per strip. */
  readonly skyStrips: string;
  readonly sun: string | null;
  readonly clouds: readonly string[];
  /** The far band (World 1's mountains, World 2's hill town), the mid band (the far desert strip, the rooftops) and World 2's arena plaza. */
  readonly far: string;
  readonly mid: string;
  readonly plaza: string | null;
  /**
   * The ground sheet, 28 frames in `groundFrame`'s layout (the mine's 7 more after them, `mineGroundFrame`; the Selva's 18 more,
   * `ruinasGroundFrame`), and the decor sheet, one frame per kind.
   */
  readonly ground: string;
  readonly decor: string;
}

export const FILES: Readonly<Record<BandSet, ArtFiles>> = {
  desierto: {
    skyStrips: desiertoSkyStrips,
    sun: desiertoSun,
    clouds: [desiertoCloud0, desiertoCloud1, desiertoCloud2, desiertoCloud3],
    far: desiertoMountains,
    mid: desiertoFarDesert,
    plaza: null,
    ground: desiertoGround,
    decor: desiertoPlants,
  },
  mercado: {
    skyStrips: mercadoSkyStrips,
    sun: null,
    clouds: [mercadoCloud0, mercadoCloud1, mercadoCloud2],
    far: mercadoFarTown,
    mid: mercadoMidRoofs,
    plaza: mercadoPlaza,
    ground: mercadoGround,
    decor: mercadoDecor,
  },
  sierra: {
    skyStrips: sierraSkyStrips,
    sun: null,
    clouds: [sierraCloud0, sierraCloud1, sierraCloud2],
    far: sierraFarBarranca,
    mid: sierraMidBarranca,
    plaza: null,
    ground: sierraGround,
    decor: sierraDecor,
  },
  selva: {
    skyStrips: selvaSkyStrips,
    sun: selvaSun,
    clouds: [selvaCloud0, selvaCloud1, selvaCloud2],
    far: selvaFarRuinas,
    mid: selvaMidRuinas,
    plaza: null,
    ground: selvaGround,
    decor: selvaDecor,
  },
};

/** GDD-ART-06: the mine's images (`scripts/art/sierra-mina.mjs`): the roof band's dither strip, no sun and no clouds. */
const MINA_FILES: ArtFiles = {
  skyStrips: minaSkyStrip,
  sun: null,
  clouds: [],
  far: minaFar,
  mid: minaMid,
  plaza: null,
  ground: minaGround,
  decor: minaDecor,
};

/**
 * GDD-ART-06: the engine shed's images (3-4): its back wall (`scripts/art/sierra-casa.mjs`) as the mid band, the canyon's sky strips
 * and far strip, no clouds (never seen behind the wall), the mine's ground and decor sheets.
 */
const CASA_FILES: ArtFiles = { ...FILES.sierra, clouds: [], mid: casaMid, ground: minaGround, decor: minaDecor };

/**
 * GDD-ART-06: the heights' images (3-3 Las Cumbres, `scripts/art/sierra-cumbres.mjs`): the canyon's sky strips, its three streaks of cloud
 * and the low bank, its own far and mid strips, the canyon's ground and decor sheets.
 */
const CUMBRES_FILES: ArtFiles = { ...FILES.sierra, clouds: [sierraCloud0, sierraCloud1, sierraCloud2, sierraCloud3], far: cumbresFar, mid: cumbresMid };

/** GDD-ART-06, GDD-TEC-03: the files a level of art set `set` in `place` loads: the mine's in the mine, the peaks' on the peaks, the shed's in the shed, else its set's. */
export const artFiles = (set: BandSet, place: Place | null): ArtFiles =>
  place === 'mina' ? MINA_FILES : place === 'cumbres' ? CUMBRES_FILES : place === 'casa' ? CASA_FILES : FILES[set];
