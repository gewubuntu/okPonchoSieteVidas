// The parts of Phaser 4 the game uses (GDD-TEC-03: a smaller download), picked as Phaser's own `src/phaser-core.js` picks them and built by
// `plugin.mjs`. Left out: the physics engines, tilemaps, particles, video, 3D, the filters' namespace and every game object the game never
// makes. A new kind of game object (`this.add.<name>`) or a new `Phaser.<Name>` needs its line here; `engine.test.mjs` says which is missing.
require('phaser-src/polyfills/requestVideoFrame');

const CONST = require('phaser-src/const');
const Extend = require('phaser-src/utils/object/Extend');

const Phaser = {
  Animations: require('phaser-src/animations'),
  Cache: require('phaser-src/cache'),
  Cameras: { Scene2D: require('phaser-src/cameras/2d') },
  Core: require('phaser-src/core'),
  Events: require('phaser-src/events'),
  Game: require('phaser-src/core/Game'),
  GameObjects: {
    Events: require('phaser-src/gameobjects/events'),
    DisplayList: require('phaser-src/gameobjects/DisplayList'),
    GameObjectCreator: require('phaser-src/gameobjects/GameObjectCreator'),
    GameObjectFactory: require('phaser-src/gameobjects/GameObjectFactory'),
    UpdateList: require('phaser-src/gameobjects/UpdateList'),
    GameObject: require('phaser-src/gameobjects/GameObject'),
    Container: require('phaser-src/gameobjects/container/Container'),
    Graphics: require('phaser-src/gameobjects/graphics/Graphics'),
    Image: require('phaser-src/gameobjects/image/Image'),
    Rectangle: require('phaser-src/gameobjects/shape/rectangle/Rectangle'),
    Text: require('phaser-src/gameobjects/text/Text'),
    TileSprite: require('phaser-src/gameobjects/tilesprite/TileSprite'),
    // Each factory adds its `this.add.<name>` as it is read.
    Factories: {
      Container: require('phaser-src/gameobjects/container/ContainerFactory'),
      Graphics: require('phaser-src/gameobjects/graphics/GraphicsFactory'),
      Image: require('phaser-src/gameobjects/image/ImageFactory'),
      Rectangle: require('phaser-src/gameobjects/shape/rectangle/RectangleFactory'),
      Text: require('phaser-src/gameobjects/text/TextFactory'),
      TileSprite: require('phaser-src/gameobjects/tilesprite/TileSpriteFactory'),
    },
  },
  Input: require('phaser-src/input'),
  // Each file type adds its `this.load.<name>` as it is read.
  Loader: {
    Events: require('phaser-src/loader/events'),
    FileTypes: {
      AudioFile: require('phaser-src/loader/filetypes/AudioFile'),
      ImageFile: require('phaser-src/loader/filetypes/ImageFile'),
      SpriteSheetFile: require('phaser-src/loader/filetypes/SpriteSheetFile'),
    },
    LoaderPlugin: require('phaser-src/loader/LoaderPlugin'),
  },
  Plugins: require('phaser-src/plugins'),
  Renderer: require('phaser-src/renderer'),
  Scale: require('phaser-src/scale'),
  Scene: require('phaser-src/scene/Scene'),
  Scenes: require('phaser-src/scene'),
  Sound: require('phaser-src/sound'),
  Textures: require('phaser-src/textures'),
  Time: require('phaser-src/time'),
  TintModes: require('phaser-src/renderer/TintModes'),
  Tweens: require('phaser-src/tweens'),
};

module.exports = Extend(false, Phaser, CONST);
