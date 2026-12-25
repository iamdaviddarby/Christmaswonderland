import type { PlayerSettings } from '@/src/types/game';

/**
 * Original synthesized Web Audio API sound & music-box engine.
 * Requires zero external copyrighted audio files and respects browser autoplay policies.
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private melodyStep = 0;
  private unlocked = false;

  private musicEnabled = true;
  private sfxEnabled = true;
  private musicVolume = 0.45;
  private sfxVolume = 0.7;

  // Original gentle holiday music-box arpeggio (F major / D minor warm chime cadence)
  private readonly melodyNotes: Array<{ freq: number; dur: number; bass?: number }> = [
    { freq: 523.25, dur: 0.42, bass: 174.61 }, // C5 / F3
    { freq: 659.25, dur: 0.42 }, // E5
    { freq: 783.99, dur: 0.42 }, // G5
    { freq: 698.46, dur: 0.42 }, // F5
    { freq: 659.25, dur: 0.42, bass: 196.0 }, // E5 / G3
    { freq: 587.33, dur: 0.42 }, // D5
    { freq: 523.25, dur: 0.84, bass: 130.81 }, // C5 / C3
    { freq: 0, dur: 0.28 },
    { freq: 587.33, dur: 0.42, bass: 146.83 }, // D5 / D3
    { freq: 698.46, dur: 0.42 }, // F5
    { freq: 880.0, dur: 0.42 }, // A5
    { freq: 783.99, dur: 0.42 }, // G5
    { freq: 659.25, dur: 0.42, bass: 164.81 }, // E5 / E3
    { freq: 587.33, dur: 0.42 }, // D5
    { freq: 523.25, dur: 0.84, bass: 174.61 }, // C5 / F3
    { freq: 0, dur: 0.4 },
    { freq: 698.46, dur: 0.42, bass: 174.61 }, // F5
    { freq: 783.99, dur: 0.42 }, // G5
    { freq: 880.0, dur: 0.42 }, // A5
    { freq: 1046.5, dur: 0.42 }, // C6
    { freq: 880.0, dur: 0.42, bass: 233.08 }, // A5 / Bb3
    { freq: 783.99, dur: 0.42 }, // G5
    { freq: 698.46, dur: 0.84, bass: 196.0 }, // F5 / G3
    { freq: 0, dur: 0.28 },
    { freq: 659.25, dur: 0.42, bass: 130.81 }, // E5 / C3
    { freq: 587.33, dur: 0.42 }, // D5
    { freq: 523.25, dur: 0.42 }, // C5
    { freq: 587.33, dur: 0.42 }, // D5
    { freq: 659.25, dur: 0.84, bass: 196.0 }, // E5 / G3
    { freq: 523.25, dur: 0.96, bass: 130.81 }, // C5 / C3
    { freq: 0, dur: 0.6 },
  ];

  public applySettings(settings: PlayerSettings): void {
    this.musicEnabled = settings.musicEnabled;
    this.sfxEnabled = settings.sfxEnabled;
    this.musicVolume = settings.musicVolume;
    this.sfxVolume = settings.sfxVolume;

    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicEnabled ? this.musicVolume * 0.28 : 0,
        this.ctx.currentTime,
        0.08,
      );
    }

    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        this.sfxEnabled ? this.sfxVolume * 0.35 : 0,
        this.ctx.currentTime,
        0.05,
      );
    }

    if (this.unlocked) {
      if (this.musicEnabled && this.musicTimer === null) {
        this.startMusicLoop();
      } else if (!this.musicEnabled && this.musicTimer !== null) {
        this.stopMusicLoop();
      }
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        return;
      }
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? this.musicVolume * 0.28 : 0;
      this.sfxGain.gain.value = this.sfxEnabled ? this.sfxVolume * 0.35 : 0;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay restriction still pending gesture
      });
    }

    this.unlocked = true;
    if (this.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) {
      return;
    }
    const tick = () => {
      if (!this.musicEnabled || !this.ctx || !this.musicGain) {
        this.stopMusicLoop();
        return;
      }
      const note = this.melodyNotes[this.melodyStep % this.melodyNotes.length];
      this.melodyStep += 1;

      if (note.freq > 0) {
        this.playChimeTone(note.freq, note.dur * 1.4, this.musicGain, 0.32);
      }
      if (note.bass) {
        this.playWarmPad(note.bass, note.dur * 2.4, this.musicGain, 0.22);
      }

      this.musicTimer = window.setTimeout(tick, note.dur * 1000);
    };
    tick();
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playChimeTone(
    freq: number,
    duration: number,
    target: AudioNode,
    peakGain: number,
  ): void {
    if (!this.ctx) {
      return;
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const shimmer = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(freq * 2, now);

    const shimmerGain = this.ctx.createGain();
    shimmerGain.gain.value = 0.14;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(env);
    env.connect(target);

    osc.start(now);
    shimmer.start(now);
    osc.stop(now + duration + 0.02);
    shimmer.stop(now + duration + 0.02);
  }

  private playWarmPad(
    freq: number,
    duration: number,
    target: AudioNode,
    peakGain: number,
  ): void {
    if (!this.ctx) {
      return;
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(target);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  public playClick(): void {
    if (!this.sfxEnabled) {
      return;
    }
    this.unlock();
    if (!this.ctx || !this.sfxGain) {
      return;
    }
    this.playChimeTone(880, 0.12, this.sfxGain, 0.45);
  }

  public playEnterVillage(): void {
    if (!this.sfxEnabled) {
      return;
    }
    this.unlock();
    if (!this.ctx || !this.sfxGain) {
      return;
    }
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(n, 0.35, this.sfxGain, 0.4);
        }
      }, idx * 75);
    });
  }

  public playPortalSelect(): void {
    if (!this.sfxEnabled) {
      return;
    }
    this.unlock();
    if (!this.ctx || !this.sfxGain) {
      return;
    }
    this.playChimeTone(659.25, 0.22, this.sfxGain, 0.42);
    window.setTimeout(() => {
      if (this.ctx && this.sfxGain) {
        this.playChimeTone(987.77, 0.28, this.sfxGain, 0.36);
      }
    }, 65);
  }

  public playToggle(isOn: boolean): void {
    if (!this.sfxEnabled) {
      return;
    }
    this.unlock();
    if (!this.ctx || !this.sfxGain) {
      return;
    }
    this.playChimeTone(isOn ? 740 : 493.88, 0.14, this.sfxGain, 0.36);
  }

  public playLaneSwitch(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playChimeTone(560, 0.08, this.sfxGain, 0.24);
  }

  public playJump(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.32, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playSlide(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.16);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playCollectPresent(isGolden = false): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    if (isGolden) {
      this.playChimeTone(880, 0.2, this.sfxGain, 0.36);
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(1174.66, 0.26, this.sfxGain, 0.34);
        }
      }, 55);
    } else {
      this.playChimeTone(783.99, 0.14, this.sfxGain, 0.28);
    }
  }

  public playCollectStar(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    [659.25, 987.77, 1318.5].forEach((freq, i) => {
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(freq, 0.26, this.sfxGain, 0.3);
        }
      }, i * 50);
    });
  }

  public playPowerUp(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(freq, 0.28, this.sfxGain, 0.34);
        }
      }, i * 55);
    });
  }

  public playShieldBreak(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playChimeTone(587.33, 0.16, this.sfxGain, 0.4);
    window.setTimeout(() => {
      if (this.ctx && this.sfxGain) {
        this.playChimeTone(392.0, 0.24, this.sfxGain, 0.36);
      }
    }, 60);
  }

  public playMilestone(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    [783.99, 987.77, 1174.66].forEach((freq, i) => {
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(freq, 0.3, this.sfxGain, 0.32);
        }
      }, i * 70);
    });
  }

  public playCrash(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.34);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.34, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playPuzzleSwap(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playChimeTone(620, 0.08, this.sfxGain, 0.22);
  }

  public playPuzzleInvalid(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playChimeTone(260, 0.14, this.sfxGain, 0.24);
  }

  public playPuzzleMatch(combo: number): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const base = scale[Math.min(scale.length - 1, Math.max(0, combo - 1))];
    this.playChimeTone(base, 0.18, this.sfxGain, 0.3);
    window.setTimeout(() => {
      if (this.ctx && this.sfxGain) {
        this.playChimeTone(base * 1.25, 0.22, this.sfxGain, 0.26);
      }
    }, 50);
  }

  public playPuzzleSpecial(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    [523.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(freq, 0.28, this.sfxGain, 0.34);
        }
      }, i * 45);
    });
  }

  public playPuzzleWin(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(freq, 0.36, this.sfxGain, 0.36);
        }
      }, i * 75);
    });
  }

  public playPuzzleFail(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    [440, 392, 329.63].forEach((freq, i) => {
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(freq, 0.28, this.sfxGain, 0.28);
        }
      }, i * 110);
    });
  }

  public playSnowballThrow(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playSnowballHit(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playChimeTone(440, 0.09, this.sfxGain, 0.28);
  }

  public playOpponentKO(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playChimeTone(659.25, 0.14, this.sfxGain, 0.3);
    window.setTimeout(() => {
      if (this.ctx && this.sfxGain) {
        this.playChimeTone(987.77, 0.2, this.sfxGain, 0.28);
      }
    }, 55);
  }

  public playDodge(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playWaveClear(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(freq, 0.24, this.sfxGain, 0.3);
        }
      }, i * 65);
    });
  }

  public playGiftPickup(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playChimeTone(698.46, 0.14, this.sfxGain, 0.28);
  }

  public playDeliverySuccess(streak: number): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const base = 523.25 + Math.min(streak, 6) * 42;
    this.playChimeTone(base, 0.18, this.sfxGain, 0.34);
    window.setTimeout(() => {
      if (this.ctx && this.sfxGain) {
        this.playChimeTone(base * 1.25, 0.22, this.sfxGain, 0.32);
      }
    }, 60);
    window.setTimeout(() => {
      if (this.ctx && this.sfxGain) {
        this.playChimeTone(base * 1.5, 0.28, this.sfxGain, 0.3);
      }
    }, 120);
  }

  public playWrongGift(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playChimeTone(220, 0.18, this.sfxGain, 0.3);
    window.setTimeout(() => {
      if (this.ctx && this.sfxGain) {
        this.playChimeTone(185, 0.22, this.sfxGain, 0.28);
      }
    }, 90);
  }

  public playAchievementUnlock(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      window.setTimeout(() => {
        if (this.ctx && this.sfxGain) {
          this.playChimeTone(n, 0.34, this.sfxGain, 0.38);
        }
      }, idx * 80);
    });
  }

  public playCosmeticEquip(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playChimeTone(659.25, 0.16, this.sfxGain, 0.32);
    window.setTimeout(() => {
      if (this.ctx && this.sfxGain) {
        this.playChimeTone(987.77, 0.22, this.sfxGain, 0.34);
      }
    }, 65);
  }

  public triggerHaptic(enabled: boolean, ms = 12): void {
    if (!enabled) {
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Haptics unavailable on this device
    }
  }

  public dispose(): void {
    this.stopMusicLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioManager = new AudioManager();
