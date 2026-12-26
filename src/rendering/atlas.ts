/**
 * Sprite atlas: rasterizes every palette-keyed sprite into canvases once at
 * startup, with lazily created team-colored variants (T/U/V keys replaced by
 * a civilization's colors). Rendering then uses nearest-neighbor drawImage.
 */
import { ALL_SPRITES } from './art/index';
import type { SpriteDef } from './art/types';
import { isPersonId, personDef } from './art/people';
import { teamShades, mutedTeamShades } from './art/palette';
import { LOOK_SWAPS, isBuildingSprite, type Look } from './art/eraTheme';
import { rasterizeSprite, type RgbaImage } from './art/raster';
import { BuildingSpriteIndex, type HousingStyle } from './art/select';
import { loadOverrides, type OverrideManifest } from './overrides';
import { OVERRIDE_MANIFEST } from './overrides.manifest';

export interface SpriteImg {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  frames: number;
  ax: number;
  ay: number;
  fps: number;
  fw: number;
  fh: number;
  team: boolean;
}

/** Drawn people kept at once (about 9 KB each); past it they are dropped together at the start of a frame. */
export const MAX_LOOKS = 2048;

function toCanvas(img: RgbaImage): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d')!;
  const data = ctx.createImageData(img.width, img.height);
  data.data.set(img.data);
  ctx.putImageData(data, 0, 0);
  return c;
}

function rasterize(def: SpriteDef, team?: Record<string, string>, swaps?: Readonly<Partial<Record<string, string>>>): HTMLCanvasElement {
  return toCanvas(rasterizeSprite(def, team, swaps));
}

/** Loads a same-origin override PNG (path already validated by overrides.ts) to RGBA pixels. */
async function loadOverridePng(file: string): Promise<RgbaImage> {
  const img = new Image();
  img.src = file;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, c.width, c.height);
  return { width: px.width, height: px.height, data: px.data };
}

function spriteImg(def: SpriteDef, team: boolean, canvas: HTMLCanvasElement): SpriteImg {
  return {
    canvas,
    w: def.w,
    h: def.h,
    frames: def.frames.length,
    ax: def.ax ?? Math.floor(def.w / 2),
    ay: def.ay ?? def.h - 1,
    fps: def.fps ?? 4,
    fw: def.fw ?? 1,
    fh: def.fh ?? 1,
    team,
  };
}

export class Atlas {
  private base = new Map<string, SpriteImg>();
  private tinted = new Map<string, SpriteImg>();
  /** People, made on first use from their id (art/people.ts), by id and nation colour. */
  private people = new Map<string, SpriteImg | undefined>();
  /** Counts the times the people were dropped: the GPU copy of the atlas starts again when it changes. */
  generation = 0;
  /** District sprites by key, tier, variant letter and ethos style. */
  readonly buildings = new BuildingSpriteIndex(Object.keys(ALL_SPRITES));
  /** Resolves (with the count applied) once the overrides have loaded; it never rejects. */
  readonly overridesReady: Promise<number>;

  constructor() {
    for (const [id, def] of Object.entries(ALL_SPRITES)) {
      const team = def.frames.some((fr) => fr.some((r) => /[TUV]/.test(r)));
      this.base.set(id, spriteImg(def, team, rasterize(def)));
    }
    this.overridesReady = this.applyOverrides();
  }

  /**
   * Replaces code sprites with the bundled hand-drawn overrides (see overrides.ts). Resolves with the count
   * applied; a rejected, missing, corrupt or wrong-size override keeps its code sprite and logs one warning.
   * No network request: the manifest is in the bundle and the images are same-origin.
   */
  applyOverrides(manifest: OverrideManifest = OVERRIDE_MANIFEST, load: (file: string) => Promise<RgbaImage> = loadOverridePng): Promise<number> {
    return loadOverrides(manifest, {
      load,
      codeSize: (id) => {
        const s = this.base.get(id);
        return s && { w: s.w, h: s.h, frames: s.frames, team: s.team };
      },
    }).then((list) => {
      for (const { id, img } of list) this.base.set(id, { ...this.base.get(id)!, canvas: toCanvas(img) });
      this.tinted.clear();
      return list.length;
    });
  }

