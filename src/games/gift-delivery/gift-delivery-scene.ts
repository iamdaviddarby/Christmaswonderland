import Phaser from 'phaser';
import { audioManager } from '@/src/core/audio-manager';
import { saveManager } from '@/src/core/save-manager';
import { SCENE_KEYS } from '@/src/game-config';
import { getEquippedCosmeticColors } from '@/src/systems/achievements';
import type {
  ActiveDeliveryPowerUp,
  DeliveryEndSummary,
  DeliveryHudSnapshot,
  DeliveryPhase,
  DeliveryPowerUpKind,
  GiftColor,
} from '@/src/games/gift-delivery/types';
import type { GraphicsQuality } from '@/src/types/game';

interface Cottage {
  id: number;
  x: number;
  y: number;
  doorX: number;
  doorY: number;
  roofColor: number;
  wallColor: number;
  requestedGift: GiftColor | null;
  orderTimer: number;
  orderMaxTimer: number;
  celebrateTimer: number;
}

interface GiftPickup {
  id: number;
  color: GiftColor;
  x: number;
  y: number;
  respawnTimer: number; // 0 = available
}

interface MapPowerUp {
  id: number;
  kind: DeliveryPowerUpKind;
  x: number;
  y: number;
  life: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

export interface GiftDeliveryCallbacks {
  onHudUpdate: (snapshot: DeliveryHudSnapshot) => void;
  onGameOver: (summary: DeliveryEndSummary) => void;
}

const WORLD_W = 1040;
const WORLD_H = 640;
const CREEK_X = 520;
const CREEK_HALF_W = 36;
const BRIDGE_TOP = 264;
const BRIDGE_BOTTOM = 376;

const POWERUP_DURATIONS: Record<DeliveryPowerUpKind, number> = {
  'speed-boost': 8000,
  'time-extension': 0, // instant bonus
  'present-magnet': 9000,
  'route-hint': 8000,
};

const GIFT_HEX: Record<GiftColor, number> = {
  red: 0xc82832,
  green: 0x16a34a,
  blue: 0x0284c7,
  gold: 0xeab308,
};

const ALL_COLORS: GiftColor[] = ['red', 'green', 'blue', 'gold'];

const TREES = [
  { x: 96, y: 120 },
  { x: 420, y: 108 },
  { x: 635, y: 112 },
  { x: 950, y: 120 },
  { x: 90, y: 545 },
  { x: 418, y: 548 },
  { x: 625, y: 550 },
  { x: 948, y: 540 },
];

const LAMPS = [
  { x: 300, y: 270 },
  { x: 455, y: 256 },
  { x: 585, y: 256 },
  { x: 745, y: 270 },
  { x: 455, y: 384 },
  { x: 585, y: 384 },
];

export class GiftDeliveryScene extends Phaser.Scene {
  private readonly callbacks: GiftDeliveryCallbacks;
  private gfx: Phaser.GameObjects.Graphics | null = null;

  private phase: DeliveryPhase = 'ready';
  private sessionId = '';
  private nextId = 1;

  // Player state
  private santaX = 215;
  private santaY = 320;
  private santaFacingX = 1;
  private santaWalkPhase = 0;
  private carrying: GiftColor[] = [];

  // Entities
  private cottages: Cottage[] = [];
  private pickups: GiftPickup[] = [];
  private powerUps: MapPowerUp[] = [];
  private particles: SparkleParticle[] = [];
  private snowFlakes: Array<{ x: number; y: number; vy: number; vx: number; r: number }> = [];
  private activePowerUps: Partial<Record<DeliveryPowerUpKind, number>> = {};

  // Game metrics
  private score = 0;
  private deliveries = 0;
  private giftsDelivered = 0;
  private streak = 0;
  private bestStreak = 0;
  private timeRemaining = 75;
  private bestScoreSnapshot = 0;
  private feedbackText: string | null = null;
  private feedbackTone: 'good' | 'warn' | 'info' = 'info';
  private feedbackTimer = 0;
  private powerUpTimer = 8;
  private hudTimer = 0;
  private elapsed = 0;
  private wrongCooldown = 0;

  // Input
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;

  // Viewport transform
  private scaleFactor = 1;
  private offsetX = 0;
  private offsetY = 0;
  private quality: GraphicsQuality = 'high';

  private readonly onResizeBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;

