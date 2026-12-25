import Phaser from 'phaser';
import { audioManager } from '@/src/core/audio-manager';
import { saveManager } from '@/src/core/save-manager';
import { SCENE_KEYS } from '@/src/game-config';
import { getEquippedCosmeticColors } from '@/src/systems/achievements';
import type {
  ActivePowerUpState,
  CollectibleKind,
  ObstacleKind,
  PowerUpKind,
  RunnerAction,
  RunnerEndSummary,
  RunnerHudSnapshot,
  RunnerPhase,
} from '@/src/games/santa-run/types';
import type { GraphicsQuality } from '@/src/types/game';

interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: number; // 0, 1, 2
  z: number; // 1.0 = horizon, 0.0 = player line
  hit: boolean;
  smashed: boolean;
}

interface CollectibleEntity {
  id: number;
  kind: CollectibleKind;
  lane: number; // float for smooth magnet pull
  z: number;
  heightOffset: number; // 0 = ground, >0 = aerial arc
  collected: boolean;
  spinOffset: number;
}

interface PowerUpEntity {
  id: number;
  kind: PowerUpKind;
  lane: number;
  z: number;
  collected: boolean;
}

interface PropEntity {
  side: -1 | 1;
  kind: 'tree' | 'house' | 'lamp' | 'fence';
  z: number;
  variant: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

interface SnowDot {
  x: number;
  y: number;
  speedY: number;
  speedX: number;
  radius: number;
  alpha: number;
}

export interface SantaRunCallbacks {
  onHudUpdate: (snapshot: RunnerHudSnapshot) => void;
  onGameOver: (summary: RunnerEndSummary) => void;
  onPauseToggle: (paused: boolean) => void;
}

const POWERUP_DURATIONS: Record<PowerUpKind, number> = {
  magnet: 8000,
  shield: 12000,
  'speed-boost': 5500,
  'double-presents': 10000,
};

const MILESTONE_DISTANCES = [100, 250, 500, 750, 1000, 1500, 2000, 3000];

export class SantaRunScene extends Phaser.Scene {
  private readonly callbacks: SantaRunCallbacks;
  private gfx: Phaser.GameObjects.Graphics | null = null;

  private phase: RunnerPhase = 'ready';
  private nextEntityId = 1;
  private sessionId = '';

  // Player state
  private targetLane = 1;
  private playerLane = 1;
  private jumpHeight = 0; // 0 = ground, max ~1.25
  private jumpVelocity = 0;
  private slideTimer = 0; // ms remaining
  private invulnTimer = 0; // brief grace after shield break
  private runCycle = 0;
  private leanAngle = 0;
  private crashShake = 0;
  private hitFlash = 0;

  // World & progression state
  private speed = 0.36; // world z units per second
  private distance = 0;
  private score = 0;
  private presentsCollected = 0;
  private milestoneBonusPresents = 0;
  private nextMilestoneIndex = 0;
  private milestoneText: string | null = null;
  private milestoneTimer = 0;
  private bestScoreSnapshot = 0;
  private roadScroll = 0;
  private spawnTimer = 0;
  private patternCount = 0;
  private hudEmitTimer = 0;
  private elapsed = 0;

  // Entities
  private obstacles: ObstacleEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private powerUps: PowerUpEntity[] = [];
  private props: PropEntity[] = [];
  private particles: BurstParticle[] = [];
  private snowDots: SnowDot[] = [];
  private stars: Array<{ nx: number; ny: number; r: number; phase: number }> = [];

  // Active power-ups map
  private activePowerUps: Partial<Record<PowerUpKind, number>> = {};

  // Input helpers
  private swipeStartX = 0;
  private swipeStartY = 0;
  private pointerDown = false;
  private queuedJump = false;

  // Cached layout geometry
  private viewW = 1280;
  private viewH = 720;
  private horizonY = 230;
  private playerY = 620;
  private roadHalfTop = 44;
  private roadHalfBottom = 260;
  private quality: GraphicsQuality = 'high';

