import { useUiStore } from '@/store/uiStore'

export type UiSoundKind =
  | 'click'
  | 'tab'
  | 'toggle'
  | 'themeLight'
  | 'themeDark'
  | 'lang'
  | 'send'
  | 'upload'
  | 'reset'
  | 'success'

let sharedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx()
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined)
  }
  return sharedAudioCtx
}

function shouldSuppressAudio(): boolean {
  if (typeof window === 'undefined') return true
  if (!useUiStore.getState().soundEnabled) return true
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return true
  }
  return false
}

function scheduleTone(
  ctx: AudioContext,
  startFreq: number,
  endFreq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine',
): void {
  const now = ctx.currentTime + startOffsetSec
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(startFreq, now)
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), now + durationSec)
  }

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.007)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + durationSec + 0.015)
}

/** Synthesizes crisp, distinct UI sound effects via Web Audio API without external audio files. */
export function playUiSound(kind: UiSoundKind, bypassMute = false): void {
  if (!bypassMute && shouldSuppressAudio()) return
  try {
    const ctx = getAudioContext()
    if (!ctx) return

    switch (kind) {
      case 'click':
        scheduleTone(ctx, 880, 560, 0, 0.036, 0.072, 'sine')
        scheduleTone(ctx, 1760, 1120, 0, 0.022, 0.024, 'sine')
        break

      case 'tab':
        scheduleTone(ctx, 520, 440, 0, 0.048, 0.072, 'triangle')
        break

      case 'toggle':
        scheduleTone(ctx, 560, 760, 0, 0.055, 0.078, 'sine')
        break

      case 'themeLight':
        scheduleTone(ctx, 440, 660, 0, 0.11, 0.075, 'sine')
        scheduleTone(ctx, 880, 1100, 0.045, 0.12, 0.052, 'triangle')
        break

      case 'themeDark':
        scheduleTone(ctx, 620, 310, 0, 0.14, 0.082, 'sine')
        scheduleTone(ctx, 293.66, 196, 0.04, 0.16, 0.06, 'triangle')
        break

      case 'lang':
        scheduleTone(ctx, 659.25, 659.25, 0, 0.045, 0.068, 'sine')
        scheduleTone(ctx, 830.61, 830.61, 0.042, 0.065, 0.068, 'sine')
        break

      case 'send':
        scheduleTone(ctx, 420, 860, 0, 0.07, 0.074, 'sine')
        break

      case 'upload':
        scheduleTone(ctx, 587.33, 587.33, 0, 0.07, 0.072, 'triangle')
        scheduleTone(ctx, 880, 987.77, 0.055, 0.11, 0.075, 'sine')
        break

      case 'reset':
        scheduleTone(ctx, 523.25, 440, 0, 0.065, 0.065, 'sine')
        scheduleTone(ctx, 392, 329.63, 0.055, 0.095, 0.06, 'sine')
        break

      case 'success':
        scheduleTone(ctx, 523.25, 523.25, 0, 0.11, 0.082, 'sine')
        scheduleTone(ctx, 659.25, 659.25, 0.06, 0.12, 0.082, 'sine')
        scheduleTone(ctx, 783.99, 783.99, 0.12, 0.15, 0.085, 'sine')
        scheduleTone(ctx, 1046.5, 1046.5, 0.18, 0.22, 0.065, 'triangle')
        break
    }
  } catch {
    // Ignore Web Audio restrictions cleanly
  }
}