  has(id: string): boolean {
    return this.base.has(id) || (isPersonId(id) && !!this.person(id));
  }

  /** Whether a person is already drawn, so a busy view can spread the first drawings over a few frames. */
  holds(id: string, teamColor?: string): boolean {
    return this.people.has(id + '|' + (teamColor ?? ''));
  }

  /** Call between frames only: past MAX_LOOKS the people are dropped and drawn again when next seen. */
  trimPeople(): void {
    if (this.people.size <= MAX_LOOKS) return;
    this.people.clear();
    this.generation++;
  }

  private person(id: string, teamColor?: string): SpriteImg | undefined {
    const key = id + '|' + (teamColor ?? '');
    if (!this.people.has(key)) {
      const def = personDef(id);
      this.people.set(key, def && spriteImg(def, true, rasterize(def, teamColor ? teamShades(teamColor) : undefined)));
    }
    return this.people.get(key);
  }

  /**
   * A sprite, tinted with a nation's colour; `muted` blends that colour into a neutral material (buildings). A building
   * is also keyed by its nation's look (layer 3a): at most 11 looks per sprite and colour (six era groups after wild, five late eras); wild and non-buildings add none.
   */
  get(id: string, teamColor?: string, muted = false, look?: Look): SpriteImg | undefined {
    if (isPersonId(id)) return this.person(id, teamColor);
    const b = this.base.get(id);
    if (!b) return undefined;
    const team = teamColor && b.team ? teamColor : undefined;
    const g = look && look !== 'wild' && isBuildingSprite(id) ? look : undefined;
    if (!team && !g) return b;
    const key = id + '|' + (team ?? '') + (team && muted ? '|m' : '') + (g ? '|' + g : '');
    let t = this.tinted.get(key);
    if (!t) {
      const shades = team ? (muted ? mutedTeamShades(team) : teamShades(team)) : undefined;
      t = { ...b, canvas: rasterize(ALL_SPRITES[id], shades, g ? LOOK_SWAPS[g] : undefined) };
      this.tinted.set(key, t);
    }
    return t;
  }

  /**
   * Building sprite id for a key and tier, falling back to the nearest available tier. `variantHash`
   * (the tile hash) picks among the tier's looks (bld.KEY.N, bld.KEY.Nb, .Nc, ...); `style` swaps in an
   * ethos style set (bld.KEY.atomic.n / bld.KEY.eco.n) from the modern tier on. See art/select.ts.
   */
  buildingId(key: string, tier: number, variantHash = 0, style?: HousingStyle): string | undefined {
    return this.buildings.resolve(key, tier, variantHash, style);
  }

  /** Draw a sprite frame with its anchor at (x, y) in the current transform. */
  draw(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, frame = 0, teamColor?: string, flip = false, muted = false, scale = 1, look?: Look): void {
    if (scale !== 1) {
      // scaled about the anchor point (units at street scale in the close-up)
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      this.draw(ctx, id, 0, 0, frame, teamColor, flip, muted, 1, look);
      ctx.restore();
      return;
    }
    const s = this.get(id, teamColor, muted, look);
    if (!s) return;
    const f = frame % s.frames;
    if (flip) {
      ctx.save();
      ctx.translate(Math.round(x), 0);
      ctx.scale(-1, 1);
      ctx.drawImage(s.canvas, f * s.w, 0, s.w, s.h, -s.ax, Math.round(y) - s.ay, s.w, s.h);
      ctx.restore();
      return;
    }
    ctx.drawImage(s.canvas, f * s.w, 0, s.w, s.h, Math.round(x) - s.ax, Math.round(y) - s.ay, s.w, s.h);
  }

  /** Data URL of an icon (for HTML UI), rendered at an integer scale. */
  iconUrl(id: string, scale = 3): string {
    const key = `url:${id}:${scale}`;
    const cached = this.urls.get(key);
    if (cached) return cached;
    const s = this.get(id);
    if (!s) return '';
    const c = document.createElement('canvas');
    c.width = s.w * scale;
    c.height = s.h * scale;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(s.canvas, 0, 0, s.w, s.h, 0, 0, c.width, c.height);
    const url = c.toDataURL();
    this.urls.set(key, url);
    return url;
  }
  private urls = new Map<string, string>();
}