  constructor(callbacks: GiftDeliveryCallbacks) {
    super({ key: SCENE_KEYS.GIFT_DELIVERY });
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

      if (e.code === 'Space' || e.code === 'KeyE') {
        if (this.phase === 'ready') this.startShift();
        else if (this.phase === 'gameover') this.restartShift();
        else if (this.phase === 'playing') this.triggerInteract();
      }
    };
    this.onKeyUpBound = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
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

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResizeBound);
      window.removeEventListener('keydown', this.onKeyDownBound);
      window.removeEventListener('keyup', this.onKeyUpBound);
      this.keys.clear();
      this.gfx?.destroy();
      this.gfx = null;
    });
  }

  private computeViewport(): void {
    const viewW = Math.max(320, this.scale.width || 1280);
    const viewH = Math.max(380, this.scale.height || 720);
    const padX = 16;
    const padTop = 76;
    const padBottom = viewW < 640 ? 116 : 22;
    const availW = Math.max(260, viewW - padX * 2);
    const availH = Math.max(220, viewH - padTop - padBottom);
    this.scaleFactor = Math.min(availW / WORLD_W, availH / WORLD_H);
    this.offsetX = (viewW - WORLD_W * this.scaleFactor) * 0.5;
    this.offsetY = padTop + (availH - WORLD_H * this.scaleFactor) * 0.5;
  }

  private initSnow(): void {
    const count = this.quality === 'high' ? 48 : this.quality === 'medium' ? 28 : 12;
    this.snowFlakes = Array.from({ length: count }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      vy: 24 + Math.random() * 42,
      vx: -10 + Math.random() * 20,
      r: 1.5 + Math.random() * 2.4,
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

  public startShift(): void {
    audioManager.unlock();
    audioManager.playEnterVillage();
    this.resetWorld('playing');
    this.emitHud();
  }

  public restartShift(): void {
    audioManager.unlock();
    audioManager.playEnterVillage();
    this.resetWorld('playing');
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'playing' && paused) {
      this.phase = 'paused';
      audioManager.playClick();
      this.emitHud();
    } else if (this.phase === 'paused' && !paused) {
      this.phase = 'playing';
      audioManager.playClick();
      this.emitHud();
    }
  }

  private showFeedback(text: string, tone: 'good' | 'warn' | 'info', duration = 1.6): void {
    this.feedbackText = text;
    this.feedbackTone = tone;
    this.feedbackTimer = duration;
  }

  private resetWorld(nextPhase: DeliveryPhase): void {
    this.phase = nextPhase;
    this.sessionId = `delivery-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    this.santaX = 215;
    this.santaY = 320;
    this.santaFacingX = 1;
    this.carrying = [];
    this.score = 0;
    this.deliveries = 0;
    this.giftsDelivered = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.timeRemaining = 75;
    this.bestScoreSnapshot = saveManager.getProgress().games['gift-delivery'].bestScore;
    this.feedbackText = null;
    this.feedbackTimer = 0;
    this.powerUpTimer = 7;
    this.hudTimer = 0;
    this.wrongCooldown = 0;
    this.activePowerUps = {};
    this.powerUps = [];
    this.particles = [];

    this.cottages = [
      { id: 1, x: 295, y: 150, doorX: 295, doorY: 202, roofColor: 0x8f242c, wallColor: 0x7c5840, requestedGift: null, orderTimer: 0, orderMaxTimer: 26, celebrateTimer: 0 },
      { id: 2, x: 295, y: 495, doorX: 295, doorY: 446, roofColor: 0x165b33, wallColor: 0x6e4e39, requestedGift: null, orderTimer: 0, orderMaxTimer: 26, celebrateTimer: 0 },
      { id: 3, x: 705, y: 145, doorX: 705, doorY: 198, roofColor: 0x1e4f7a, wallColor: 0x785641, requestedGift: null, orderTimer: 0, orderMaxTimer: 26, celebrateTimer: 0 },
      { id: 4, x: 895, y: 245, doorX: 848, doorY: 280, roofColor: 0x9b6b1e, wallColor: 0x6f4d37, requestedGift: null, orderTimer: 0, orderMaxTimer: 26, celebrateTimer: 0 },
      { id: 5, x: 895, y: 430, doorX: 848, doorY: 412, roofColor: 0x8f242c, wallColor: 0x74533f, requestedGift: null, orderTimer: 0, orderMaxTimer: 26, celebrateTimer: 0 },
      { id: 6, x: 705, y: 500, doorX: 705, doorY: 448, roofColor: 0x165b33, wallColor: 0x694936, requestedGift: null, orderTimer: 0, orderMaxTimer: 26, celebrateTimer: 0 },
    ];

    // Gift pickup stations around the West Depot + one roaming bonus spot on East bank
    this.pickups = [
      { id: this.nextId++, color: 'red', x: 130, y: 260, respawnTimer: 0 },
      { id: this.nextId++, color: 'green', x: 185, y: 260, respawnTimer: 0 },
      { id: this.nextId++, color: 'blue', x: 130, y: 380, respawnTimer: 0 },
      { id: this.nextId++, color: 'gold', x: 185, y: 380, respawnTimer: 0 },
      { id: this.nextId++, color: 'red', x: 645, y: 320, respawnTimer: 0 },
      { id: this.nextId++, color: 'gold', x: 775, y: 320, respawnTimer: 0 },
    ];

    this.assignNextOrders(2);
    this.emitHud();
  }

  private assignNextOrders(desiredCount: number): void {
    const active = this.cottages.filter((c) => c.requestedGift !== null);
    const available = this.cottages.filter((c) => c.requestedGift === null);
    Phaser.Utils.Array.Shuffle(available);

    while (active.length < desiredCount && available.length > 0) {
      const cottage = available.pop()!;
      const color = ALL_COLORS[Phaser.Math.Between(0, ALL_COLORS.length - 1)];
      const maxT = Math.max(18, 30 - this.deliveries * 0.55);
      cottage.requestedGift = color;
      cottage.orderTimer = maxT;
      cottage.orderMaxTimer = maxT;
      active.push(cottage);
    }
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing') return;

    // 1. Check nearby cottages for explicit delivery (including wrong-gift feedback!)
    for (const c of this.cottages) {
      if (!c.requestedGift) continue;
      if (Math.hypot(this.santaX - c.doorX, this.santaY - c.doorY) < 64) {
        const matchIdx = this.carrying.indexOf(c.requestedGift);
        if (matchIdx !== -1) {
          this.completeDelivery(c, matchIdx);
        } else if (this.carrying.length > 0 && this.wrongCooldown <= 0) {
          this.streak = 0;
          this.wrongCooldown = 0.9;
          audioManager.playWrongGift();
          this.showFeedback(`Wrong gift! Needs ${c.requestedGift.toUpperCase()}`, 'warn', 1.5);
          audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 30);
        } else if (this.carrying.length === 0) {
          this.showFeedback(`Pick up a ${c.requestedGift.toUpperCase()} gift first`, 'info', 1.3);
        }
        return;
      }
    }

    // 2. Otherwise check nearby gift pickup
    for (const p of this.pickups) {
      if (p.respawnTimer > 0) continue;
      if (Math.hypot(this.santaX - p.x, this.santaY - p.y) < 54) {
        this.tryPickup(p);
        return;
      }
    }
  }

  private tryPickup(p: GiftPickup): void {
    if (this.carrying.length >= 2) {
      // Gently replace oldest only if user hasn't got that color? No, simply keep max 2.
      return;
    }
    this.carrying.push(p.color);
    p.respawnTimer = 2.6;
    this.spawnSparkles(p.x, p.y, 9, GIFT_HEX[p.color]);
    audioManager.playGiftPickup();
    audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 10);
    this.showFeedback(`Picked up ${p.color} gift (${this.carrying.length}/2)`, 'info', 1.0);
  }

  private completeDelivery(c: Cottage, carryingIdx: number): void {
    this.carrying.splice(carryingIdx, 1);
    const giftColor = c.requestedGift!;
    c.requestedGift = null;
    c.celebrateTimer = 1.1;

    this.deliveries += 1;
    this.giftsDelivered += 1;
    this.streak += 1;
    if (this.streak > this.bestStreak) this.bestStreak = this.streak;

    const mult = Math.min(4, 1 + (this.streak - 1) * 0.5);
    const earned = Math.round(120 * mult);
    this.score += earned;
    this.timeRemaining = Math.min(99, this.timeRemaining + 4);

    this.spawnSparkles(c.doorX, c.doorY - 24, 18, GIFT_HEX[giftColor]);
    this.spawnSparkles(c.x, c.y, 12, 0xf4c152);
    audioManager.playDeliverySuccess(this.streak);
    audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 22);
    this.showFeedback(
      `Delivered! +${earned} pts · +4s${this.streak > 1 ? ` · ×${mult.toFixed(1)}` : ''}`,
      'good',
      1.6,
    );

    const targetOrders = Math.min(4, 2 + Math.floor(this.deliveries / 4));
    this.assignNextOrders(targetOrders);
  }

  private spawnPowerUp(): void {
    if (this.powerUps.length >= 2) return;
    const spots = [
      { x: 380, y: 320 },
      { x: 635, y: 245 },
      { x: 635, y: 400 },
      { x: 375, y: 425 },
      { x: 775, y: 230 },
    ];
    const spot = spots[Phaser.Math.Between(0, spots.length - 1)];
    const pool: DeliveryPowerUpKind[] = [
      'speed-boost',
      'time-extension',
      'present-magnet',
      'route-hint',
    ];
    this.powerUps.push({
      id: this.nextId++,
      kind: pool[Phaser.Math.Between(0, pool.length - 1)],
      x: spot.x,
      y: spot.y,
      life: 14,
    });
  }

  private spawnSparkles(x: number, y: number, count: number, color: number): void {
    const cap = this.quality === 'low' ? Math.max(3, Math.floor(count * 0.5)) : count;
    for (let i = 0; i < cap; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 115;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.3,
        size: 3 + Math.random() * 4.5,
        color,
      });
    }
  }

  private moveWithVillageBounds(nx: number, ny: number): { x: number; y: number } {
    let x = Phaser.Math.Clamp(nx, 44, WORLD_W - 44);
    let y = Phaser.Math.Clamp(ny, 68, WORLD_H - 44);

    // Block crossing frozen creek EXCEPT over the wide wooden arched bridge
    const inBridgeY = y >= BRIDGE_TOP + 6 && y <= BRIDGE_BOTTOM - 6;
    if (!inBridgeY) {
      if (x > CREEK_X - CREEK_HALF_W - 18 && x < CREEK_X) {
        x = CREEK_X - CREEK_HALF_W - 18;
      } else if (x >= CREEK_X && x < CREEK_X + CREEK_HALF_W + 18) {
        x = CREEK_X + CREEK_HALF_W + 18;
      }
    }

    // Light collision around cottage main footprints so Santa stays on lanes
    for (const c of this.cottages) {
      const hw = 48;
      const hh = 34;
      const dx = x - c.x;
      const dy = y - c.y;
      if (Math.abs(dx) < hw + 14 && Math.abs(dy) < hh + 12) {
        if (Math.abs(dx) / (hw + 14) > Math.abs(dy) / (hh + 12)) {
          x = c.x + Math.sign(dx || 1) * (hw + 14);
        } else {
          y = c.y + Math.sign(dy || 1) * (hh + 12);
        }
      }
    }

    return { x, y };
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs * 0.001);
    this.elapsed += dt;

    if (this.phase !== 'paused') {
      for (const fl of this.snowFlakes) {
        fl.x += fl.vx * dt;
        fl.y += fl.vy * dt;
        if (fl.y > WORLD_H) {
          fl.y = -4;
          fl.x = Math.random() * WORLD_W;
        }
        if (fl.x < 0) fl.x = WORLD_W;
        if (fl.x > WORLD_W) fl.x = 0;
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) this.particles.splice(i, 1);
        else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
      }
    }

    if (this.phase === 'playing') {
      this.updateShift(dt, deltaMs);
    }

    this.renderVillage();
  }

  private updateShift(dt: number, deltaMs: number): void {
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.finishShift();
      return;
    }

    if (this.wrongCooldown > 0) this.wrongCooldown -= dt;
    if (this.feedbackTimer > 0) {
      this.feedbackTimer -= dt;
      if (this.feedbackTimer <= 0) this.feedbackText = null;
    }

    // Power-up timers
    for (const k of Object.keys(this.activePowerUps) as DeliveryPowerUpKind[]) {
      const rem = (this.activePowerUps[k] ?? 0) - deltaMs;
      if (rem <= 0) delete this.activePowerUps[k];
      else this.activePowerUps[k] = rem;
    }

    // Movement
    let mx = this.joyX;
    let my = this.joyY;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) mx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) mx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) my -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) my += 1;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const boostActive = (this.activePowerUps['speed-boost'] ?? 0) > 0;
    const speed = boostActive ? 310 : 230;
    if (Math.hypot(mx, my) > 0.08) {
      this.santaWalkPhase += dt * 11;
      if (Math.abs(mx) > 0.1) this.santaFacingX = mx > 0 ? 1 : -1;
      const moved = this.moveWithVillageBounds(
        this.santaX + mx * speed * dt,
        this.santaY + my * speed * dt,
      );
      this.santaX = moved.x;
      this.santaY = moved.y;
    }

    // Pickups respawn + auto pickup + magnet
    const magnetOn = (this.activePowerUps['present-magnet'] ?? 0) > 0;
    for (const p of this.pickups) {
      if (p.respawnTimer > 0) {
        p.respawnTimer = Math.max(0, p.respawnTimer - dt);
        continue;
      }
      const d = Math.hypot(this.santaX - p.x, this.santaY - p.y);
      const catchR = magnetOn ? 115 : 34;
      if (d < catchR && this.carrying.length < 2) {
        // Prefer picking up a color actually requested right now if magnet pulls
        this.tryPickup(p);
      }
    }

    // Power-up spawning & collection
    this.powerUpTimer -= dt;
    if (this.powerUpTimer <= 0) {
      this.spawnPowerUp();
      this.powerUpTimer = 8 + Math.random() * 4;
    }
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      pu.life -= dt;
      if (Math.hypot(this.santaX - pu.x, this.santaY - pu.y) < 34) {
        if (pu.kind === 'time-extension') {
          this.timeRemaining = Math.min(99, this.timeRemaining + 12);
          this.showFeedback('+12 seconds added!', 'good', 1.5);
        } else {
          this.activePowerUps[pu.kind] = POWERUP_DURATIONS[pu.kind];
          const label =
            pu.kind === 'speed-boost'
              ? 'Speed Boost!'
              : pu.kind === 'present-magnet'
                ? 'Present Magnet!'
                : 'Route Hint Active!';
          this.showFeedback(label, 'good', 1.4);
        }
        this.score += 30;
        this.spawnSparkles(pu.x, pu.y, 12, this.getPowerUpColor(pu.kind));
        audioManager.playPowerUp();
        audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 16);
        this.powerUps.splice(i, 1);
        continue;
      }
      if (pu.life <= 0) this.powerUps.splice(i, 1);
    }

    // Cottage orders & seamless auto-delivery on doormat
    for (const c of this.cottages) {
      if (c.celebrateTimer > 0) c.celebrateTimer = Math.max(0, c.celebrateTimer - dt);
      if (!c.requestedGift) continue;

      c.orderTimer -= dt;
      if (c.orderTimer <= 0) {
        // Expired order gently rotates to keep village fresh (breaks streak)
        this.streak = 0;
        c.requestedGift = null;
        this.showFeedback('Order expired · new request posted', 'warn', 1.2);
        this.assignNextOrders(Math.min(4, 2 + Math.floor(this.deliveries / 4)));
        continue;
      }

      if (Math.hypot(this.santaX - c.doorX, this.santaY - c.doorY) < 42) {
        const matchIdx = this.carrying.indexOf(c.requestedGift);
        if (matchIdx !== -1) {
          this.completeDelivery(c, matchIdx);
        }
      }
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private finishShift(): void {
    this.phase = 'gameover';
    audioManager.playPuzzleWin();
    const finalScore = Math.floor(this.score);
    const presentsEarned = Math.max(5, this.deliveries * 6 + Math.floor(finalScore / 220));

    this.emitHud();
    this.callbacks.onGameOver({
      sessionId: this.sessionId,
      score: finalScore,
      deliveries: this.deliveries,
      giftsDelivered: this.giftsDelivered,
      bestStreak: this.bestStreak,
      presentsEarned,
      bestScore: Math.max(this.bestScoreSnapshot, finalScore),
      isNewBest: finalScore > this.bestScoreSnapshot,
      newlyUnlockedAchievements: [],
    });
  }

  private emitHud(): void {
    const active: ActiveDeliveryPowerUp[] = (
      Object.keys(this.activePowerUps) as DeliveryPowerUpKind[]
    )
      .filter((k) => (this.activePowerUps[k] ?? 0) > 0)
      .map((k) => ({
        kind: k,
        remainingMs: Math.max(0, this.activePowerUps[k] ?? 0),
        durationMs: POWERUP_DURATIONS[k],
      }));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      deliveries: this.deliveries,
      giftsDelivered: this.giftsDelivered,
      streak: this.streak,
      timeRemaining: Math.ceil(this.timeRemaining),
      bestScore: Math.max(this.bestScoreSnapshot, Math.floor(this.score)),
      carrying: [...this.carrying],
      activePowerUps: active,
      feedbackText: this.feedbackText,
      feedbackTone: this.feedbackTone,
    });
  }

  private getPowerUpColor(kind: DeliveryPowerUpKind): number {
    switch (kind) {
      case 'speed-boost':
        return 0x4ade80;
      case 'time-extension':
        return 0x38bdf8;
      case 'present-magnet':
        return 0xf472b6;
      case 'route-hint':
        return 0xf4c152;
    }
  }

  private getRouteHintTarget(): { x: number; y: number } | null {
    // Prefer matching cottage for currently carried gift
    const matching = this.cottages.filter(
      (c) => c.requestedGift !== null && this.carrying.includes(c.requestedGift),
    );
    if (matching.length > 0) {
      matching.sort(
        (a, b) =>
          Math.hypot(a.doorX - this.santaX, a.doorY - this.santaY) -
          Math.hypot(b.doorX - this.santaX, b.doorY - this.santaY),
      );
      return { x: matching[0].doorX, y: matching[0].doorY };
    }
    // Otherwise guide to a needed gift pickup
    const neededColors = new Set(
      this.cottages.filter((c) => c.requestedGift !== null).map((c) => c.requestedGift!),
    );
    const pickup = this.pickups.find((p) => p.respawnTimer <= 0 && neededColors.has(p.color));
    return pickup ? { x: pickup.x, y: pickup.y } : null;
  }

  private renderVillage(): void {
    const g = this.gfx;
    if (!g) return;
    g.clear();
    g.setPosition(this.offsetX, this.offsetY);
    g.setScale(this.scaleFactor);

    // Snow-blanketed ground frame
    g.fillStyle(0x0b1c30, 1);
    g.fillRoundedRect(-10, -10, WORLD_W + 20, WORLD_H + 20, 26);
    g.fillGradientStyle(0xd8e8f6, 0xe8f3fc, 0xcbe0f2, 0xdbeaf7, 1);
    g.fillRoundedRect(12, 12, WORLD_W - 24, WORLD_H - 24, 18);

    // Winding snowy cobblestone roads
    g.lineStyle(58, 0xb6c8da, 0.72);
    g.beginPath();
    g.moveTo(155, 320);
    g.lineTo(870, 320);
    g.strokePath();
    g.beginPath();
    g.moveTo(295, 196);
    g.lineTo(295, 452);
    g.strokePath();
    g.beginPath();
    g.moveTo(705, 196);
    g.lineTo(705, 452);
    g.strokePath();
    g.lineStyle(46, 0xdbe7f2, 0.9);
    g.beginPath();
    g.moveTo(155, 320);
    g.lineTo(870, 320);
    g.strokePath();
    g.beginPath();
    g.moveTo(295, 196);
    g.lineTo(295, 452);
    g.strokePath();
    g.beginPath();
    g.moveTo(705, 196);
    g.lineTo(705, 452);
    g.strokePath();

    // Frozen Creek (North to South through center)
    g.fillStyle(0x5bb5e8, 0.85);
    g.fillRect(CREEK_X - CREEK_HALF_W, 12, CREEK_HALF_W * 2, WORLD_H - 24);
    g.lineStyle(4, 0xe0f2fe, 0.95);
    g.lineBetween(CREEK_X - CREEK_HALF_W, 12, CREEK_X - CREEK_HALF_W, WORLD_H - 12);
    g.lineBetween(CREEK_X + CREEK_HALF_W, 12, CREEK_X + CREEK_HALF_W, WORLD_H - 12);
    // Shimmering ice cracks
    g.lineStyle(2, 0xbae6fd, 0.75);
    g.lineBetween(CREEK_X - 18, 90, CREEK_X + 12, 130);
    g.lineBetween(CREEK_X + 16, 190, CREEK_X - 12, 225);
    g.lineBetween(CREEK_X - 14, 430, CREEK_X + 18, 470);
    g.lineBetween(CREEK_X + 12, 540, CREEK_X - 16, 580);

    // Wide wooden arched footbridge
    g.fillStyle(0x7a4f2d, 1);
    g.fillRoundedRect(CREEK_X - CREEK_HALF_W - 20, BRIDGE_TOP, (CREEK_HALF_W + 20) * 2, BRIDGE_BOTTOM - BRIDGE_TOP, 8);
    g.lineStyle(3, 0x4d2f18, 1);
    for (let px = CREEK_X - CREEK_HALF_W - 10; px <= CREEK_X + CREEK_HALF_W + 10; px += 14) {
      g.lineBetween(px, BRIDGE_TOP + 6, px, BRIDGE_BOTTOM - 6);
    }
    // Bridge handrails with snow dusting
    g.fillStyle(0x5c371c, 1);
    g.fillRect(CREEK_X - CREEK_HALF_W - 22, BRIDGE_TOP - 6, (CREEK_HALF_W + 22) * 2, 10);
    g.fillRect(CREEK_X - CREEK_HALF_W - 22, BRIDGE_BOTTOM - 4, (CREEK_HALF_W + 22) * 2, 10);
    g.fillStyle(0xf8fafc, 0.9);
    g.fillRect(CREEK_X - CREEK_HALF_W - 20, BRIDGE_TOP - 8, (CREEK_HALF_W + 20) * 2, 4);
    g.fillRect(CREEK_X - CREEK_HALF_W - 20, BRIDGE_BOTTOM - 6, (CREEK_HALF_W + 20) * 2, 4);

    // Depot workshop signpad on West side
    g.fillStyle(0x0e5a3e, 0.22);
    g.fillRoundedRect(88, 224, 138, 192, 18);
    g.lineStyle(2.5, 0x0e5a3e, 0.55);
    g.strokeRoundedRect(88, 224, 138, 192, 18);

    // Warm street lamp glow pools
    for (const l of LAMPS) {
      g.fillStyle(0xf4c152, 0.22);
      g.fillCircle(l.x, l.y, 34);
      g.fillStyle(0x273444, 1);
      g.fillRect(l.x - 2.5, l.y - 26, 5, 26);
      g.fillStyle(0xffe99a, 1);
      g.fillCircle(l.x, l.y - 26, 6);
    }

    // Route Hint golden trail
    if (this.phase === 'playing' && (this.activePowerUps['route-hint'] ?? 0) > 0) {
      const target = this.getRouteHintTarget();
      if (target) {
        g.lineStyle(4, 0xf4c152, 0.85);
        const steps = 10;
        for (let i = 0; i < steps; i++) {
          if (i % 2 === 1) continue;
          const t0 = i / steps;
          const t1 = (i + 0.7) / steps;
          g.beginPath();
          g.moveTo(this.santaX + (target.x - this.santaX) * t0, this.santaY + (target.y - this.santaY) * t0);
          g.lineTo(this.santaX + (target.x - this.santaX) * t1, this.santaY + (target.y - this.santaY) * t1);
          g.strokePath();
        }
      }
    }

    // Gift Pickups
    for (const p of this.pickups) {
      if (p.respawnTimer > 0) continue;
      const bob = Math.sin(this.elapsed * 4.5 + p.id) * 3;
      this.drawGiftIcon(g, p.x, p.y + bob, 26, p.color);
    }

    // Power-ups
    for (const pu of this.powerUps) {
      const bob = Math.sin(this.elapsed * 5 + pu.id) * 4;
      const col = this.getPowerUpColor(pu.kind);
      g.fillStyle(col, 0.28);
      g.fillCircle(pu.x, pu.y + bob, 23);
      g.fillStyle(0x0a1726, 0.9);
      g.fillCircle(pu.x, pu.y + bob, 14);
      g.lineStyle(3, col, 1);
      g.strokeCircle(pu.x, pu.y + bob, 14);
      g.fillStyle(col, 1);
      if (pu.kind === 'time-extension') {
        g.fillRect(pu.x - 6, pu.y + bob - 2, 12, 4);
        g.fillRect(pu.x - 2, pu.y + bob - 6, 4, 12);
      } else {
        g.fillCircle(pu.x, pu.y + bob, 5.5);
      }
    }

    // Depth-sorted trees, cottages & Santa
    type DrawItem = { y: number; draw: () => void };
    const queue: DrawItem[] = [];
    for (const t of TREES) queue.push({ y: t.y, draw: () => this.drawTree(g, t.x, t.y) });
    for (const c of this.cottages) queue.push({ y: c.y, draw: () => this.drawCottage(g, c) });
    queue.push({ y: this.santaY, draw: () => this.drawSanta(g) });
    queue.sort((a, b) => a.y - b.y);
    for (const item of queue) item.draw();

    // Order bubbles drawn cleanly above cottages so they are never occluded
    for (const c of this.cottages) {
      if (c.requestedGift) this.drawOrderBubble(g, c);
    }

    // Particles
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      g.fillStyle(p.color, a);
      g.fillCircle(p.x, p.y, p.size * a);
    }

    // Falling snow
    for (const fl of this.snowFlakes) {
      g.fillStyle(0xffffff, 0.6);
      g.fillCircle(fl.x, fl.y, fl.r);
    }
  }

  private drawTree(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    g.fillStyle(0x64748b, 0.3);
    g.fillEllipse(x, y + 10, 48, 16);
    g.fillStyle(0x5c3a21, 1);
    g.fillRect(x - 5, y - 6, 10, 16);
    g.fillStyle(0x0d5239, 1);
    g.fillTriangle(x - 28, y - 4, x + 28, y - 4, x, y - 50);
    g.fillStyle(0x167350, 1);
    g.fillTriangle(x - 20, y - 22, x + 20, y - 22, x, y - 64);
    g.fillStyle(0xf8fafc, 0.9);
    g.fillTriangle(x - 10, y - 46, x + 10, y - 46, x, y - 64);
    g.fillStyle(0xf4c152, 1);
    g.fillCircle(x, y - 66, 4.2);
  }

  private drawCottage(g: Phaser.GameObjects.Graphics, c: Cottage): void {
    // Doormat glow indicator
    if (c.requestedGift) {
      const glowColor = GIFT_HEX[c.requestedGift];
      const pulse = 0.3 + 0.25 * Math.sin(this.elapsed * 5);
      g.fillStyle(glowColor, pulse);
      g.fillCircle(c.doorX, c.doorY, 24);
      g.lineStyle(2.5, glowColor, 0.95);
      g.strokeCircle(c.doorX, c.doorY, 20);
    }

    // Shadow
    g.fillStyle(0x64748b, 0.32);
    g.fillRoundedRect(c.x - 46, c.y + 12, 96, 28, 10);

    // Walls
    g.fillStyle(c.wallColor, 1);
    g.fillRoundedRect(c.x - 42, c.y - 26, 84, 56, 6);

    // Pitched snowy roof
    g.fillStyle(c.roofColor, 1);
    g.fillTriangle(c.x - 52, c.y - 22, c.x + 52, c.y - 22, c.x, c.y - 68);
    g.fillStyle(0xf8fafc, 0.95);
    g.fillTriangle(c.x - 46, c.y - 28, c.x + 46, c.y - 28, c.x, c.y - 68);

    // Door & glowing windows
    g.fillStyle(0x4b2f1c, 1);
    g.fillRoundedRect(c.x - 10, c.y + 4, 20, 26, 4);
    g.fillStyle(0xf4c152, 0.95);
    g.fillRect(c.x - 32, c.y - 10, 16, 16);
    g.fillRect(c.x + 16, c.y - 10, 16, 16);

    if (c.celebrateTimer > 0) {
      g.fillStyle(0xfde047, c.celebrateTimer * 0.45);
      g.fillCircle(c.x, c.y - 10, 48);
    }
  }

  private drawOrderBubble(g: Phaser.GameObjects.Graphics, c: Cottage): void {
    const color = c.requestedGift!;
    const bob = Math.sin(this.elapsed * 4 + c.id) * 3;
    const bx = c.x;
    const by = c.y - 84 + bob;
    const ratio = Phaser.Math.Clamp(c.orderTimer / c.orderMaxTimer, 0, 1);

    g.fillStyle(0x0a1726, 0.92);
    g.fillRoundedRect(bx - 28, by - 24, 56, 48, 12);
    g.lineStyle(2.5, GIFT_HEX[color], 1);
    g.strokeRoundedRect(bx - 28, by - 24, 56, 48, 12);

    this.drawGiftIcon(g, bx, by - 3, 22, color);

    // Subtle remaining order time bar
    g.fillStyle(0x334155, 1);
    g.fillRect(bx - 19, by + 15, 38, 4);
    g.fillStyle(ratio < 0.3 ? 0xef4444 : 0xf4c152, 1);
    g.fillRect(bx - 19, by + 15, 38 * ratio, 4);
  }

  private drawGiftIcon(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    size: number,
    color: GiftColor,
  ): void {
    const hex = GIFT_HEX[color];
    g.fillStyle(hex, 0.25);
    g.fillCircle(x, y, size * 0.72);
    g.fillStyle(hex, 1);
    g.fillRoundedRect(x - size * 0.5, y - size * 0.5, size, size, 4);
    g.fillStyle(0xf8fafc, 0.95);
    g.fillRect(x - size * 0.12, y - size * 0.5, size * 0.24, size);
    g.fillRect(x - size * 0.5, y - size * 0.12, size, size * 0.24);
    // Colorblind-friendly distinct top glyph
    g.fillStyle(0x0a1726, 0.85);
    if (color === 'red') g.fillCircle(x, y, size * 0.17);
    else if (color === 'green')
      g.fillTriangle(x, y - size * 0.24, x - size * 0.22, y + size * 0.16, x + size * 0.22, y + size * 0.16);
    else if (color === 'blue') g.fillRect(x - size * 0.16, y - size * 0.16, size * 0.32, size * 0.32);
    else g.fillCircle(x, y, size * 0.2);
  }

  private drawSanta(g: Phaser.GameObjects.Graphics): void {
    const bob = Math.abs(Math.sin(this.santaWalkPhase)) * 3.5;
    const x = this.santaX;
    const y = this.santaY - bob;

    // Shadow
    g.fillStyle(0x0f172a, 0.32);
    g.fillEllipse(x, this.santaY + 14, 38, 14);

    // Gift sack on back
    g.fillStyle(0x7c4a24, 1);
    g.fillCircle(x - this.santaFacingX * 13, y - 4, 13);

    // Red coat
    g.fillStyle(0xc82832, 1);
    g.fillRoundedRect(x - 16, y - 16, 32, 29, 12);
    g.fillStyle(0xf8fafc, 1);
    g.fillRect(x - 16, y + 6, 32, 5);
    g.fillStyle(0x1e293b, 1);
    g.fillRect(x - 16, y - 2, 32, 5);
    g.fillStyle(0xf4c152, 1);
    g.fillRect(x - 4, y - 3, 8, 7);

    const outfit = getEquippedCosmeticColors(saveManager.getProgress());

    // Equipped scarf at collar
    g.fillStyle(outfit.scarfColor, 1);
    g.fillRoundedRect(x - 13, y - 16, 26, 6, 3);
    g.fillStyle(outfit.scarfAccent, 1);
    g.fillRect(x - 9, y - 14, 18, 1.8);

    // Head & beard
    g.fillStyle(0xfcd5b5, 1);
    g.fillCircle(x, y - 22, 11);
    g.fillStyle(0xf8fafc, 1);
    g.fillEllipse(x, y - 16, 22, 11);

    // Equipped hat
    g.fillStyle(outfit.hatColor, 1);
    g.fillTriangle(x - 12, y - 28, x + 12, y - 28, x - 5, y - 42);
    g.fillStyle(outfit.hatAccent, 1);
    g.fillRoundedRect(x - 13, y - 30, 26, 5, 2.5);
    g.fillCircle(x - 6, y - 42, 4);

    // Show carried gifts floating neatly above Santa
    this.carrying.forEach((color, idx) => {
      const gx = x + (this.carrying.length === 1 ? 0 : idx === 0 ? -12 : 12);
      this.drawGiftIcon(g, gx, y - 54, 16, color);
    });
  }
}