  private readonly onResizeBound: () => void;
  private readonly onPointerDownBound: (p: Phaser.Input.Pointer) => void;
  private readonly onPointerMoveBound: (p: Phaser.Input.Pointer) => void;
  private readonly onPointerUpBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: SantaRunCallbacks) {
    super({ key: SCENE_KEYS.SANTA_RUN });
    this.callbacks = callbacks;

    this.onResizeBound = () => this.computeLayout();
    this.onPointerDownBound = (p: Phaser.Input.Pointer) => {
      if (this.phase === 'ready') {
        return;
      }
      if (this.phase !== 'playing') return;
      this.pointerDown = true;
      this.swipeStartX = p.x;
      this.swipeStartY = p.y;
    };
    this.onPointerMoveBound = (p: Phaser.Input.Pointer) => {
      if (!this.pointerDown || this.phase !== 'playing') return;
      const dx = p.x - this.swipeStartX;
      const dy = p.y - this.swipeStartY;
      const threshold = 28;
      if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
        this.pointerDown = false;
        if (Math.abs(dx) > Math.abs(dy)) {
          this.handleAction(dx > 0 ? 'right' : 'left');
        } else {
          this.handleAction(dy < 0 ? 'jump' : 'slide');
        }
      }
    };
    this.onPointerUpBound = () => {
      this.pointerDown = false;
    };
    this.onKeyDownBound = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (this.phase === 'playing') {
          this.setPaused(true);
        } else if (this.phase === 'paused') {
          this.setPaused(false);
        }
        return;
      }

      if (this.phase === 'ready' && (code === 'Space' || code === 'Enter' || code === 'ArrowUp')) {
        this.startRun();
        return;
      }

      if (this.phase === 'gameover' && (code === 'Space' || code === 'Enter')) {
        this.restartRun();
        return;
      }

      if (this.phase !== 'playing') return;

      if (code === 'ArrowLeft' || code === 'KeyA') this.handleAction('left');
      else if (code === 'ArrowRight' || code === 'KeyD') this.handleAction('right');
      else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') this.handleAction('jump');
      else if (code === 'ArrowDown' || code === 'KeyS') this.handleAction('slide');
    };
  }

  create(): void {
    this.quality = saveManager.getSettings().graphicsQuality;
    this.gfx = this.add.graphics();
    this.computeLayout();
    this.initScenery();
    this.resetWorld('ready');

    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResizeBound);
    this.input.on('pointerdown', this.onPointerDownBound);
    this.input.on('pointermove', this.onPointerMoveBound);
    this.input.on('pointerup', this.onPointerUpBound);
    window.addEventListener('keydown', this.onKeyDownBound);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cleanup();
    });
  }

  private cleanup(): void {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.onResizeBound);
    this.input.off('pointerdown', this.onPointerDownBound);
    this.input.off('pointermove', this.onPointerMoveBound);
    this.input.off('pointerup', this.onPointerUpBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.gfx?.destroy();
    this.gfx = null;
  }

  private computeLayout(): void {
    this.viewW = Math.max(320, this.scale.width || 1280);
    this.viewH = Math.max(420, this.scale.height || 720);
    const isPortrait = this.viewH > this.viewW;

    this.horizonY = isPortrait ? this.viewH * 0.30 : this.viewH * 0.31;
    this.playerY = isPortrait ? this.viewH * 0.77 : this.viewH * 0.84;
    this.roadHalfTop = Math.max(30, Math.min(62, this.viewW * 0.055));
    this.roadHalfBottom = isPortrait
      ? Math.min(this.viewW * 0.44, 240)
      : Math.min(this.viewW * 0.31, 330);
  }

  private initScenery(): void {
    this.stars = Array.from({ length: 48 }, () => ({
      nx: Math.random(),
      ny: Math.random() * 0.28,
      r: 0.9 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
    }));

    this.initSnow();
    this.seedInitialProps();
  }

  private initSnow(): void {
    const count = this.quality === 'high' ? 68 : this.quality === 'medium' ? 38 : 16;
    this.snowDots = Array.from({ length: count }, () => ({
      x: Math.random() * this.viewW,
      y: Math.random() * this.viewH,
      speedY: 36 + Math.random() * 72,
      speedX: -18 + Math.random() * 34,
      radius: 1.2 + Math.random() * 2.5,
      alpha: 0.35 + Math.random() * 0.55,
    }));
  }

  private seedInitialProps(): void {
    this.props = [];
    for (let i = 0; i < 12; i++) {
      const z = i / 12;
      for (const side of [-1, 1] as const) {
        const mod = (i + (side === 1 ? 1 : 0)) % 4;
        const kind: PropEntity['kind'] =
          mod === 0 ? 'lamp' : mod === 1 ? 'tree' : mod === 2 ? 'house' : 'fence';
        this.props.push({ side, kind, z, variant: i % 3 });
      }
    }
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    this.initSnow();
  }

  public startRun(): void {
    if (this.phase === 'playing') return;
    audioManager.unlock();
    audioManager.playEnterVillage();
    this.resetWorld('playing');
    this.emitHud();
  }

  public restartRun(): void {
    audioManager.unlock();
    audioManager.playEnterVillage();
    this.resetWorld('playing');
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'playing' && paused) {
      this.phase = 'paused';
      audioManager.playClick();
      this.callbacks.onPauseToggle(true);
      this.emitHud();
    } else if (this.phase === 'paused' && !paused) {
      this.phase = 'playing';
      audioManager.playClick();
      this.callbacks.onPauseToggle(false);
      this.emitHud();
    }
  }

  public handleAction(action: RunnerAction): void {
    if (this.phase !== 'playing') return;
    const hapticsOn = saveManager.getSettings().vibrationEnabled;

    if (action === 'left') {
      if (this.targetLane > 0) {
        this.targetLane -= 1;
        this.leanAngle = -0.22;
        audioManager.playLaneSwitch();
        audioManager.triggerHaptic(hapticsOn, 8);
      }
    } else if (action === 'right') {
      if (this.targetLane < 2) {
        this.targetLane += 1;
        this.leanAngle = 0.22;
        audioManager.playLaneSwitch();
        audioManager.triggerHaptic(hapticsOn, 8);
      }
    } else if (action === 'jump') {
      if (this.jumpHeight <= 0.04) {
        this.jumpVelocity = 4.65;
        this.slideTimer = 0;
        this.spawnSnowBurst(this.getPlayerScreenX(), this.playerY, 7, 0xf8fafc);
        audioManager.playJump();
        audioManager.triggerHaptic(hapticsOn, 10);
      } else {
        this.queuedJump = true;
      }
    } else if (action === 'slide') {
      if (this.jumpHeight > 0.15) {
        // Fast drop from mid-air into slide!
        this.jumpVelocity = -7.2;
      }
      this.slideTimer = 640;
      this.spawnSnowBurst(this.getPlayerScreenX(), this.playerY, 6, 0xe2f1fb);
      audioManager.playSlide();
      audioManager.triggerHaptic(hapticsOn, 10);
    }
  }

  private resetWorld(nextPhase: RunnerPhase): void {
    this.phase = nextPhase;
    this.sessionId = `santa-run-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    this.targetLane = 1;
    this.playerLane = 1;
    this.jumpHeight = 0;
    this.jumpVelocity = 0;
    this.slideTimer = 0;
    this.invulnTimer = 0;
    this.leanAngle = 0;
    this.crashShake = 0;
    this.hitFlash = 0;
    this.queuedJump = false;

    this.speed = 0.36;
    this.distance = 0;
    this.score = 0;
    this.presentsCollected = 0;
    this.milestoneBonusPresents = 0;
    this.nextMilestoneIndex = 0;
    this.milestoneText = null;
    this.milestoneTimer = 0;
    this.bestScoreSnapshot = saveManager.getProgress().games['santa-run'].bestScore;
    this.roadScroll = 0;
    this.spawnTimer = 0.55;
    this.patternCount = 0;
    this.hudEmitTimer = 0;

    this.obstacles = [];
    this.collectibles = [];
    this.powerUps = [];
    this.particles = [];
    this.activePowerUps = {};

    // Seed welcoming opening row of presents on center lane
    for (let i = 0; i < 4; i++) {
      this.collectibles.push({
        id: this.nextEntityId++,
        kind: i === 3 ? 'golden-present' : 'present',
        lane: 1,
        z: 0.48 + i * 0.095,
        heightOffset: 0,
        collected: false,
        spinOffset: i * 0.7,
      });
    }

    this.emitHud();
  }

  /** Perspective projection: z = 1 (horizon) -> z = 0 (foreground player line) */
  private project(laneX: number, z: number): { x: number; y: number; scale: number } {
    const clampedZ = Phaser.Math.Clamp(z, -0.22, 1.05);
    const p = Math.pow(Math.max(0.01, 1 - clampedZ), 1.85);
    const y = this.horizonY + (this.playerY - this.horizonY) * p;
    const roadHalf = this.roadHalfTop + (this.roadHalfBottom - this.roadHalfTop) * p;
    // laneX: -1 = left lane center, 0 = middle, +1 = right lane center
    const x = this.viewW * 0.5 + laneX * (roadHalf * 0.64);
    const scale = 0.16 + 0.84 * p;
    return { x, y, scale };
  }

  private getPlayerScreenX(): number {
    return this.project(this.playerLane - 1, 0).x;
  }

  private emitHud(): void {
    const active: ActivePowerUpState[] = (Object.keys(this.activePowerUps) as PowerUpKind[])
      .filter((k) => (this.activePowerUps[k] ?? 0) > 0)
      .map((k) => ({
        kind: k,
        remainingMs: Math.max(0, this.activePowerUps[k] ?? 0),
        durationMs: POWERUP_DURATIONS[k],
      }));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      presents: this.presentsCollected + this.milestoneBonusPresents,
      bestScore: Math.max(this.bestScoreSnapshot, Math.floor(this.score)),
      speedPercent: Math.round(((this.speed - 0.36) / 0.42) * 100),
      activePowerUps: active,
      milestoneText: this.milestoneText,
    });
  }

  private spawnPattern(): void {
    this.patternCount += 1;
    const difficulty = Math.min(1, this.distance / 1200);
    const openLane = Phaser.Math.Between(0, 2);

    // Choose how many obstacles: 1 early, sometimes 2 as distance climbs
    const twoLaneChance = 0.28 + difficulty * 0.44;
    const useTwo = this.patternCount > 2 && Math.random() < twoLaneChance;

    const lanesToBlock: number[] = [];
    const candidates = [0, 1, 2].filter((l) => l !== openLane);
    Phaser.Utils.Array.Shuffle(candidates);
    lanesToBlock.push(candidates[0]);
    if (useTwo) {
      lanesToBlock.push(candidates[1]);
    }

    const groundKinds: ObstacleKind[] = ['snowman', 'log', 'crate', 'ice-block', 'snowdrift'];

    for (const lane of lanesToBlock) {
      const pickArch = this.patternCount >= 2 && Math.random() < 0.24 + difficulty * 0.1;
      const kind: ObstacleKind = pickArch
        ? 'arch'
        : groundKinds[Phaser.Math.Between(0, groundKinds.length - 1)];
      this.obstacles.push({
        id: this.nextEntityId++,
        kind,
        lane,
        z: 1.0,
        hit: false,
        smashed: false,
      });

      // Optionally place rewarding aerial star or present above a jumpable log/crate
      if (!pickArch && (kind === 'log' || kind === 'snowdrift') && Math.random() < 0.48) {
        this.collectibles.push({
          id: this.nextEntityId++,
          kind: Math.random() < 0.28 ? 'star' : 'golden-present',
          lane,
          z: 1.0,
          heightOffset: 0.58,
          collected: false,
          spinOffset: Math.random() * 6,
        });
      }
    }

    // Place a friendly guiding line of presents in the open lane
    if (Math.random() < 0.78) {
      const count = Phaser.Math.Between(2, 4);
      for (let i = 0; i < count; i++) {
        const z = 0.96 + i * 0.055;
        this.collectibles.push({
          id: this.nextEntityId++,
          kind: i === count - 1 && Math.random() < 0.35 ? 'golden-present' : 'present',
          lane: openLane,
          z: Math.min(1.04, z),
          heightOffset: 0,
          collected: false,
          spinOffset: i * 0.5,
        });
      }
    }

    // Periodically spawn a power-up in the open lane
    if (this.patternCount % 5 === 0 || (this.patternCount > 3 && Math.random() < 0.16)) {
      const pool: PowerUpKind[] = ['magnet', 'shield', 'speed-boost', 'double-presents'];
      const kind = pool[Phaser.Math.Between(0, pool.length - 1)];
      this.powerUps.push({
        id: this.nextEntityId++,
        kind,
        lane: openLane,
        z: 0.92,
        collected: false,
      });
    }
  }

  private spawnSnowBurst(x: number, y: number, count: number, color: number): void {
    const cap = this.quality === 'low' ? Math.max(3, Math.floor(count * 0.5)) : count;
    for (let i = 0; i < cap; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 45,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.32,
        size: 3 + Math.random() * 4.5,
        color,
      });
    }
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs * 0.001);
    this.elapsed += dt;

    // Gentle snow & twinkling sky always animate in ready/playing/gameover
    if (this.phase !== 'paused') {
      this.updateSnow(dt);
      this.updateParticles(dt);
    }

    if (this.phase === 'ready') {
      this.runCycle += dt * 7;
      this.roadScroll = (this.roadScroll + dt * 0.24) % 1;
      this.updateProps(dt * 0.38);
    } else if (this.phase === 'playing') {
      this.updateGameplay(dt, deltaMs);
    } else if (this.phase === 'gameover') {
      this.crashShake = Math.max(0, this.crashShake - dt * 3);
      this.hitFlash = Math.max(0, this.hitFlash - dt * 2.4);
    }

    this.renderScene();
  }

  private updateSnow(dt: number): void {
    for (const s of this.snowDots) {
      s.x += s.speedX * dt;
      s.y += s.speedY * dt;
      if (s.y > this.viewH + 10) {
        s.y = -10;
        s.x = Math.random() * this.viewW;
      }
      if (s.x < -10) s.x = this.viewW + 10;
      if (s.x > this.viewW + 10) s.x = -10;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240 * dt;
    }
  }

  private updateProps(effectiveSpeed: number): void {
    for (const prop of this.props) {
      prop.z -= effectiveSpeed;
      if (prop.z < -0.18) {
        prop.z += 1.22;
      }
    }
  }

  private updateGameplay(dt: number, deltaMs: number): void {
    // Tick power-up timers
    for (const k of Object.keys(this.activePowerUps) as PowerUpKind[]) {
      const rem = (this.activePowerUps[k] ?? 0) - deltaMs;
      if (rem <= 0) {
        delete this.activePowerUps[k];
      } else {
        this.activePowerUps[k] = rem;
      }
    }

    const boostActive = (this.activePowerUps['speed-boost'] ?? 0) > 0;
    const magnetActive = (this.activePowerUps.magnet ?? 0) > 0;
    const doubleActive = (this.activePowerUps['double-presents'] ?? 0) > 0;

    // Gradual difficulty ramp
    const targetBaseSpeed = Math.min(0.76, 0.36 + this.distance * 0.00026);
    const effectiveSpeed = boostActive ? targetBaseSpeed * 1.45 : targetBaseSpeed;
    this.speed += (targetBaseSpeed - this.speed) * Math.min(1, dt * 3);

    this.distance += effectiveSpeed * dt * 42;
    this.score += effectiveSpeed * dt * 42;
    this.roadScroll = (this.roadScroll + effectiveSpeed * dt * 2.1) % 1;
    this.runCycle += dt * (boostActive ? 16 : 11.5);

    // Distance milestones
    if (
      this.nextMilestoneIndex < MILESTONE_DISTANCES.length &&
      this.distance >= MILESTONE_DISTANCES[this.nextMilestoneIndex]
    ) {
      const distReached = MILESTONE_DISTANCES[this.nextMilestoneIndex];
      this.nextMilestoneIndex += 1;
      const bonus = 10 + this.nextMilestoneIndex * 5;
      this.milestoneBonusPresents += bonus;
      this.score += 100;
      this.milestoneText = `${distReached}m milestone · +${bonus} presents`;
      this.milestoneTimer = 2.4;
      audioManager.playMilestone();
      this.spawnSnowBurst(this.getPlayerScreenX(), this.playerY - 60, 14, 0xf4c152);
    }

    if (this.milestoneTimer > 0) {
      this.milestoneTimer -= dt;
      if (this.milestoneTimer <= 0) {
        this.milestoneText = null;
      }
    }

    // Smooth lane transition
    const laneDiff = this.targetLane - this.playerLane;
    this.playerLane += laneDiff * Math.min(1, dt * 14);
    this.leanAngle += (0 - this.leanAngle) * Math.min(1, dt * 10);

    // Jump physics
    if (this.jumpHeight > 0 || this.jumpVelocity > 0) {
      this.jumpHeight += this.jumpVelocity * dt;
      this.jumpVelocity -= 13.8 * dt;
      if (this.jumpHeight <= 0) {
        this.jumpHeight = 0;
        this.jumpVelocity = 0;
        this.spawnSnowBurst(this.getPlayerScreenX(), this.playerY, 5, 0xf8fafc);
        if (this.queuedJump) {
          this.queuedJump = false;
          this.handleAction('jump');
        }
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - deltaMs);
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - deltaMs);
    }
    this.crashShake = Math.max(0, this.crashShake - dt * 4);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3);

    // Road side scenery
    this.updateProps(effectiveSpeed * dt);

    // Spawn waves
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnPattern();
      const baseInterval = Math.max(0.78, 1.48 - this.distance * 0.00042);
      this.spawnTimer = boostActive ? baseInterval * 0.72 : baseInterval;
    }

    // Move & collide collectibles
    const playerProj = this.project(this.playerLane - 1, 0);
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.z -= effectiveSpeed * dt;

      if (magnetActive && c.z < 0.42 && c.z > -0.06) {
        c.lane += (this.playerLane - c.lane) * Math.min(1, dt * 11);
      }

      if (!c.collected && c.z < 0.085 && c.z > -0.065) {
        const laneClose = Math.abs(c.lane - this.playerLane) < 0.56;
        const heightClose =
          c.heightOffset > 0.3 ? this.jumpHeight > 0.2 : this.jumpHeight < 0.75;
        if (laneClose && heightClose) {
          c.collected = true;
          const mult = doubleActive ? 2 : 1;
          if (c.kind === 'present') {
            this.presentsCollected += 1 * mult;
            this.score += 15 * mult;
            audioManager.playCollectPresent(false);
            this.spawnSnowBurst(playerProj.x, playerProj.y - 36, 6, 0xc82832);
          } else if (c.kind === 'golden-present') {
            this.presentsCollected += 3 * mult;
            this.score += 45 * mult;
            audioManager.playCollectPresent(true);
            this.spawnSnowBurst(playerProj.x, playerProj.y - 42, 10, 0xf4c152);
          } else {
            this.presentsCollected += 5 * mult;
            this.score += 85 * mult;
            audioManager.playCollectStar();
            this.spawnSnowBurst(playerProj.x, playerProj.y - 52, 14, 0xfef08a);
          }
        }
      }

      if (c.collected || c.z < -0.18) {
        this.collectibles.splice(i, 1);
      }
    }

    // Move & collide power-ups
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      pu.z -= effectiveSpeed * dt;
      if (!pu.collected && pu.z < 0.09 && pu.z > -0.06) {
        if (Math.abs(pu.lane - this.playerLane) < 0.56 && this.jumpHeight < 0.9) {
          pu.collected = true;
          this.activePowerUps[pu.kind] = POWERUP_DURATIONS[pu.kind];
          this.score += 40;
          audioManager.playPowerUp();
          audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 18);
          this.spawnSnowBurst(playerProj.x, playerProj.y - 48, 14, this.getPowerUpColor(pu.kind));
        }
      }
      if (pu.collected || pu.z < -0.18) {
        this.powerUps.splice(i, 1);
      }
    }

    // Move & collide obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.z -= effectiveSpeed * dt;

      if (!obs.hit && !obs.smashed && obs.z < 0.065 && obs.z > -0.045) {
        const sameLane = Math.abs(obs.lane - this.playerLane) < 0.44;
        if (sameLane) {
          const clearedByJump = obs.kind !== 'arch' && this.jumpHeight > 0.36;
          const clearedBySlide = obs.kind === 'arch' && this.slideTimer > 0;

          if (!clearedByJump && !clearedBySlide) {
            if (boostActive) {
              obs.smashed = true;
              this.score += 50;
              this.crashShake = 0.25;
              this.spawnSnowBurst(playerProj.x, playerProj.y - 32, 12, 0xf4c152);
              audioManager.playShieldBreak();
            } else if ((this.activePowerUps.shield ?? 0) > 0) {
              obs.hit = true;
              delete this.activePowerUps.shield;
              this.invulnTimer = 1100;
              this.crashShake = 0.45;
              this.hitFlash = 0.35;
              this.spawnSnowBurst(playerProj.x, playerProj.y - 42, 18, 0x8ecae6);
              audioManager.playShieldBreak();
              audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 35);
            } else if (this.invulnTimer <= 0) {
              obs.hit = true;
              this.triggerGameOver(obs.kind);
              return;
            }
          }
        }
      }

      if (obs.z < -0.2 || obs.smashed) {
        this.obstacles.splice(i, 1);
      }
    }

    // Throttled HUD updates to React (~14Hz keeps UI silky without extra renders)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.07) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private triggerGameOver(hitBy: ObstacleKind): void {
    this.phase = 'gameover';
    this.crashShake = 0.75;
    this.hitFlash = 0.55;
    const p = this.project(this.playerLane - 1, 0);
    this.spawnSnowBurst(p.x, p.y - 34, 22, 0xf8fafc);
    audioManager.playCrash();
    audioManager.triggerHaptic(saveManager.getSettings().vibrationEnabled, 75);

    const totalPresentsEarned = this.presentsCollected + this.milestoneBonusPresents;
    const finalScore = Math.floor(this.score);
    const finalDistance = Math.floor(this.distance);
    const isNewBest = finalScore > this.bestScoreSnapshot;

    // Grant rewards cleanly via RewardsManager (deduplicated by unique sessionId)
    this.emitHud();
    this.callbacks.onGameOver({
      sessionId: this.sessionId,
      score: finalScore,
      distance: finalDistance,
      presentsCollected: this.presentsCollected,
      milestoneBonusPresents: this.milestoneBonusPresents,
      totalPresentsEarned,
      bestScore: Math.max(this.bestScoreSnapshot, finalScore),
      isNewBest,
      hitBy,
      newlyUnlockedAchievements: [],
    });
  }

  private getPowerUpColor(kind: PowerUpKind): number {
    switch (kind) {
      case 'magnet':
        return 0xec4899;
      case 'shield':
        return 0x38bdf8;
      case 'speed-boost':
        return 0xf4c152;
      case 'double-presents':
        return 0x22c55e;
    }
  }

  private renderScene(): void {
    const g = this.gfx;
    if (!g) return;
    g.clear();

    const shakeX = this.crashShake > 0 ? (Math.random() - 0.5) * this.crashShake * 20 : 0;
    const shakeY = this.crashShake > 0 ? (Math.random() - 0.5) * this.crashShake * 14 : 0;
    g.setPosition(shakeX, shakeY);

    this.drawSky(g);
    this.drawGroundAndRoad(g);

    // Depth-sort props, obstacles, collectibles, power-ups, and Santa
    type DrawItem = { z: number; draw: () => void };
    const queue: DrawItem[] = [];

    for (const prop of this.props) {
      queue.push({ z: prop.z, draw: () => this.drawProp(g, prop) });
    }
    for (const c of this.collectibles) {
      if (!c.collected) {
        queue.push({ z: c.z, draw: () => this.drawCollectible(g, c) });
      }
    }
    for (const pu of this.powerUps) {
      if (!pu.collected) {
        queue.push({ z: pu.z, draw: () => this.drawPowerUp(g, pu) });
      }
    }
    for (const obs of this.obstacles) {
      if (!obs.smashed) {
        queue.push({ z: obs.z, draw: () => this.drawObstacle(g, obs) });
      }
    }
    queue.push({ z: 0.001, draw: () => this.drawSanta(g) });

    queue.sort((a, b) => b.z - a.z);
    for (const item of queue) {
      item.draw();
    }

    this.drawParticles(g);
    this.drawSnow(g);

    if (this.hitFlash > 0) {
      g.fillStyle(0xffffff, this.hitFlash * 0.45);
      g.fillRect(-30, -30, this.viewW + 60, this.viewH + 60);
    }
  }

  private drawSky(g: Phaser.GameObjects.Graphics): void {
    const w = this.viewW;
    const hy = this.horizonY;

    // Rich midnight twilight gradient
    g.fillGradientStyle(0x06101f, 0x06101f, 0x163251, 0x12383b, 1);
    g.fillRect(0, 0, w, hy + 24);

    // Soft aurora shimmer band
    if (this.quality !== 'low') {
      const sway = Math.sin(this.elapsed * 0.45) * 18;
      g.fillStyle(0x1e8f75, 0.12);
      g.fillEllipse(w * 0.36 + sway, hy * 0.44, w * 0.56, hy * 0.34);
      g.fillStyle(0x38bdf8, 0.08);
      g.fillEllipse(w * 0.68 - sway * 0.7, hy * 0.36, w * 0.45, hy * 0.28);
    }

    // Glowing moon
    const mx = w * 0.78;
    const my = hy * 0.36;
    g.fillStyle(0xfef3c7, 0.12);
    g.fillCircle(mx, my, 46);
    g.fillStyle(0xfef9e7, 0.92);
    g.fillCircle(mx, my, 20);
    g.fillStyle(0x0e233a, 1);
    g.fillCircle(mx + 8, my - 4, 17);

    // Twinkling stars
    for (const s of this.stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(this.elapsed * 2 + s.phase);
      g.fillStyle(0xf8fafc, twinkle * 0.85);
      g.fillCircle(s.nx * w, s.ny * this.viewH, s.r);
    }

    // Distant snowy hills silhouette
    g.fillStyle(0x1b344d, 1);
    g.fillEllipse(w * 0.15, hy + 8, w * 0.55, 86);
    g.fillEllipse(w * 0.84, hy + 6, w * 0.62, 96);
    g.fillStyle(0x284764, 1);
    g.fillEllipse(w * 0.48, hy + 10, w * 0.5, 58);

    // Horizon warm village glow
    g.fillStyle(0xf4c152, 0.14);
    g.fillEllipse(w * 0.5, hy, 180, 46);
  }

  private drawGroundAndRoad(g: Phaser.GameObjects.Graphics): void {
    const w = this.viewW;
    const h = this.viewH;
    const hy = this.horizonY;
    const cx = w * 0.5;

    // Snowfield base
    g.fillGradientStyle(0xc9ddef, 0xc9ddef, 0xe8f1f9, 0xd9e8f5, 1);
    g.fillRect(0, hy, w, h - hy + 20);

    // Road trapezoid coordinates extending slightly past bottom edge
    const bottomLeft = cx - this.roadHalfBottom * 1.18;
    const bottomRight = cx + this.roadHalfBottom * 1.18;
    const topLeft = cx - this.roadHalfTop;
    const topRight = cx + this.roadHalfTop;

    // Outer snow bank lip
    g.fillStyle(0xa8c3dc, 0.85);
    g.beginPath();
    g.moveTo(topLeft - 14, hy);
    g.lineTo(topRight + 14, hy);
    g.lineTo(bottomRight + 42, h + 10);
    g.lineTo(bottomLeft - 42, h + 10);
    g.closePath();
    g.fillPath();

    // Main snowy village cobblestone road surface
    g.fillStyle(0x3a4d66, 1);
    g.beginPath();
    g.moveTo(topLeft, hy);
    g.lineTo(topRight, hy);
    g.lineTo(bottomRight, h + 10);
    g.lineTo(bottomLeft, h + 10);
    g.closePath();
    g.fillPath();

    // Soft snow dusting along center & sides
    g.fillStyle(0x4b617d, 0.55);
    g.beginPath();
    g.moveTo(topLeft + 6, hy);
    g.lineTo(topRight - 6, hy);
    g.lineTo(bottomRight - 22, h + 10);
    g.lineTo(bottomLeft + 22, h + 10);
    g.closePath();
    g.fillPath();

    // Candy-cane red/white curb stripes along road edges
    const stripeCount = 12;
    for (let i = 0; i < stripeCount; i++) {
      const z0 = (i + this.roadScroll) / stripeCount;
      const z1 = Math.min(1, z0 + 0.55 / stripeCount);
      const p0 = Math.pow(Math.max(0.01, z0), 1.85);
      const p1 = Math.pow(Math.max(0.01, z1), 1.85);
      const y0 = hy + (h + 10 - hy) * p0;
      const y1 = hy + (h + 10 - hy) * p1;
      const hw0 = this.roadHalfTop + (this.roadHalfBottom * 1.18 - this.roadHalfTop) * p0;
      const hw1 = this.roadHalfTop + (this.roadHalfBottom * 1.18 - this.roadHalfTop) * p1;
      const color = i % 2 === 0 ? 0xc82832 : 0xf8fafc;
      const ew0 = 3 + 9 * p0;
      const ew1 = 3 + 9 * p1;

      // Left curb
      g.fillStyle(color, 0.92);
      g.beginPath();
      g.moveTo(cx - hw0 - ew0, y0);
      g.lineTo(cx - hw0, y0);
      g.lineTo(cx - hw1, y1);
      g.lineTo(cx - hw1 - ew1, y1);
      g.closePath();
      g.fillPath();

      // Right curb
      g.beginPath();
      g.moveTo(cx + hw0, y0);
      g.lineTo(cx + hw0 + ew0, y0);
      g.lineTo(cx + hw1 + ew1, y1);
      g.lineTo(cx + hw1, y1);
      g.closePath();
      g.fillPath();
    }

    // Two subtle lane divider dashes
    g.fillStyle(0xf8fafc, 0.5);
    for (let i = 0; i < 8; i++) {
      const z0 = (i + this.roadScroll) / 8;
      const z1 = Math.min(1, z0 + 0.36 / 8);
      const p0 = Math.pow(Math.max(0.01, z0), 1.85);
      const p1 = Math.pow(Math.max(0.01, z1), 1.85);
      const y0 = hy + (h + 10 - hy) * p0;
      const y1 = hy + (h + 10 - hy) * p1;
      const hw0 = this.roadHalfTop + (this.roadHalfBottom * 1.18 - this.roadHalfTop) * p0;
      const hw1 = this.roadHalfTop + (this.roadHalfBottom * 1.18 - this.roadHalfTop) * p1;

      for (const div of [-0.33, 0.33]) {
        const w0 = 1.2 + 2.6 * p0;
        const w1 = 1.2 + 2.6 * p1;
        g.beginPath();
        g.moveTo(cx + div * hw0 - w0, y0);
        g.lineTo(cx + div * hw0 + w0, y0);
        g.lineTo(cx + div * hw1 + w1, y1);
        g.lineTo(cx + div * hw1 - w1, y1);
        g.closePath();
        g.fillPath();
      }
    }
  }

  private drawProp(g: Phaser.GameObjects.Graphics, prop: PropEntity): void {
    const laneX = prop.side * (prop.kind === 'house' ? 2.55 : prop.kind === 'tree' ? 2.02 : 1.72);
    const { x, y, scale } = this.project(laneX, prop.z);
    if (scale < 0.14 || y > this.viewH + 140) return;

    if (prop.kind === 'lamp') {
      const h = 92 * scale;
      // Warm ground light pool
      g.fillStyle(0xf4c152, 0.22);
      g.fillEllipse(x, y, 48 * scale, 16 * scale);
      // Pole
      g.fillStyle(0x273444, 1);
      g.fillRect(x - 3 * scale, y - h, 6 * scale, h);
      // Lantern glow
      g.fillStyle(0xf4c152, 0.28);
      g.fillCircle(x, y - h, 24 * scale);
      g.fillStyle(0xffe99a, 1);
      g.fillRect(x - 6 * scale, y - h - 7 * scale, 12 * scale, 12 * scale);
      g.fillStyle(0x273444, 1);
      g.fillTriangle(
        x - 9 * scale,
        y - h - 7 * scale,
        x + 9 * scale,
        y - h - 7 * scale,
        x,
        y - h - 16 * scale,
      );
    } else if (prop.kind === 'tree') {
      const s = 1.0 + (prop.variant * 0.14);
      const ts = scale * s;
      // Ground shadow
      g.fillStyle(0x88a6c4, 0.45);
      g.fillEllipse(x, y + 2 * ts, 56 * ts, 14 * ts);
      // Trunk
      g.fillStyle(0x5c3a21, 1);
      g.fillRect(x - 6 * ts, y - 16 * ts, 12 * ts, 18 * ts);
      // Layered pine triangles
      const greens = [0x0d4a34, 0x136345, 0x197a54];
      for (let tier = 0; tier < 3; tier++) {
        const bw = (38 - tier * 8) * ts;
        const by = y - (14 + tier * 24) * ts;
        const ty = by - (38 - tier * 4) * ts;
        g.fillStyle(greens[tier], 1);
        g.fillTriangle(x - bw, by, x + bw, by, x, ty);
        // Snow cap on tip
        g.fillStyle(0xf1f5f9, 0.92);
        g.fillTriangle(
          x - bw * 0.44,
          ty + (by - ty) * 0.42,
          x + bw * 0.44,
          ty + (by - ty) * 0.42,
          x,
          ty,
        );
      }
      // Festive ornaments
      g.fillStyle(0xc82832, 1);
      g.fillCircle(x - 10 * ts, y - 34 * ts, 3.2 * ts);
      g.fillStyle(0xf4c152, 1);
      g.fillCircle(x + 9 * ts, y - 48 * ts, 3.0 * ts);
      g.fillCircle(x, y - 92 * ts, 4.2 * ts);
    } else if (prop.kind === 'house') {
      const hs = scale * 1.1;
      const bw = 54 * hs;
      const bh = 46 * hs;
      // Walls
      g.fillStyle(prop.variant === 0 ? 0x6b4b38 : prop.variant === 1 ? 0x7c5540 : 0x5c463d, 1);
      g.fillRect(x - bw * 0.5, y - bh, bw, bh);
      // Snow-covered pitched roof
      g.fillStyle(prop.variant === 1 ? 0x8d2b30 : 0x26445f, 1);
      g.fillTriangle(x - bw * 0.64, y - bh + 2 * hs, x + bw * 0.64, y - bh + 2 * hs, x, y - bh - 34 * hs);
      g.fillStyle(0xf1f5f9, 0.95);
      g.fillTriangle(x - bw * 0.58, y - bh - 2 * hs, x + bw * 0.58, y - bh - 2 * hs, x, y - bh - 34 * hs);
      // Glowing warm window
      g.fillStyle(0xf4c152, 0.95);
      g.fillRect(x - 11 * hs, y - bh * 0.62, 22 * hs, 18 * hs);
      g.lineStyle(Math.max(1, 2 * hs), 0x4b3222, 1);
      g.strokeRect(x - 11 * hs, y - bh * 0.62, 22 * hs, 18 * hs);
      g.lineBetween(x, y - bh * 0.62, x, y - bh * 0.62 + 18 * hs);
    } else {
      // Wooden snow fence
      const fs = scale;
      g.fillStyle(0x6d4c33, 1);
      g.fillRect(x - 18 * fs, y - 22 * fs, 5 * fs, 22 * fs);
      g.fillRect(x + 13 * fs, y - 22 * fs, 5 * fs, 22 * fs);
      g.fillRect(x - 20 * fs, y - 16 * fs, 40 * fs, 4 * fs);
      g.fillRect(x - 20 * fs, y - 8 * fs, 40 * fs, 4 * fs);
      g.fillStyle(0xf8fafc, 0.92);
      g.fillRect(x - 20 * fs, y - 20 * fs, 40 * fs, 3.5 * fs);
    }
  }

  private drawObstacle(g: Phaser.GameObjects.Graphics, obs: ObstacleEntity): void {
    const { x, y, scale } = this.project(obs.lane - 1, obs.z);
    if (scale < 0.14 || y > this.viewH + 100) return;

    // Ground shadow
    g.fillStyle(0x0f172a, 0.28);
    g.fillEllipse(x, y + 3 * scale, 58 * scale, 16 * scale);

    switch (obs.kind) {
      case 'snowman': {
        // Bottom, middle, head
        g.fillStyle(0xf1f5f9, 1);
        g.fillCircle(x, y - 16 * scale, 20 * scale);
        g.fillCircle(x, y - 42 * scale, 15 * scale);
        g.fillCircle(x, y - 62 * scale, 11 * scale);
        // Red scarf
        g.fillStyle(0xc82832, 1);
        g.fillRect(x - 12 * scale, y - 54 * scale, 24 * scale, 5 * scale);
        g.fillRect(x + 5 * scale, y - 52 * scale, 5 * scale, 14 * scale);
        // Carrot nose & eyes
        g.fillStyle(0xf97316, 1);
        g.fillTriangle(x, y - 63 * scale, x, y - 59 * scale, x + 9 * scale, y - 61 * scale);
        g.fillStyle(0x0f172a, 1);
        g.fillCircle(x - 4 * scale, y - 65 * scale, 1.8 * scale);
        g.fillCircle(x + 3 * scale, y - 65 * scale, 1.8 * scale);
        // Top hat
        g.fillRect(x - 12 * scale, y - 73 * scale, 24 * scale, 3 * scale);
        g.fillRect(x - 8 * scale, y - 87 * scale, 16 * scale, 14 * scale);
        g.fillStyle(0xc82832, 1);
        g.fillRect(x - 8 * scale, y - 77 * scale, 16 * scale, 3 * scale);
        break;
      }
      case 'log': {
        // Snow-covered wooden log (jumpable)
        g.fillStyle(0x6d4226, 1);
        g.fillRoundedRect(x - 32 * scale, y - 24 * scale, 64 * scale, 24 * scale, 10 * scale);
        g.fillStyle(0x9a643d, 1);
        g.fillCircle(x + 28 * scale, y - 12 * scale, 11 * scale);
        g.fillStyle(0xf8fafc, 0.95);
        g.fillRoundedRect(x - 28 * scale, y - 26 * scale, 56 * scale, 8 * scale, 4 * scale);
        break;
      }
      case 'crate': {
        const s = 48 * scale;
        g.fillStyle(0x8c552d, 1);
        g.fillRect(x - s * 0.5, y - s, s, s);
        g.lineStyle(Math.max(1.2, 3 * scale), 0x5c3417, 1);
        g.strokeRect(x - s * 0.5, y - s, s, s);
        g.lineBetween(x - s * 0.5, y - s, x + s * 0.5, y);
        g.lineBetween(x + s * 0.5, y - s, x - s * 0.5, y);
        g.fillStyle(0xf8fafc, 0.94);
        g.fillRoundedRect(x - s * 0.54, y - s - 4 * scale, s * 1.08, 9 * scale, 3 * scale);
        break;
      }
      case 'ice-block': {
        g.fillStyle(0x38bdf8, 0.85);
        g.fillRoundedRect(x - 28 * scale, y - 50 * scale, 56 * scale, 50 * scale, 8 * scale);
        g.fillStyle(0xbae6fd, 0.72);
        g.fillTriangle(
          x - 22 * scale,
          y - 44 * scale,
          x + 6 * scale,
          y - 44 * scale,
          x - 16 * scale,
          y - 10 * scale,
        );
        g.lineStyle(Math.max(1, 2.5 * scale), 0xe0f2fe, 0.9);
        g.strokeRoundedRect(x - 28 * scale, y - 50 * scale, 56 * scale, 50 * scale, 8 * scale);
        break;
      }
      case 'snowdrift': {
        g.fillStyle(0xe2eef8, 1);
        g.fillEllipse(x, y - 6 * scale, 66 * scale, 30 * scale);
        g.fillStyle(0xffffff, 0.95);
        g.fillEllipse(x - 6 * scale, y - 12 * scale, 46 * scale, 18 * scale);
        break;
      }
      case 'arch': {
        // Overhead festive garland barrier (clearly slideable under!)
        // Left & right candy-cane posts
        g.fillStyle(0xc82832, 1);
        g.fillRect(x - 36 * scale, y - 82 * scale, 8 * scale, 82 * scale);
        g.fillRect(x + 28 * scale, y - 82 * scale, 8 * scale, 82 * scale);
        // Overhead garland beam (leaves clear gap underneath for sliding)
        g.fillStyle(0x0f5132, 1);
        g.fillRoundedRect(x - 40 * scale, y - 88 * scale, 80 * scale, 34 * scale, 8 * scale);
        g.fillStyle(0xf4c152, 1);
        g.fillCircle(x - 20 * scale, y - 68 * scale, 5 * scale);
        g.fillCircle(x, y - 64 * scale, 5.5 * scale);
        g.fillCircle(x + 20 * scale, y - 68 * scale, 5 * scale);
        g.fillStyle(0xc82832, 1);
        g.fillCircle(x - 10 * scale, y - 76 * scale, 4.5 * scale);
        g.fillCircle(x + 10 * scale, y - 76 * scale, 4.5 * scale);
        // Subtle crisp yellow chevron hint below bar (slide cue)
        g.lineStyle(Math.max(1.5, 3 * scale), 0xf4c152, 0.9);
        g.beginPath();
        g.moveTo(x - 10 * scale, y - 46 * scale);
        g.lineTo(x, y - 36 * scale);
        g.lineTo(x + 10 * scale, y - 46 * scale);
        g.strokePath();
        break;
      }
    }
  }

  private drawCollectible(g: Phaser.GameObjects.Graphics, c: CollectibleEntity): void {
    const { x, y, scale } = this.project(c.lane - 1, c.z);
    if (scale < 0.14 || y > this.viewH + 60) return;

    const bob = Math.sin(this.elapsed * 5 + c.spinOffset) * 5 * scale;
    const cy = y - (24 + c.heightOffset * 88) * scale + bob;

    // Ground shadow
    g.fillStyle(0x0f172a, 0.22);
    g.fillEllipse(x, y + 2 * scale, 26 * scale, 8 * scale);

    if (c.kind === 'present') {
      const s = 26 * scale;
      g.fillStyle(0xc82832, 1);
      g.fillRoundedRect(x - s * 0.5, cy - s * 0.5, s, s, 3 * scale);
      g.fillStyle(0xf4c152, 1);
      g.fillRect(x - s * 0.12, cy - s * 0.5, s * 0.24, s);
      g.fillRect(x - s * 0.5, cy - s * 0.12, s, s * 0.24);
      g.fillCircle(x - 4 * scale, cy - s * 0.56, 3.6 * scale);
      g.fillCircle(x + 4 * scale, cy - s * 0.56, 3.6 * scale);
    } else if (c.kind === 'golden-present') {
      const s = 30 * scale;
      g.fillStyle(0xf4c152, 0.28);
      g.fillCircle(x, cy, 24 * scale);
      g.fillStyle(0xeab308, 1);
      g.fillRoundedRect(x - s * 0.5, cy - s * 0.5, s, s, 4 * scale);
      g.fillStyle(0xc82832, 1);
      g.fillRect(x - s * 0.13, cy - s * 0.5, s * 0.26, s);
      g.fillRect(x - s * 0.5, cy - s * 0.13, s, s * 0.26);
      g.fillCircle(x - 4.5 * scale, cy - s * 0.58, 4 * scale);
      g.fillCircle(x + 4.5 * scale, cy - s * 0.58, 4 * scale);
    } else {
      // Spinning Christmas star
      const outerR = 17 * scale;
      const innerR = 7.5 * scale;
      g.fillStyle(0xfef08a, 0.34);
      g.fillCircle(x, cy, 25 * scale);
      g.fillStyle(0xfde047, 1);
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2 + this.elapsed * 2.4;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = x + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fillPath();
    }
  }

  private drawPowerUp(g: Phaser.GameObjects.Graphics, pu: PowerUpEntity): void {
    const { x, y, scale } = this.project(pu.lane - 1, pu.z);
    if (scale < 0.14 || y > this.viewH + 60) return;

    const bob = Math.sin(this.elapsed * 6 + pu.id) * 6 * scale;
    const cy = y - 34 * scale + bob;
    const color = this.getPowerUpColor(pu.kind);

    g.fillStyle(color, 0.3);
    g.fillCircle(x, cy, 27 * scale);
    g.fillStyle(0x0a1726, 0.9);
    g.fillCircle(x, cy, 17 * scale);
    g.lineStyle(Math.max(1.5, 3 * scale), color, 1);
    g.strokeCircle(x, cy, 17 * scale);

    // Clear distinct icon glyph inside each power-up orb
    g.fillStyle(0xf8fafc, 1);
    if (pu.kind === 'magnet') {
      g.lineStyle(Math.max(2, 4 * scale), 0xf472b6, 1);
      g.beginPath();
      g.arc(x, cy - 1 * scale, 7 * scale, Math.PI, 0, true);
      g.strokePath();
      g.fillRect(x - 9 * scale, cy - 7 * scale, 4 * scale, 8 * scale);
      g.fillRect(x + 5 * scale, cy - 7 * scale, 4 * scale, 8 * scale);
    } else if (pu.kind === 'shield') {
      g.fillStyle(0x7dd3fc, 1);
      g.beginPath();
      g.moveTo(x, cy - 9 * scale);
      g.lineTo(x + 8 * scale, cy - 5 * scale);
      g.lineTo(x + 6 * scale, cy + 4 * scale);
      g.lineTo(x, cy + 10 * scale);
      g.lineTo(x - 6 * scale, cy + 4 * scale);
      g.lineTo(x - 8 * scale, cy - 5 * scale);
      g.closePath();
      g.fillPath();
    } else if (pu.kind === 'speed-boost') {
      g.fillStyle(0xfde047, 1);
      g.fillTriangle(x + 2 * scale, cy - 10 * scale, x - 7 * scale, cy + 2 * scale, x + 1 * scale, cy + 2 * scale);
      g.fillTriangle(x - 2 * scale, cy + 10 * scale, x + 7 * scale, cy - 2 * scale, x - 1 * scale, cy - 2 * scale);
    } else {
      // Double presents ("2x" diamond pair)
      g.fillStyle(0x4ade80, 1);
      g.fillRect(x - 8 * scale, cy - 5 * scale, 7 * scale, 10 * scale);
      g.fillRect(x + 1 * scale, cy - 5 * scale, 7 * scale, 10 * scale);
    }
  }

  private drawSanta(g: Phaser.GameObjects.Graphics): void {
    const p = this.project(this.playerLane - 1, 0);
    const x = p.x;
    const baseY = p.y;
    const isSliding = this.slideTimer > 0 && this.jumpHeight <= 0.05;
    const jumpPx = this.jumpHeight * 92;
    const y = baseY - jumpPx;
    const s = Math.max(0.75, Math.min(1.18, this.viewW / 900 + 0.25));

    // Flicker slightly during post-shield invulnerability
    if (this.invulnTimer > 0 && Math.floor(this.elapsed * 18) % 2 === 0) {
      return;
    }

    // Ground shadow
    const shadowScale = Math.max(0.42, 1 - this.jumpHeight * 0.45);
    g.fillStyle(0x0f172a, 0.34);
    g.fillEllipse(x, baseY + 4 * s, 54 * s * shadowScale, 15 * s * shadowScale);

    const bob = isSliding ? 0 : Math.abs(Math.sin(this.runCycle)) * 6 * s;
    const legSwing = isSliding ? 0 : Math.sin(this.runCycle) * 11 * s;
    const bodyTilt = this.leanAngle * 14 * s;
    const px = x + bodyTilt;

    // Active Speed Boost trail
    if ((this.activePowerUps['speed-boost'] ?? 0) > 0) {
      g.fillStyle(0xf4c152, 0.28);
      g.fillEllipse(px, y - 34 * s, 68 * s, 74 * s);
    }

    // Active Magnet rings
    if ((this.activePowerUps.magnet ?? 0) > 0) {
      const pulse = (this.elapsed * 2) % 1;
      g.lineStyle(2.5, 0xf472b6, 0.65 * (1 - pulse));
      g.strokeCircle(px, y - 36 * s, (30 + pulse * 38) * s);
    }

    const outfit = getEquippedCosmeticColors(saveManager.getProgress());

    if (isSliding) {
      // Compact ducking/sliding Santa pose
      g.fillStyle(0x6d4226, 1);
      g.fillCircle(px - 18 * s, y - 18 * s, 14 * s); // gift sack tucked behind
      g.fillStyle(0xc82832, 1);
      g.fillRoundedRect(px - 22 * s, y - 28 * s, 44 * s, 26 * s, 12 * s);
      g.fillStyle(0xf8fafc, 1);
      g.fillRect(px - 22 * s, y - 10 * s, 44 * s, 6 * s);
      // Boots forward
      g.fillStyle(0x1e293b, 1);
      g.fillEllipse(px + 20 * s, y - 7 * s, 16 * s, 10 * s);
      // Equipped scarf tucked at collar
      g.fillStyle(outfit.scarfColor, 1);
      g.fillRoundedRect(px - 10 * s, y - 30 * s, 26 * s, 5 * s, 2.5 * s);
      // Head tucked low
      g.fillStyle(0xfcd5b5, 1);
      g.fillCircle(px + 6 * s, y - 34 * s, 11 * s);
      g.fillStyle(0xf8fafc, 1);
      g.fillEllipse(px + 8 * s, y - 27 * s, 18 * s, 10 * s);
      // Equipped hat
      g.fillStyle(outfit.hatColor, 1);
      g.fillTriangle(px - 8 * s, y - 40 * s, px + 18 * s, y - 40 * s, px - 12 * s, y - 54 * s);
      g.fillStyle(outfit.hatAccent, 1);
      g.fillRoundedRect(px - 10 * s, y - 43 * s, 28 * s, 6 * s, 3 * s);
      g.fillCircle(px - 14 * s, y - 54 * s, 4.5 * s);
    } else {
      const cy = y - bob;

      // Plump gift sack behind Santa
      g.fillStyle(0x7c4a24, 1);
      g.fillCircle(px - 18 * s, cy - 48 * s, 17 * s);
      g.fillStyle(0xf4c152, 1);
      g.fillRect(px - 24 * s, cy - 64 * s, 12 * s, 4 * s);

      // Boots (animated stride)
      g.fillStyle(0x1e293b, 1);
      g.fillRoundedRect(px - 14 * s, cy - 12 * s + legSwing * 0.45, 12 * s, 12 * s, 4 * s);
      g.fillRoundedRect(px + 3 * s, cy - 12 * s - legSwing * 0.45, 12 * s, 12 * s, 4 * s);

      // Red coat torso
      g.fillStyle(0xc82832, 1);
      g.fillRoundedRect(px - 22 * s, cy - 58 * s, 44 * s, 46 * s, 16 * s);

      // Fur coat hem & center trim
      g.fillStyle(0xf8fafc, 1);
      g.fillRoundedRect(px - 23 * s, cy - 17 * s, 46 * s, 8 * s, 4 * s);
      g.fillRect(px - 3.5 * s, cy - 56 * s, 7 * s, 42 * s);

      // Belt & golden buckle
      g.fillStyle(0x1e293b, 1);
      g.fillRect(px - 22 * s, cy - 34 * s, 44 * s, 8 * s);
      g.fillStyle(0xf4c152, 1);
      g.fillRoundedRect(px - 7 * s, cy - 36 * s, 14 * s, 12 * s, 2 * s);
      g.fillStyle(0x1e293b, 1);
      g.fillRect(px - 3.5 * s, cy - 32.5 * s, 7 * s, 5 * s);

      // Swinging mittens / arms
      const armLift = this.jumpHeight > 0.12 ? -18 * s : legSwing * 0.55;
      g.fillStyle(0xc82832, 1);
      g.fillEllipse(px - 25 * s, cy - 42 * s + armLift, 11 * s, 18 * s);
      g.fillEllipse(px + 25 * s, cy - 42 * s - armLift, 11 * s, 18 * s);
      g.fillStyle(0x3b2314, 1);
      g.fillCircle(px - 26 * s, cy - 32 * s + armLift, 5.5 * s);
      g.fillCircle(px + 26 * s, cy - 32 * s - armLift, 5.5 * s);

      // Flowing equipped scarf tail
      const scarfWave = Math.sin(this.elapsed * 12) * 5 * s;
      g.fillStyle(outfit.scarfColor, 1);
      g.fillRoundedRect(px - 18 * s, cy - 60 * s, 36 * s, 7 * s, 3 * s);
      g.fillTriangle(
        px + 12 * s,
        cy - 58 * s,
        px + 26 * s,
        cy - 48 * s + scarfWave,
        px + 10 * s,
        cy - 44 * s + scarfWave,
      );
      g.fillStyle(outfit.scarfAccent, 1);
      g.fillRect(px - 14 * s, cy - 57.5 * s, 28 * s, 2 * s);
      g.fillCircle(px + 20 * s, cy - 47 * s + scarfWave, 2.2 * s);

      // Santa head
      g.fillStyle(0xfcd5b5, 1);
      g.fillCircle(px, cy - 70 * s, 13 * s);

      // Fluffy beard
      g.fillStyle(0xf8fafc, 1);
      g.fillEllipse(px, cy - 61 * s, 26 * s, 16 * s);

      // Equipped hat & pom-pom
      g.fillStyle(outfit.hatColor, 1);
      g.fillTriangle(px - 14 * s, cy - 76 * s, px + 14 * s, cy - 76 * s, px - 6 * s, cy - 96 * s);
      g.fillStyle(outfit.hatAccent, 1);
      g.fillRoundedRect(px - 15 * s, cy - 79 * s, 30 * s, 7 * s, 3.5 * s);
      g.fillCircle(px - 8 * s, cy - 96 * s, 5 * s);
    }

    // Active Shield shimmering bubble
    if ((this.activePowerUps.shield ?? 0) > 0) {
      const auraY = isSliding ? y - 24 * s : y - 48 * s;
      g.fillStyle(0x38bdf8, 0.16);
      g.fillCircle(px, auraY, 46 * s);
      g.lineStyle(3, 0x7dd3fc, 0.85);
      g.strokeCircle(px, auraY, 46 * s);
    }
  }

  private drawParticles(g: Phaser.GameObjects.Graphics): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      g.fillStyle(p.color, alpha);
      g.fillCircle(p.x, p.y, p.size * alpha);
    }
  }

  private drawSnow(g: Phaser.GameObjects.Graphics): void {
    for (const s of this.snowDots) {
      g.fillStyle(0xf8fafc, s.alpha);
      g.fillCircle(s.x, s.y, s.radius);
    }
  }
}
