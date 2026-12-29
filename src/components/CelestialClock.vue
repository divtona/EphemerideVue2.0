<template>
  <div
    class="celestial-clock-container"
    :class="{ 'is-hidden': !visible }"
    :style="{ '--era-color': eraColor }"
  >
    <svg
      viewBox="0 0 800 800"
      class="celestial-clock-svg"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <!-- Brushed Gold / Brass -->
        <radialGradient id="goldGrad" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#fff9e6" />
          <stop offset="25%" stop-color="#f7d358" />
          <stop offset="65%" stop-color="#c8941e" />
          <stop offset="100%" stop-color="#5c3d06" />
        </radialGradient>

        <!-- Rose Gold / Copper -->
        <linearGradient id="copperGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f4b89c" />
          <stop offset="50%" stop-color="#b86b48" />
          <stop offset="100%" stop-color="#4d2413" />
        </linearGradient>

        <!-- Blued Steel (Horology) -->
        <linearGradient id="bluedSteelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#6fa8dc" />
          <stop offset="50%" stop-color="#1c4587" />
          <stop offset="100%" stop-color="#071630" />
        </linearGradient>

        <!-- Gunmetal / Iron -->
        <linearGradient id="ironGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#525866" />
          <stop offset="50%" stop-color="#1e222a" />
          <stop offset="100%" stop-color="#090b0e" />
        </linearGradient>

        <!-- Crystal Glass Specular -->
        <linearGradient id="glassSpec" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="rgba(255,255,255,0.14)" />
          <stop offset="45%" stop-color="rgba(255,255,255,0.02)" />
          <stop offset="100%" stop-color="rgba(255,255,255,0)" />
        </linearGradient>

        <!-- Realistic Drop Shadow -->
        <filter id="dropShadow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000000" flood-opacity="0.75" />
        </filter>

        <!-- Ambient Golden Glow -->
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="blur" />
          <feColorMatrix
            in="blur"
            type="matrix"
            values="0 0 0 0 1  0 0 0 0 0.8  0 0 0 0 0.25  0 0 0 0.65 0"
            result="glow"
          />
          <feBlend in="SourceGraphic" in2="glow" mode="screen" />
        </filter>
      </defs>

      <!-- Outer Bezel (Skeletonized so 3D corridor remains visible) -->
      <circle
        cx="400"
        cy="400"
        r="388"
        fill="none"
        stroke="url(#ironGrad)"
        stroke-width="18"
        filter="url(#dropShadow)"
      />
      <circle
        cx="400"
        cy="400"
        r="378"
        fill="none"
        stroke="url(#goldGrad)"
        stroke-width="2"
        opacity="0.7"
      />
      <!-- Halo d'époque -->
      <circle
        class="era-aura"
        cx="400"
        cy="400"
        r="390"
        fill="none"
        :stroke="eraColor"
        stroke-width="2.5"
        opacity="0.5"
        filter="url(#glow)"
      />
      <circle
        class="era-aura"
        cx="400"
        cy="400"
        r="322"
        fill="none"
        :stroke="eraColor"
        stroke-width="1"
        stroke-dasharray="2 10"
        opacity="0.6"
      />

      <!-- Rotating Year & Degree Ring (Gold) -->
      <g ref="yearRingRef" transform-origin="400 400">
        <circle
          cx="400"
          cy="400"
          r="352"
          fill="none"
          stroke="url(#goldGrad)"
          stroke-width="32"
          opacity="0.88"
          filter="url(#dropShadow)"
        />
        <circle
          cx="400"
          cy="400"
          r="336"
          fill="none"
          stroke="rgba(0,0,0,0.45)"
          stroke-width="1.5"
        />
        <g v-for="i in 24" :key="`tick-${i}`" :transform="`rotate(${i * 15}, 400, 400)`">
          <line
            x1="400"
            y1="32"
            x2="400"
            y2="46"
            stroke="#1a1200"
            stroke-width="2.5"
          />
          <text
            v-if="i % 2 === 0"
            x="400"
            y="62"
            fill="#1a1200"
            font-size="13"
            font-weight="900"
            font-family="Georgia, serif"
            text-anchor="middle"
          >
            {{ i * 100 }}
          </text>
        </g>
      </g>

      <!-- Fine Vernier / Astrolabe Rete Ring -->
      <circle
        cx="400"
        cy="400"
        r="310"
        fill="none"
        stroke="rgba(255, 204, 51, 0.22)"
        stroke-width="1"
        stroke-dasharray="4 6"
      />

      <!-- Skeletonized Interlocking Mechanical Gears -->
      <!-- Main Escapement Gear -->
      <g ref="gearLargeRef" transform-origin="400 400" opacity="0.55">
        <path
          :d="largeGearPath"
          fill="none"
          stroke="url(#ironGrad)"
          stroke-width="10"
          filter="url(#dropShadow)"
        />
        <circle cx="400" cy="400" r="220" fill="none" stroke="url(#copperGrad)" stroke-width="3" />
        <line x1="400" y1="180" x2="400" y2="620" stroke="url(#ironGrad)" stroke-width="4" />
        <line x1="180" y1="400" x2="620" y2="400" stroke="url(#ironGrad)" stroke-width="4" />
      </g>

      <!-- Secondary Brass Gear (Right) -->
      <g ref="gearSmallRef" transform-origin="570 400" opacity="0.72">
        <path
          :d="smallGearPath"
          fill="none"
          stroke="url(#goldGrad)"
          stroke-width="6"
          filter="url(#dropShadow)"
        />
        <circle cx="570" cy="400" r="46" fill="none" stroke="url(#goldGrad)" stroke-width="2" />
        <circle cx="570" cy="400" r="8" fill="url(#bluedSteelGrad)" />
      </g>

      <!-- Balance Wheel (Left) -->
      <g ref="gearTinyRef" transform-origin="230 400" opacity="0.72">
        <path
          :d="tinyGearPath"
          fill="none"
          stroke="url(#copperGrad)"
          stroke-width="5"
          filter="url(#dropShadow)"
        />
        <circle cx="230" cy="400" r="30" fill="none" stroke="url(#copperGrad)" stroke-width="1.5" />
        <circle cx="230" cy="400" r="6" fill="url(#goldGrad)" />
      </g>

      <!-- Blued-Steel Chronometer Needle (Scroll Scrubbed) -->
      <g ref="needleRef" transform-origin="400 400" filter="url(#dropShadow)">
        <line
          x1="400"
          y1="440"
          x2="400"
          y2="92"
          stroke="url(#bluedSteelGrad)"
          stroke-width="6"
          stroke-linecap="round"
        />
        <polygon points="400,76 390,108 410,108" fill="url(#goldGrad)" />
        <circle cx="400" cy="440" r="9" fill="url(#goldGrad)" />
      </g>

      <!-- Center Ruby Jewel & Gold Chaton -->
      <circle cx="400" cy="400" r="22" fill="url(#goldGrad)" filter="url(#dropShadow)" />
      <circle cx="400" cy="400" r="10" fill="#8b0029" />
      <circle cx="397" cy="397" r="3" fill="rgba(255,255,255,0.65)" />

      <!-- Subtle Sapphire Crystal Specular Reflection -->
      <ellipse
        cx="310"
        cy="250"
        rx="220"
        ry="110"
        transform="rotate(-25, 310, 250)"
        fill="url(#glassSpec)"
        pointer-events="none"
      />
    </svg>

    <div class="clock-overlay-text">
      <div class="year-display">{{ currentYear }}</div>
      <div class="era-label" :style="{ color: eraColor }">{{ eraLabel }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import gsap from 'gsap'
import { getEraForYear } from '../config/eras.js'
import { useReducedMotion } from '../utils/reducedMotion.js'

const props = defineProps({
  progress: { type: Number, default: 0 },
  currentYear: { type: String, default: '' },
  visible: { type: Boolean, default: true }
})

const yearRingRef = ref(null)
const gearLargeRef = ref(null)
const gearSmallRef = ref(null)
const gearTinyRef = ref(null)
const needleRef = ref(null)
const reducedMotion = useReducedMotion()

/**
 * Generates a mathematically accurate SVG gear path centered at (cx, cy).
 */
function buildGearPath(cx, cy, innerR, outerR, teeth) {
  const step = (Math.PI * 2) / teeth
  let d = ''
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step
    const a1 = a0 + step * 0.2
    const a2 = a0 + step * 0.3
    const a3 = a0 + step * 0.7
    const a4 = a0 + step * 0.8

    const p0x = cx + Math.cos(a0) * innerR
    const p0y = cy + Math.sin(a0) * innerR
    const p1x = cx + Math.cos(a1) * innerR
    const p1y = cy + Math.sin(a1) * innerR
    const p2x = cx + Math.cos(a2) * outerR
    const p2y = cy + Math.sin(a2) * outerR
    const p3x = cx + Math.cos(a3) * outerR
    const p3y = cy + Math.sin(a3) * outerR
    const p4x = cx + Math.cos(a4) * innerR
    const p4y = cy + Math.sin(a4) * innerR

    d += i === 0 ? `M ${p0x.toFixed(2)} ${p0y.toFixed(2)} ` : `L ${p0x.toFixed(2)} ${p0y.toFixed(2)} `
    d += `L ${p1x.toFixed(2)} ${p1y.toFixed(2)} `
    d += `L ${p2x.toFixed(2)} ${p2y.toFixed(2)} `
    d += `L ${p3x.toFixed(2)} ${p3y.toFixed(2)} `
    d += `L ${p4x.toFixed(2)} ${p4y.toFixed(2)} `
  }
  return d + 'Z'
}

