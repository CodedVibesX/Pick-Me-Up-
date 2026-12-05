import Phaser from 'phaser';
import './style.css';
import { PAL } from './art/palette';
import { WorldScene } from './scenes/WorldScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: PAL.bg,
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.RESIZE },
  scene: [WorldScene],
});

// Handy when poking at the game from the browser console.
(window as unknown as { __game: Phaser.Game }).__game = game;
