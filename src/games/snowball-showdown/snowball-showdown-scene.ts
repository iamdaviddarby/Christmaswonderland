import Phaser from 'phaser';
import { audioManager } from '@/src/core/audio-manager';
import { saveManager } from '@/src/core/save-manager';
import { SCENE_KEYS } from '@/src/game-config';
import { getEquippedCosmeticColors } from '@/src/systems/achievements';
import type {
  ActiveSnowPowerUp,
  OpponentArchetype,
  ShowdownEndSummary,
  ShowdownHudSnapshot,
  ShowdownPhase,
  SnowPowerUpKind,
} from '@/src/games/snowball-showdown/types';
import type { GraphicsQuality } from '@/src/types/game';

interface ArenaObstacle {
  kind: 'fort' | 'crate' | 'tree' | 'snowman';
  x: number;
  y: number;
  w: number;
  h: number;
  r: number; // for circular obstacles (tree, snowman)
}

interface Fighter {
  id: number;
  isPlayer: boolean;
  archetype?: OpponentArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  facingX: number;
  facingY: number;
  throwCooldown: number;
  flashTimer: number;
  walkPhase: number;
  strafeDir: number;
  strafeTimer: number;
  coatColor: number;
  hatColor: number;
}

interface Snowball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  life: number;
  radius: number;
}

interface ArenaPowerUp {
  id: number;
  kind: SnowPowerUpKind;
  x: number;
  y: number;
  life: number;
}

interface PuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

interface SnowFlake {
  x: number;
  y: number;
  vy: number;
  vx: number;
  r: number;
}

export interface SnowballShowdownCallbacks {
  onHudUpdate: (snapshot: ShowdownHudSnapshot) => void;
  onGameOver: (summary: ShowdownEndSummary) => void;
}

const ARENA_W = 1000;
const ARENA_H = 620;
const ARENA_MARGIN = 44;

const POWERUP_DURATIONS: Record<SnowPowerUpKind, number> = {
  'rapid-fire': 7000,
  'snow-shield': 12000,
  'triple-snowball': 8000,
  'speed-boost': 7000,
};

const ARENA_OBSTACLES: ArenaObstacle[] = [
  { kind: 'fort', x: 240, y: 200, w: 120, h: 42, r: 0 },
  { kind: 'fort', x: 760, y: 420, w: 120, h: 42, r: 0 },
  { kind: 'crate', x: 500, y: 165, w: 58, h: 52, r: 0 },
  { kind: 'crate', x: 500, y: 455, w: 58, h: 52, r: 0 },
  { kind: 'tree', x: 200, y: 440, w: 0, h: 0, r: 28 },
  { kind: 'tree', x: 800, y: 185, w: 0, h: 0, r: 28 },
  { kind: 'snowman', x: 500, y: 310, w: 0, h: 0, r: 22 },
];

export class SnowballShowdownScene extends Phaser.Scene {
  private readonly callbacks: SnowballShowdownCallbacks;
  private gfx: Phaser.GameObjects.Graphics | null = null;

  private phase: ShowdownPhase = 'ready';
  private sessionId = '';
  private nextId = 1;

  // Player & entities
  private player!: Fighter;
  private opponents: Fighter[] = [];
  private snowballs: Snowball[] = [];
  private powerUps: ArenaPowerUp[] = [];
  private particles: PuffParticle[] = [];
  private snowFlakes: SnowFlake[] = [];
  private activePowerUps: Partial<Record<SnowPowerUpKind, number>> = {};
  private shieldCharges = 0;

  // Match state
  private score = 0;
  private eliminations = 0;
  private wave = 1;
  private survivalSeconds = 0;
  private bestScoreSnapshot = 0;
  private dodgeCooldown = 0;
  private dodgeTimer = 0;
  private dodgeVx = 0;
  private dodgeVy = 0;
  private waveClearTimer = 0;
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private powerUpSpawnTimer = 6;
  private hudTimer = 0;
  private elapsed = 0;
  private shakeTimer = 0;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private pointerDown = false;
  private mobileFiring = false;
  private pointerWorldX = ARENA_W * 0.72;
  private pointerWorldY = ARENA_H * 0.5;
  private hasMouseAim = false;

  // Viewport transform cache
  private scaleFactor = 1;
  private offsetX = 0;
  private offsetY = 0;
  private quality: GraphicsQuality = 'high';

  private readonly onResizeBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onPointerMoveBound: (p: Phaser.Input.Pointer) => void;
  private readonly onPointerDownBound: (p: Phaser.Input.Pointer) => void;
  private readonly onPointerUpBound: () => void;