const largeGearPath = computed(() => buildGearPath(400, 400, 245, 265, 36))
const smallGearPath = computed(() => buildGearPath(570, 400, 62, 74, 18))
const tinyGearPath = computed(() => buildGearPath(230, 400, 42, 52, 14))

const currentEra = computed(() => {
  const y = parseInt(props.currentYear, 10)
  return Number.isFinite(y) ? getEraForYear(y) : null
})

const eraLabel = computed(() => currentEra.value?.clockLabel || 'CHRONOS')
const eraColor = computed(() => currentEra.value?.color || '#f7d358')

// Setters quickTo réutilisés : plus aucune allocation de tween par frame de scroll.
let setters = null
function ensureSetters() {
  if (setters) return setters
  const q = (el, origin, duration) => (el
    ? gsap.quickTo(el, 'rotation', { duration, ease: 'power2.out', svgOrigin: origin })
    : () => {})
  setters = {
    needle: q(needleRef.value, '400 400', 0.45),
    ring: q(yearRingRef.value, '400 400', 0.7),
    large: q(gearLargeRef.value, '400 400', 0.6),
    small: q(gearSmallRef.value, '570 400', 0.4),
    tiny: q(gearTinyRef.value, '230 400', 0.35)
  }
  return setters
}

function targetsList() {
  return [
    needleRef.value,
    yearRingRef.value,
    gearLargeRef.value,
    gearSmallRef.value,
    gearTinyRef.value
  ].filter(Boolean)
}

