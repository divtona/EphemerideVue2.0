// Profil d'affichage : adapte cadrage et budget de rendu au matériel.
// Remplace le test User-Agent par une détection multi-critères + palier adaptatif.

const TIERS = {
  high: {
    tier: 'high',
    zSpacing: 18,
    cameraBaseZ: 25,
    fov: 60,
    lateralRadius: 9.5,
    cardW: 7,
    cardH: 5,
    cardCanvasWidth: 512,
    particleCount: 3200,
    particleSize: 0.25,
    warpCount: 640,
    dprCap: 2,
    antialias: true,
    warp: true,
    grain: true,
    bloom: false
  },
  medium: {
    tier: 'medium',
    zSpacing: 22,
    cameraBaseZ: 26,
    fov: 66,
    lateralRadius: 2.9,
    cardW: 7.2,
    cardH: 5.1,
    cardCanvasWidth: 512,
    particleCount: 1000,
    particleSize: 0.36,
    warpCount: 240,
    dprCap: 1.5,
    antialias: false,
    warp: true,
    grain: true,
    bloom: false
  },
  low: {
    tier: 'low',
    zSpacing: 22,
    cameraBaseZ: 27,
    fov: 68,
    lateralRadius: 2.6,
    cardW: 7.0,
    cardH: 5.0,
    cardCanvasWidth: 384,
    particleCount: 480,
    particleSize: 0.42,
    warpCount: 0,
    dprCap: 1,
    antialias: false,
    warp: false,
    grain: false,
    bloom: false
  }
}

function detectTier() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'high'
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 620
  const memory = navigator.deviceMemory
  const cores = navigator.hardwareConcurrency
  const mobileLike = coarse || smallScreen || window.innerWidth <= 768

  if (!mobileLike) return 'high'
  if ((typeof memory === 'number' && memory <= 3) || (typeof cores === 'number' && cores <= 4) || smallScreen) {
    return 'low'
  }
  return 'medium'
}

export function createDisplayProfile() {
  const initialTier = detectTier()
  const base = { ...TIERS[initialTier] }
  const coarse = typeof window !== 'undefined'
    ? (window.matchMedia?.('(pointer: coarse)').matches ?? false)
    : false
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280

  const profile = {
    ...base,
    isTouchMobile: coarse || width <= 768,
    isPortrait: typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
    /** Dernier palier effectif (permet la dégradation progressive sans yo-yo). */
    appliedTier: initialTier,
    downgrade() {
      if (this.appliedTier === 'high') {
        this.appliedTier = 'medium'
      } else if (this.appliedTier === 'medium') {
        this.appliedTier = 'low'
      } else {
        return false
      }
      const next = TIERS[this.appliedTier]
      this.tier = next.tier
      this.particleCount = next.particleCount
      this.particleSize = next.particleSize
      this.warpCount = next.warpCount
      this.dprCap = next.dprCap
      this.warp = next.warp
      this.antialias = next.antialias
      this.grain = next.grain
      this.cardCanvasWidth = next.cardCanvasWidth
      return true
    }
  }

  return profile
}