  constructor(callbacks: SnowballShowdownCallbacks) {
    super({ key: SCENE_KEYS.SNOWBALL_SHOWDOWN });
    this.callbacks = callbacks;

    this.onResizeBound = () => this.computeViewport();
    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      this.keys.add(e.code);

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.phase === 'playing') this.setPaused(true);
        else if (this.phase === 'paused') this.setPaused(false);
        return;
      }
      if (e.code === 'Space' && this.phase === 'playing') {
        this.triggerDodge();
      } else if (e.code === 'KeyF' && this.phase === 'playing') {
        this.tryPlayerThrow();
      } else if (this.phase === 'ready' && (e.code === 'Enter' || e.code === 'Space')) {
        this.startMatch();
      } else if (this.phase === 'gameover' && (e.code === 'Enter' || e.code === 'Space')) {
        this.restartMatch();
      }
    };
    this.onKeyUpBound = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    this.onPointerMoveBound = (p: Phaser.Input.Pointer) => {
      this.pointerWorldX = (p.x - this.offsetX) / this.scaleFactor;
      this.pointerWorldY = (p.y - this.offsetY) / this.scaleFactor;
      this.hasMouseAim = true;
    };
    this.onPointerDownBound = (p: Phaser.Input.Pointer) => {
      if (this.phase !== 'playing') return;
      this.pointerWorldX = (p.x - this.offsetX) / this.scaleFactor;
      this.pointerWorldY = (p.y - this.offsetY) / this.scaleFactor;
      this.hasMouseAim = true;
      this.pointerDown = true;
      this.tryPlayerThrow();
    };
    this.onPointerUpBound = () => {
      this.pointerDown = false;
    };
  }

  create(): void {
    this.quality = saveManager.getSettings().graphicsQuality;
    this.gfx = this.add.graphics();
    this.computeViewport();
    this.initSnow();
    this.resetWorld('ready');

    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.input.on('pointermove', this.onPointerMoveBound);
    this.input.on('pointerdown', this.onPointerDownBound);
    this.input.on('pointerup', this.onPointerUpBound);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResizeBound);
      window.removeEventListener('keydown', this.onKeyDownBound);
      window.removeEventListener('keyup', this.onKeyUpBound);
      this.input.off('pointermove', this.onPointerMoveBound);
      this.input.off('pointerdown', this.onPointerDownBound);
      this.input.off('pointerup', this.onPointerUpBound);
      this.keys.clear();
      this.gfx?.destroy();
      this.gfx = null;
    });
  }

  private computeViewport(): void {
    const viewW = Math.max(320, this.scale.width || 1280);
    const viewH = Math.max(380, this.scale.height || 720);
    const padX = 18;
    const padTop = 74;
    const padBottom = viewW < 640 ? 116 : 24;
    const availW = Math.max(260, viewW - padX * 2);
    const availH = Math.max(220, viewH - padTop - padBottom);
    this.scaleFactor = Math.min(availW / ARENA_W, availH / ARENA_H);
    this.offsetX = (viewW - ARENA_W * this.scaleFactor) * 0.5;
    this.offsetY = padTop + (availH - ARENA_H * this.scaleFactor) * 0.5;
  }

  private initSnow(): void {
    const count = this.quality === 'high' ? 48 : this.quality === 'medium' ? 28 : 12;
    this.snowFlakes = Array.from({ length: count }, () => ({
      x: Math.random() * ARENA_W,
      y: Math.random() * ARENA_H,
      vy: 28 + Math.random() * 48,
      vx: -12 + Math.random() * 24,
      r: 1.5 + Math.random() * 2.5,
    }));
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    this.initSnow();
  }

  public setJoystickVector(dx: number, dy: number): void {
    this.joyX = dx;
    this.joyY = dy;
  }

  public setMobileFiring(firing: boolean): void {
    this.mobileFiring = firing;
    if (firing && this.phase === 'playing') {
      this.tryPlayerThrow();
    }
  }

  public startMatch(): void {
    audioManager.unlock();
    audioManager.playEnterVillage();
    this.resetWorld('playing');
    this.emitHud();
  }

  public restartMatch(): void {
    audioManager.unlock();
    audioManager.playEnterVillage();
    this.resetWorld('playing');
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'playing' && paused) {
      this.phase = 'paused';
      this.pointerDown = false;
      this.mobileFiring = false;
      audioManager.playClick();
      this.emitHud();
    } else if (this.phase === 'paused' && !paused) {
      this.phase = 'playing';
      audioManager.playClick();
      this.emitHud();
    }
  }

  public triggerDodge(): void {
    if (this.phase !== 'playing' || this.dodgeCooldown > 0 || this.dodgeTimer > 0) return;
    const move = this.getMoveVector();
    const len = Math.hypot(move.x, move.y);
    const dirX = len > 0.1 ? move.x / len : this.player.facingX;
    const dirY = len > 0.1 ? move.y / len : this.player.facingY;

    this.dodgeVx = dirX * 480;
    this.dodgeVy = dirY * 480;
    this.dodgeTimer = 0.22;
    this.dodgeCooldown = (this.activePowerUps['speed-boost'] ?? 0) > 0 ? 1.05 : 1.75;
    this.spawnBurst(this.player.x, this.player.y + 8, 9, 0xf8fafc);
    audioManager.playDodge();
    audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 14);
  }

  private resetWorld(nextPhase: ShowdownPhase): void {
    this.phase = nextPhase;
    this.sessionId = `snowball-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    this.score = 0;
    this.eliminations = 0;
    this.wave = 1;
    this.survivalSeconds = 0;
    this.bestScoreSnapshot = saveManager.getProgress().games['snowball-showdown'].bestScore;
    this.dodgeCooldown = 0;
    this.dodgeTimer = 0;
    this.waveClearTimer = 0;
    this.waveBanner = nextPhase === 'playing' ? 'Wave 1' : null;
    this.waveBannerTimer = nextPhase === 'playing' ? 1.8 : 0;
    this.powerUpSpawnTimer = 5.5;
    this.hudTimer = 0;
    this.shakeTimer = 0;
    this.pointerDown = false;
    this.mobileFiring = false;
    this.snowballs = [];
    this.powerUps = [];
    this.particles = [];
    this.activePowerUps = {};
    this.shieldCharges = 0;

    this.player = {
      id: this.nextId++,
      isPlayer: true,
      x: 130,
      y: ARENA_H * 0.5,
      vx: 0,
      vy: 0,
      radius: 20,
      hp: 5,
      maxHp: 5,
      facingX: 1,
      facingY: 0,
      throwCooldown: 0,
      flashTimer: 0,
      walkPhase: 0,
      strafeDir: 1,
      strafeTimer: 0,
      coatColor: 0xc82832,
      hatColor: 0xc82832,
    };

    this.spawnWaveOpponents(1);
    this.emitHud();
  }

  private spawnWaveOpponents(waveNum: number): void {
    this.opponents = [];
    const count = Math.min(7, 2 + waveNum);
    const spawnPoints = [
      { x: 870, y: 120 },
      { x: 890, y: 310 },
      { x: 870, y: 500 },
      { x: 640, y: 95 },
      { x: 640, y: 525 },
      { x: 340, y: 105 },
      { x: 340, y: 515 },
    ];

    for (let i = 0; i < count; i++) {
      const sp = spawnPoints[i % spawnPoints.length];
      let archetype: OpponentArchetype = 'rookie';
      if (waveNum >= 3 && i % 3 === 0) archetype = 'frost-guard';
      else if (waveNum >= 2 && i % 2 === 1) archetype = 'slinger';

      const hp = archetype === 'frost-guard' ? 4 : archetype === 'slinger' ? 2 : 2;
      const coatColor =
        archetype === 'frost-guard' ? 0x0e5a3e : archetype === 'slinger' ? 0x7e22ce : 0x0f766e;
      const hatColor =
        archetype === 'frost-guard' ? 0xf4c152 : archetype === 'slinger' ? 0xec4899 : 0x38bdf8;

      this.opponents.push({
        id: this.nextId++,
        isPlayer: false,
        archetype,
        x: sp.x + (Math.random() - 0.5) * 20,
        y: sp.y + (Math.random() - 0.5) * 20,
        vx: 0,
        vy: 0,
        radius: archetype === 'frost-guard' ? 22 : 19,
        hp,
        maxHp: hp,
        facingX: -1,
        facingY: 0,
        throwCooldown: 0.9 + Math.random() * 1.1,
        flashTimer: 0,
        walkPhase: Math.random() * 6,
        strafeDir: Math.random() < 0.5 ? -1 : 1,
        strafeTimer: 1.5 + Math.random() * 1.5,
        coatColor,
        hatColor,
      });
    }
  }

  private getMoveVector(): { x: number; y: number } {
    let mx = this.joyX;
    let my = this.joyY;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) mx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) mx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) my -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) my += 1;
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    return { x: mx, y: my };
  }

  private getPlayerAimDir(): { x: number; y: number } {
    if (this.hasMouseAim && !this.mobileFiring) {
      const dx = this.pointerWorldX - this.player.x;
      const dy = this.pointerWorldY - this.player.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) return { x: dx / len, y: dy / len };
    }
    // Auto-target nearest opponent for effortless mobile touch throwing
    if (this.opponents.length > 0) {
      let best = this.opponents[0];
      let bestDist = Infinity;
      for (const op of this.opponents) {
        const d = Math.hypot(op.x - this.player.x, op.y - this.player.y);
        if (d < bestDist) {
          bestDist = d;
          best = op;
        }
      }
      const dx = best.x - this.player.x;
      const dy = best.y - this.player.y;
      const len = Math.hypot(dx, dy);
      if (len > 1) return { x: dx / len, y: dy / len };
    }
    return { x: this.player.facingX, y: this.player.facingY };
  }

  private tryPlayerThrow(): void {
    if (this.phase !== 'playing' || this.player.throwCooldown > 0) return;
    const rapid = (this.activePowerUps['rapid-fire'] ?? 0) > 0;
    const triple = (this.activePowerUps['triple-snowball'] ?? 0) > 0;

    this.player.throwCooldown = rapid ? 0.16 : 0.34;
    const aim = this.getPlayerAimDir();
    this.player.facingX = aim.x;
    this.player.facingY = aim.y;
    const baseAngle = Math.atan2(aim.y, aim.x);
    const angles = triple ? [baseAngle - 0.19, baseAngle, baseAngle + 0.19] : [baseAngle];

    for (const ang of angles) {
      const spd = 560;
      this.snowballs.push({
        x: this.player.x + Math.cos(ang) * 24,
        y: this.player.y + Math.sin(ang) * 24,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        fromPlayer: true,
        life: 1.9,
        radius: 8,
      });
    }

    audioManager.playSnowballThrow();
    audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 8);
  }

  private spawnPowerUp(): void {
    if (this.powerUps.length >= 2) return;
    const spots = [
      { x: 380, y: 200 },
      { x: 620, y: 210 },
      { x: 380, y: 420 },
      { x: 620, y: 410 },
      { x: 165, y: 280 },
      { x: 830, y: 310 },
    ];
    const spot = spots[Phaser.Math.Between(0, spots.length - 1)];
    const pool: SnowPowerUpKind[] = [
      'rapid-fire',
      'snow-shield',
      'triple-snowball',
      'speed-boost',
    ];
    this.powerUps.push({
      id: this.nextId++,
      kind: pool[Phaser.Math.Between(0, pool.length - 1)],
      x: spot.x,
      y: spot.y,
      life: 14,
    });
  }

  private spawnBurst(x: number, y: number, count: number, color: number): void {
    const cap = this.quality === 'low' ? Math.max(3, Math.floor(count * 0.5)) : count;
    for (let i = 0; i < cap; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.26,
        size: 3 + Math.random() * 4.5,
        color,
      });
    }
  }

  private resolveObstacleCollision(x: number, y: number, radius: number): { x: number; y: number } {
    let rx = Phaser.Math.Clamp(x, ARENA_MARGIN + radius, ARENA_W - ARENA_MARGIN - radius);
    let ry = Phaser.Math.Clamp(y, ARENA_MARGIN + radius, ARENA_H - ARENA_MARGIN - radius);

    for (const obs of ARENA_OBSTACLES) {
      if (obs.r > 0) {
        const dx = rx - obs.x;
        const dy = ry - obs.y;
        const dist = Math.hypot(dx, dy);
        const minDist = radius + obs.r;
        if (dist < minDist && dist > 0.001) {
          const push = minDist - dist;
          rx += (dx / dist) * push;
          ry += (dy / dist) * push;
        }
      } else {
        const halfW = obs.w * 0.5;
        const halfH = obs.h * 0.5;
        const closestX = Phaser.Math.Clamp(rx, obs.x - halfW, obs.x + halfW);
        const closestY = Phaser.Math.Clamp(ry, obs.y - halfH, obs.y + halfH);
        const dx = rx - closestX;
        const dy = ry - closestY;
        const distSq = dx * dx + dy * dy;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.001) {
            const push = radius - dist;
            rx += (dx / dist) * push;
            ry += (dy / dist) * push;
          } else {
            ry = obs.y - halfH - radius;
          }
        }
      }
    }

    return { x: rx, y: ry };
  }

  private snowballHitsObstacle(s: Snowball): boolean {
    if (
      s.x < ARENA_MARGIN ||
      s.x > ARENA_W - ARENA_MARGIN ||
      s.y < ARENA_MARGIN ||
      s.y > ARENA_H - ARENA_MARGIN
    ) {
      return true;
    }
    for (const obs of ARENA_OBSTACLES) {
      if (obs.r > 0) {
        if (Math.hypot(s.x - obs.x, s.y - obs.y) < obs.r * 0.86 + s.radius * 0.5) {
          return true;
        }
      } else {
        const halfW = obs.w * 0.5;
        const halfH = obs.h * 0.5;
        if (
          s.x > obs.x - halfW - s.radius * 0.4 &&
          s.x < obs.x + halfW + s.radius * 0.4 &&
          s.y > obs.y - halfH - s.radius * 0.4 &&
          s.y < obs.y + halfH + s.radius * 0.4
        ) {
          return true;
        }
      }
    }
    return false;
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs * 0.001);
    this.elapsed += dt;

    if (this.phase !== 'paused') {
      for (const fl of this.snowFlakes) {
        fl.x += fl.vx * dt;
        fl.y += fl.vy * dt;
        if (fl.y > ARENA_H) {
          fl.y = -4;
          fl.x = Math.random() * ARENA_W;
        }
        if (fl.x < 0) fl.x = ARENA_W;
        if (fl.x > ARENA_W) fl.x = 0;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
        }
      }
    }

    if (this.phase === 'playing') {
      this.updateMatch(dt, deltaMs);
    }

    this.shakeTimer = Math.max(0, this.shakeTimer - dt * 3);
    this.renderArena();
  }

  private updateMatch(dt: number, deltaMs: number): void {
    this.survivalSeconds += dt;
    this.score += dt * 4;

    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) this.waveBanner = null;
    }

    // Tick power-ups
    for (const k of Object.keys(this.activePowerUps) as SnowPowerUpKind[]) {
      const rem = (this.activePowerUps[k] ?? 0) - deltaMs;
      if (rem <= 0) {
        delete this.activePowerUps[k];
        if (k === 'snow-shield') this.shieldCharges = 0;
      } else {
        this.activePowerUps[k] = rem;
      }
    }

    this.player.throwCooldown = Math.max(0, this.player.throwCooldown - dt);
    this.player.flashTimer = Math.max(0, this.player.flashTimer - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);

    // Continuous throw while holding click/touch fire button
    if (this.pointerDown || this.mobileFiring) {
      this.tryPlayerThrow();
    }

    // Player movement
    const speedBoost = (this.activePowerUps['speed-boost'] ?? 0) > 0;
    const baseSpeed = speedBoost ? 290 : 220;
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      const next = this.resolveObstacleCollision(
        this.player.x + this.dodgeVx * dt,
        this.player.y + this.dodgeVy * dt,
        this.player.radius,
      );
      this.player.x = next.x;
      this.player.y = next.y;
    } else {
      const mv = this.getMoveVector();
      if (Math.hypot(mv.x, mv.y) > 0.08) {
        this.player.walkPhase += dt * 11;
        this.player.facingX = mv.x;
        this.player.facingY = mv.y;
      }
      const next = this.resolveObstacleCollision(
        this.player.x + mv.x * baseSpeed * dt,
        this.player.y + mv.y * baseSpeed * dt,
        this.player.radius,
      );
      this.player.x = next.x;
      this.player.y = next.y;
    }

    // Update aim direction toward pointer if present
    const aim = this.getPlayerAimDir();
    this.player.facingX = aim.x;
    this.player.facingY = aim.y;

    // Power-up spawning & collection
    this.powerUpSpawnTimer -= dt;
    if (this.powerUpSpawnTimer <= 0) {
      this.spawnPowerUp();
      this.powerUpSpawnTimer = 7.5 + Math.random() * 4;
    }
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      pu.life -= dt;
      if (Math.hypot(this.player.x - pu.x, this.player.y - pu.y) < this.player.radius + 20) {
        this.activePowerUps[pu.kind] = POWERUP_DURATIONS[pu.kind];
        if (pu.kind === 'snow-shield') this.shieldCharges = 2;
        this.score += 35;
        this.spawnBurst(pu.x, pu.y, 12, this.getPowerUpColor(pu.kind));
        audioManager.playPowerUp();
        audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 16);
        this.powerUps.splice(i, 1);
        continue;
      }
      if (pu.life <= 0) {
        this.powerUps.splice(i, 1);
      }
    }

    // AI Opponents update
    for (const op of this.opponents) {
      op.flashTimer = Math.max(0, op.flashTimer - dt);
      op.throwCooldown -= dt;
      op.strafeTimer -= dt;
      if (op.strafeTimer <= 0) {
        op.strafeDir *= -1;
        op.strafeTimer = 1.4 + Math.random() * 1.8;
      }

      const toPx = this.player.x - op.x;
      const toPy = this.player.y - op.y;
      const dist = Math.max(1, Math.hypot(toPx, toPy));
      const nx = toPx / dist;
      const ny = toPy / dist;
      op.facingX = nx;
      op.facingY = ny;

      const aiSpeed = op.archetype === 'slinger' ? 118 : op.archetype === 'frost-guard' ? 84 : 96;
      let moveX = -ny * op.strafeDir * 0.72;
      let moveY = nx * op.strafeDir * 0.72;
      if (dist > 340) {
        moveX += nx * 0.65;
        moveY += ny * 0.65;
      } else if (dist < 175) {
        moveX -= nx * 0.65;
        moveY -= ny * 0.65;
      }

      // Gently separate from nearby opponents
      for (const other of this.opponents) {
        if (other.id === op.id) continue;
        const dx = op.x - other.x;
        const dy = op.y - other.y;
        const d = Math.hypot(dx, dy);
        if (d < 62 && d > 1) {
          moveX += (dx / d) * 0.85;
          moveY += (dy / d) * 0.85;
        }
      }

      const nextPos = this.resolveObstacleCollision(
        op.x + moveX * aiSpeed * dt,
        op.y + moveY * aiSpeed * dt,
        op.radius,
      );
      op.x = nextPos.x;
      op.y = nextPos.y;
      op.walkPhase += dt * 7.5;

      // AI throwing with gradual wave accuracy scaling
      if (op.throwCooldown <= 0) {
        const baseInterval = Math.max(0.95, 2.3 - this.wave * 0.12);
        op.throwCooldown =
          (op.archetype === 'slinger' ? baseInterval * 0.76 : baseInterval) +
          Math.random() * 0.55;
        const scatter = Math.max(0.06, 0.24 - this.wave * 0.02);
        const angle = Math.atan2(ny, nx) + (Math.random() - 0.5) * scatter;
        const spd = op.archetype === 'slinger' ? 375 : 320;
        this.snowballs.push({
          x: op.x + Math.cos(angle) * 22,
          y: op.y + Math.sin(angle) * 22,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          fromPlayer: false,
          life: 2.8,
          radius: 7.5,
        });
      }
    }

    // Snowball physics & collisions
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const s = this.snowballs[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;

      if (s.life <= 0 || this.snowballHitsObstacle(s)) {
        this.spawnBurst(s.x, s.y, 5, 0xe2f1fb);
        this.snowballs.splice(i, 1);
        continue;
      }

      if (s.fromPlayer) {
        let hit = false;
        for (let j = this.opponents.length - 1; j >= 0; j--) {
          const op = this.opponents[j];
          if (Math.hypot(s.x - op.x, s.y - op.y) < op.radius + s.radius) {
            hit = true;
            op.hp -= 1;
            op.flashTimer = 0.18;
            this.score += 25;
            this.spawnBurst(s.x, s.y, 8, 0xf8fafc);

            if (op.hp <= 0) {
              this.eliminations += 1;
              this.score += op.archetype === 'frost-guard' ? 140 : 90;
              this.spawnBurst(op.x, op.y, 16, op.coatColor);
              this.opponents.splice(j, 1);
              audioManager.playOpponentKO();
              audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 18);
            } else {
              audioManager.playSnowballHit();
            }
            break;
          }
        }
        if (hit) {
          this.snowballs.splice(i, 1);
        }
      } else {
        // Enemy snowball hitting player (ignore during dodge roll!)
        if (
          this.dodgeTimer <= 0 &&
          this.player.flashTimer <= 0 &&
          Math.hypot(s.x - this.player.x, s.y - this.player.y) < this.player.radius + s.radius
        ) {
          this.snowballs.splice(i, 1);
          if (this.shieldCharges > 0) {
            this.shieldCharges -= 1;
            if (this.shieldCharges === 0) {
              delete this.activePowerUps['snow-shield'];
            }
            this.spawnBurst(this.player.x, this.player.y, 14, 0x7dd3fc);
            audioManager.playShieldBreak();
          } else {
            this.player.hp -= 1;
            this.player.flashTimer = 0.72;
            this.shakeTimer = 0.5;
            this.spawnBurst(this.player.x, this.player.y, 14, 0xfca5a5);
            audioManager.playCrash();
            audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 40);

            if (this.player.hp <= 0) {
              this.finishMatch();
              return;
            }
          }
        }
      }
    }

    // Wave clear progression
    if (this.opponents.length === 0) {
      if (this.waveClearTimer <= 0) {
        this.waveClearTimer = 1.3;
        this.score += 120 * this.wave;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
        this.waveBanner = `Wave ${this.wave} Cleared · +1 HP`;
        this.waveBannerTimer = 1.4;
        audioManager.playWaveClear();
      } else {
        this.waveClearTimer -= dt;
        if (this.waveClearTimer <= 0) {
          this.wave += 1;
          this.waveBanner = `Wave ${this.wave}`;
          this.waveBannerTimer = 1.6;
          this.spawnWaveOpponents(this.wave);
        }
      }
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private finishMatch(): void {
    this.phase = 'gameover';
    this.pointerDown = false;
    this.mobileFiring = false;
    const finalScore = Math.floor(this.score);
    const presentsEarned = Math.max(
      5,
      this.eliminations * 4 + (this.wave - 1) * 10 + Math.floor(this.survivalSeconds / 15),
    );

    this.emitHud();
    this.callbacks.onGameOver({
      sessionId: this.sessionId,
      score: finalScore,
      eliminations: this.eliminations,
      waveReached: this.wave,
      survivalSeconds: Math.floor(this.survivalSeconds),
      presentsEarned,
      bestScore: Math.max(this.bestScoreSnapshot, finalScore),
      isNewBest: finalScore > this.bestScoreSnapshot,
      newlyUnlockedAchievements: [],
    });
  }

  private emitHud(): void {
    const active: ActiveSnowPowerUp[] = (Object.keys(this.activePowerUps) as SnowPowerUpKind[])
      .filter((k) => (this.activePowerUps[k] ?? 0) > 0)
      .map((k) => ({
        kind: k,
        remainingMs: Math.max(0, this.activePowerUps[k] ?? 0),
        durationMs: POWERUP_DURATIONS[k],
      }));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      eliminations: this.eliminations,
      wave: this.wave,
      survivalSeconds: Math.floor(this.survivalSeconds),
      hp: Math.max(0, this.player.hp),
      maxHp: this.player.maxHp,
      bestScore: Math.max(this.bestScoreSnapshot, Math.floor(this.score)),
      dodgeReadyRatio: Phaser.Math.Clamp(1 - this.dodgeCooldown / 1.75, 0, 1),
      shieldCharges: this.shieldCharges,
      activePowerUps: active,
      waveBanner: this.waveBanner,
    });
  }

  private getPowerUpColor(kind: SnowPowerUpKind): number {
    switch (kind) {
      case 'rapid-fire':
        return 0xf4c152;
      case 'snow-shield':
        return 0x38bdf8;
      case 'triple-snowball':
        return 0xf472b6;
      case 'speed-boost':
        return 0x4ade80;
    }
  }

  private renderArena(): void {
    const g = this.gfx;
    if (!g) return;
    g.clear();

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeTimer * 14 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeTimer * 10 : 0;
    g.setPosition(this.offsetX + shakeX, this.offsetY + shakeY);
    g.setScale(this.scaleFactor);

    // Outer deep twilight frame
    g.fillStyle(0x0b1c30, 1);
    g.fillRoundedRect(-10, -10, ARENA_W + 20, ARENA_H + 20, 26);

    // Crisp snow arena courtyard surface
    g.fillGradientStyle(0xd8e8f6, 0xe8f2fb, 0xc9dff2, 0xdcebf7, 1);
    g.fillRoundedRect(ARENA_MARGIN, ARENA_MARGIN, ARENA_W - ARENA_MARGIN * 2, ARENA_H - ARENA_MARGIN * 2, 18);

    // Subtle snow ring markings for depth
    g.lineStyle(2, 0xb5cfe6, 0.55);
    g.strokeCircle(500, 310, 118);
    g.strokeRoundedRect(ARENA_MARGIN + 22, ARENA_MARGIN + 22, ARENA_W - (ARENA_MARGIN + 22) * 2, ARENA_H - (ARENA_MARGIN + 22) * 2, 12);

    // Wooden arena perimeter border with warm string lights
    g.lineStyle(10, 0x6d4528, 1);
    g.strokeRoundedRect(ARENA_MARGIN, ARENA_MARGIN, ARENA_W - ARENA_MARGIN * 2, ARENA_H - ARENA_MARGIN * 2, 18);
    g.lineStyle(4, 0xf8fafc, 0.72);
    g.strokeRoundedRect(ARENA_MARGIN - 2, ARENA_MARGIN - 2, ARENA_W - ARENA_MARGIN * 2 + 4, ARENA_H - ARENA_MARGIN * 2 + 4, 18);

    // Twinkling festive fence bulbs
    const bulbCount = 12;
    for (let i = 0; i <= bulbCount; i++) {
      const bx = ARENA_MARGIN + 36 + (i / bulbCount) * (ARENA_W - ARENA_MARGIN * 2 - 72);
      const glow = 0.55 + 0.45 * Math.sin(this.elapsed * 3.2 + i * 0.9);
      const color = i % 3 === 0 ? 0xf4c152 : i % 3 === 1 ? 0xef4444 : 0x38bdf8;
      g.fillStyle(color, glow * 0.35);
      g.fillCircle(bx, ARENA_MARGIN - 10, 12);
      g.fillStyle(color, 1);
      g.fillCircle(bx, ARENA_MARGIN - 10, 4.5);

      g.fillStyle(color, glow * 0.3);
      g.fillCircle(bx, ARENA_H - ARENA_MARGIN + 10, 10);
      g.fillStyle(color, 0.92);
      g.fillCircle(bx, ARENA_H - ARENA_MARGIN + 10, 4);
    }

    // Power-ups on snow
    for (const pu of this.powerUps) {
      this.drawPowerUp(g, pu);
    }

    // Subtle player aim line
    if (this.phase === 'playing') {
      const aim = this.getPlayerAimDir();
      g.lineStyle(2, 0xc82832, 0.38);
      for (let d = 30; d <= 94; d += 18) {
        g.beginPath();
        g.moveTo(this.player.x + aim.x * d, this.player.y + aim.y * d);
        g.lineTo(this.player.x + aim.x * (d + 9), this.player.y + aim.y * (d + 9));
        g.strokePath();
      }
    }

    // Depth-sort obstacles & fighters by Y position
    type RenderItem = { y: number; draw: () => void };
    const queue: RenderItem[] = [];
    for (const obs of ARENA_OBSTACLES) {
      queue.push({ y: obs.y, draw: () => this.drawObstacle(g, obs) });
    }
    queue.push({ y: this.player.y, draw: () => this.drawFighter(g, this.player) });
    for (const op of this.opponents) {
      queue.push({ y: op.y, draw: () => this.drawFighter(g, op) });
    }
    queue.sort((a, b) => a.y - b.y);
    for (const item of queue) item.draw();

    // Flying snowballs with shadows
    for (const s of this.snowballs) {
      g.fillStyle(0x0f172a, 0.22);
      g.fillEllipse(s.x, s.y + 8, s.radius * 1.9, s.radius * 0.9);
      g.fillStyle(s.fromPlayer ? 0xffffff : 0xbae6fd, 1);
      g.fillCircle(s.x, s.y, s.radius);
      g.lineStyle(1.5, s.fromPlayer ? 0x94a3b8 : 0x0284c7, 0.7);
      g.strokeCircle(s.x, s.y, s.radius);
    }

    // Burst particles
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      g.fillStyle(p.color, a);
      g.fillCircle(p.x, p.y, p.size * a);
    }

    // Subtle snow overlay
    for (const fl of this.snowFlakes) {
      g.fillStyle(0xffffff, 0.65);
      g.fillCircle(fl.x, fl.y, fl.r);
    }
  }

  private drawObstacle(g: Phaser.GameObjects.Graphics, obs: ArenaObstacle): void {
    if (obs.kind === 'fort') {
      g.fillStyle(0x94b2cf, 0.5);
      g.fillRoundedRect(obs.x - obs.w * 0.5 + 4, obs.y - obs.h * 0.5 + 8, obs.w, obs.h, 14);
      g.fillStyle(0xcde2f4, 1);
      g.fillRoundedRect(obs.x - obs.w * 0.5, obs.y - obs.h * 0.5, obs.w, obs.h, 14);
      g.fillStyle(0xf8fafc, 0.95);
      g.fillRoundedRect(obs.x - obs.w * 0.48, obs.y - obs.h * 0.5 - 5, obs.w * 0.96, obs.h * 0.55, 11);
      g.lineStyle(2, 0x9cb8d4, 0.85);
      g.strokeRoundedRect(obs.x - obs.w * 0.5, obs.y - obs.h * 0.5, obs.w, obs.h, 14);
    } else if (obs.kind === 'crate') {
      g.fillStyle(0x64748b, 0.35);
      g.fillRect(obs.x - obs.w * 0.5 + 5, obs.y - obs.h * 0.5 + 9, obs.w, obs.h);
      g.fillStyle(0x8c552d, 1);
      g.fillRoundedRect(obs.x - obs.w * 0.5, obs.y - obs.h * 0.5, obs.w, obs.h, 6);
      g.lineStyle(3, 0x5c3417, 1);
      g.strokeRoundedRect(obs.x - obs.w * 0.5, obs.y - obs.h * 0.5, obs.w, obs.h, 6);
      g.lineBetween(obs.x - obs.w * 0.44, obs.y - obs.h * 0.44, obs.x + obs.w * 0.44, obs.y + obs.h * 0.44);
      g.fillStyle(0xf8fafc, 0.94);
      g.fillRoundedRect(obs.x - obs.w * 0.52, obs.y - obs.h * 0.5 - 4, obs.w * 1.04, 11, 4);
    } else if (obs.kind === 'tree') {
      g.fillStyle(0x64748b, 0.34);
      g.fillEllipse(obs.x, obs.y + 10, 56, 20);
      g.fillStyle(0x5c3a21, 1);
      g.fillRect(obs.x - 6, obs.y - 6, 12, 16);
      g.fillStyle(0x0d5239, 1);
      g.fillTriangle(obs.x - 32, obs.y - 4, obs.x + 32, obs.y - 4, obs.x, obs.y - 54);
      g.fillStyle(0x167350, 1);
      g.fillTriangle(obs.x - 24, obs.y - 24, obs.x + 24, obs.y - 24, obs.x, obs.y - 68);
      g.fillStyle(0xf8fafc, 0.9);
      g.fillTriangle(obs.x - 12, obs.y - 48, obs.x + 12, obs.y - 48, obs.x, obs.y - 68);
      g.fillStyle(0xc82832, 1);
      g.fillCircle(obs.x - 10, obs.y - 18, 4);
      g.fillStyle(0xf4c152, 1);
      g.fillCircle(obs.x + 10, obs.y - 30, 4);
      g.fillCircle(obs.x, obs.y - 70, 5);
    } else {
      // Smiling snowman center landmark
      g.fillStyle(0x64748b, 0.34);
      g.fillEllipse(obs.x, obs.y + 12, 44, 16);
      g.fillStyle(0xf1f5f9, 1);
      g.fillCircle(obs.x, obs.y, 20);
      g.fillCircle(obs.x, obs.y - 24, 15);
      g.fillCircle(obs.x, obs.y - 42, 11);
      g.fillStyle(0xc82832, 1);
      g.fillRect(obs.x - 12, obs.y - 34, 24, 5);
      g.fillStyle(0xf97316, 1);
      g.fillTriangle(obs.x, obs.y - 43, obs.x, obs.y - 39, obs.x + 10, obs.y - 41);
      g.fillStyle(0x0f172a, 1);
      g.fillRect(obs.x - 10, obs.y - 54, 20, 4);
      g.fillRect(obs.x - 7, obs.y - 66, 14, 12);
    }
  }

  private drawPowerUp(g: Phaser.GameObjects.Graphics, pu: ArenaPowerUp): void {
    const bob = Math.sin(this.elapsed * 5 + pu.id) * 4;
    const color = this.getPowerUpColor(pu.kind);
    g.fillStyle(color, 0.3);
    g.fillCircle(pu.x, pu.y + bob, 23);
    g.fillStyle(0x0a1726, 0.9);
    g.fillCircle(pu.x, pu.y + bob, 15);
    g.lineStyle(3, color, 1);
    g.strokeCircle(pu.x, pu.y + bob, 15);

    g.fillStyle(color, 1);
    if (pu.kind === 'rapid-fire') {
      g.fillTriangle(pu.x + 2, pu.y + bob - 8, pu.x - 6, pu.y + bob + 2, pu.x + 1, pu.y + bob + 2);
      g.fillTriangle(pu.x - 2, pu.y + bob + 8, pu.x + 6, pu.y + bob - 2, pu.x - 1, pu.y + bob - 2);
    } else if (pu.kind === 'snow-shield') {
      g.fillCircle(pu.x, pu.y + bob, 7);
    } else if (pu.kind === 'triple-snowball') {
      g.fillCircle(pu.x - 5, pu.y + bob + 3, 3.8);
      g.fillCircle(pu.x + 5, pu.y + bob + 3, 3.8);
      g.fillCircle(pu.x, pu.y + bob - 4, 3.8);
    } else {
      g.fillRect(pu.x - 6, pu.y + bob - 3, 12, 6);
      g.fillRect(pu.x - 2, pu.y + bob - 7, 4, 14);
    }
  }

  private drawFighter(g: Phaser.GameObjects.Graphics, f: Fighter): void {
    const bob = Math.abs(Math.sin(f.walkPhase)) * 3.5;
    const flash = f.flashTimer > 0 && Math.floor(this.elapsed * 20) % 2 === 0;

    // Ground shadow
    g.fillStyle(0x0f172a, 0.3);
    g.fillEllipse(f.x, f.y + f.radius * 0.72, f.radius * 1.9, f.radius * 0.8);

    const cy = f.y - bob;

    // Active player snow shield bubble
    if (f.isPlayer && this.shieldCharges > 0) {
      g.fillStyle(0x38bdf8, 0.2);
      g.fillCircle(f.x, cy - 6, f.radius + 13);
      g.lineStyle(3, 0x7dd3fc, 0.9);
      g.strokeCircle(f.x, cy - 6, f.radius + 13);
    }

    // Dodge roll translucent ring
    if (f.isPlayer && this.dodgeTimer > 0) {
      g.fillStyle(0xffffff, 0.4);
      g.fillCircle(f.x, cy - 4, f.radius + 8);
    }

    // Winter coat body
    g.fillStyle(flash ? 0xffffff : f.coatColor, 1);
    g.fillRoundedRect(f.x - 16, cy - 16, 32, 30, 12);
    g.fillStyle(0xf8fafc, 0.9);
    g.fillRect(f.x - 16, cy + 7, 32, 5);

    // Head
    g.fillStyle(flash ? 0xffffff : 0xfcd5b5, 1);
    g.fillCircle(f.x, cy - 22, 11);

    const playerOutfit = f.isPlayer ? getEquippedCosmeticColors(saveManager.getProgress()) : null;

    // Knit hat + pom-pom
    g.fillStyle(flash ? 0xffffff : (playerOutfit ? playerOutfit.hatColor : f.hatColor), 1);
    g.fillEllipse(f.x, cy - 29, 24, 12);
    g.fillStyle(playerOutfit ? playerOutfit.hatAccent : 0xf8fafc, 1);
    g.fillRoundedRect(f.x - 13, cy - 27, 26, 5, 2.5);
    g.fillCircle(f.x, cy - 36, 4.5);

    // Equipped scarf highlight on player
    if (f.isPlayer && playerOutfit) {
      g.fillStyle(playerOutfit.scarfColor, 1);
      g.fillRoundedRect(f.x - 12, cy - 15, 24, 6, 3);
      g.fillStyle(playerOutfit.scarfAccent, 1);
      g.fillRect(f.x - 9, cy - 13, 18, 2);
    }

    // Mittens showing throw direction
    const handX = f.x + f.facingX * 16;
    const handY = cy - 6 + f.facingY * 10;
    g.fillStyle(0xffffff, 1);
    g.fillCircle(handX, handY, 6);

    // Opponent health pips
    if (!f.isPlayer && f.hp < f.maxHp) {
      const bw = 28;
      g.fillStyle(0x0a1726, 0.85);
      g.fillRect(f.x - bw * 0.5, cy - 46, bw, 5);
      g.fillStyle(0xef4444, 1);
      g.fillRect(f.x - bw * 0.5, cy - 46, bw * Math.max(0, f.hp / f.maxHp), 5);
    }
  }
}
