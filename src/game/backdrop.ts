import Phaser from 'phaser';
import { FAR_BELOW, MID_BELOW, NEAR_H, NEAR_ROOFS, NEAR_W, WALL_H, makeTextures } from './textures';
import { AH, AW, STREET_TOP, Z } from './view';

/** Zooms the camera so scenes can work in 640×360 art units. Call first in every scene's create(). */
export function setupCamera(scene: Phaser.Scene): void {
  scene.cameras.main.setZoom(Z).centerOn(AW / 2, AH / 2);
}

/** T-25: how much of the camera's climb each skyline layer follows (the street follows all of it, the sky none). */
const FAR_Y = 0.2, MID_Y = 0.45, NEAR_Y = 0.75;
/** T-31: where the block behind the street sits with the camera on the ground: its lowest roofs just clear the wall's top, its highest stand NEAR_ROOFS above it. */
const NEAR_TOP = STREET_TOP - WALL_H - NEAR_ROOFS - 6;
/**
 * The furthest the camera may climb, art px. It was 96 while the sky and skylines stopped at the street; since T-25b they
 * reach the bottom of the screen at any height, so this is now only how far a skater five decks up needs the view to rise.
 */
export const CAM_MAX = 200;

type Drawable = Phaser.GameObjects.GameObject & { depth: number };

/**
 * The pixel-art world is drawn into a 640×360 texture and scaled up once, instead of every
 * layer being drawn at full canvas size. With five overlapping full-screen layers that cuts
 * the pixels the GPU fills each frame by roughly Z² (16× at Z=4). UI is drawn on top at full
 * resolution as usual.
 *
 * Anything that belongs to the world must go through add() — it is then NOT on the scene's
 * display list and only appears via this layer.
 */
export class World {
  private rt: Phaser.GameObjects.RenderTexture;
  private items: Drawable[] = [];
  private dirty = false;
  private shown: Drawable[] = [];
  private far: Phaser.GameObjects.TileSprite;
  private mid: Phaser.GameObjects.TileSprite;
  private near: Phaser.GameObjects.TileSprite;
  private wall: Phaser.GameObjects.TileSprite;
  private street: Phaser.GameObjects.TileSprite;

  constructor(private scene: Phaser.Scene) {
    makeTextures(scene);
    this.rt = scene.add.renderTexture(0, 0, AW, AH).setOrigin(0).setDepth(0);
    this.rt.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.add(scene.add.image(0, 0, 'sky').setOrigin(0).setDepth(-5));
    this.far = this.add(scene.add.tileSprite(0, STREET_TOP - WALL_H - 110, AW, 150 + FAR_BELOW, 'city-far').setOrigin(0).setDepth(-4));
    this.mid = this.add(scene.add.tileSprite(0, STREET_TOP - WALL_H - 120, AW, 190 + MID_BELOW, 'city-mid').setOrigin(0).setDepth(-3));
    this.near = this.add(scene.add.tileSprite(0, NEAR_TOP, AW, NEAR_H, 'city-near').setOrigin(0).setDepth(-2.5));
    this.wall = this.add(scene.add.tileSprite(0, STREET_TOP - WALL_H, AW, WALL_H, 'wall').setOrigin(0).setDepth(-2));
    this.street = this.add(scene.add.tileSprite(0, STREET_TOP, AW, AH - STREET_TOP, 'street').setOrigin(0).setDepth(-1));
  }
  /** Move an object from the scene into the world layer. Draw order follows its depth. */
  add<T extends Drawable>(o: T): T {
    this.scene.children.remove(o);
    this.items.push(o); this.dirty = true;
    return o;
  }
  remove(o: Drawable): void { const i = this.items.indexOf(o); if (i >= 0) this.items.splice(i, 1); o.destroy(); }
  /** On a course where the wall follows the ground, the scene draws it in strips itself (GameScene.drawTerrain). */
  ownWall = true;
  /**
   * Scroll the backdrop. `camY` (T-25) is how many art px the camera has climbed: the street and wall drop by all of it,
   * the two skylines by less the further away they are, and the sky not at all — that difference is the parallax.
   */
  scroll(artX: number, camY = 0): void {
    this.far.tilePositionX = Math.floor(artX * 0.08); this.mid.tilePositionX = Math.floor(artX * 0.22);
    this.near.tilePositionX = Math.floor(artX * 0.55) % NEAR_W; this.near.y = NEAR_TOP + Math.round(camY * NEAR_Y);
    this.wall.tilePositionX = Math.floor(artX); this.street.tilePositionX = Math.floor(artX);
    this.far.y = STREET_TOP - WALL_H - 110 + Math.round(camY * FAR_Y); this.mid.y = STREET_TOP - WALL_H - 120 + Math.round(camY * MID_Y);
    this.wall.y = this.ownWall ? STREET_TOP - WALL_H + camY : -4000; this.street.y = STREET_TOP + camY;
  }
  /** Redraw the world texture. Call once per frame after positioning everything. */
  flush(): void {
    if (this.dirty) { this.items.sort((a, b) => a.depth - b.depth); this.dirty = false; }
    // T-28: a texture draw ignores `visible`, so hidden objects are left out here — otherwise hiding a world sprite does nothing
    const show = this.shown; show.length = 0;
    for (const o of this.items) if ((o as unknown as { visible: boolean }).visible) show.push(o);
    this.rt.clear().draw(show).render();
  }
}