function updateClock(p) {
  if (!needleRef.value) return
  if (reducedMotion.value) {
    gsap.killTweensOf(targetsList())
    gsap.set(needleRef.value, { rotation: p * 360 * 5, svgOrigin: '400 400' })
    gsap.set(yearRingRef.value, { rotation: -p * 360, svgOrigin: '400 400' })
    gsap.set(gearLargeRef.value, { rotation: p * 360 * 2, svgOrigin: '400 400' })
    gsap.set(gearSmallRef.value, { rotation: -p * 360 * 6, svgOrigin: '570 400' })
    gsap.set(gearTinyRef.value, { rotation: p * 360 * 10, svgOrigin: '230 400' })
    return
  }
  const s = ensureSetters()
  s.needle(p * 360 * 5)
  s.ring(-p * 360)
  s.large(p * 360 * 2)
  s.small(-p * 360 * 6)
  s.tiny(p * 360 * 10)
}

onMounted(() => {
  updateClock(props.progress)
})

watch(() => props.progress, (newProgress) => {
  updateClock(newProgress)
})

onBeforeUnmount(() => {
  const targets = targetsList()
  if (targets.length > 0) {
    gsap.killTweensOf(targets)
  }
  setters = null
})
</script>

<style scoped>
.celestial-clock-container {
  position: absolute;
  bottom: 20px;
  left: 20px;
  width: 260px;
  height: 260px;
  pointer-events: none;
  transition: opacity 0.5s ease, transform 0.5s ease;
  z-index: 4;
  opacity: 0.94;
  filter: drop-shadow(0 10px 28px rgba(0, 0, 0, 0.7));
}

.celestial-clock-container.is-hidden {
  opacity: 0.15;
  transform: scale(0.92);
}

.celestial-clock-svg {
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 8px 24px rgba(0, 0, 0, 0.75));
}

.era-aura {
  transition: stroke 0.8s ease;
}

@media (max-width: 768px) {
  .era-aura {
    display: none;
  }
}

.clock-overlay-text {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  color: #fff;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.95), 0 0 14px rgba(255, 204, 51, 0.35);
  font-family: 'Georgia', serif;
}

.year-display {
  font-size: 1.75rem;
  font-weight: 900;
  letter-spacing: 2px;
  color: #f7d358;
}

.era-label {
  font-size: 0.55rem;
  letter-spacing: 3px;
  text-transform: uppercase;
  opacity: 0.85;
  margin-top: 2px;
}

@media (max-width: 768px) {
  .celestial-clock-container {
    width: 124px;
    height: 124px;
    bottom: auto;
    top: auto;
    left: 10px;
    bottom: calc(180px + env(safe-area-inset-bottom));
    opacity: 0.85;
  }
  .year-display {
    font-size: 1rem;
  }
  .era-label {
    font-size: 0.4rem;
    letter-spacing: 1.5px;
  }
}
</style>
