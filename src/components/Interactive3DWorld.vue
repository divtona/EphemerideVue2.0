<template>
  <div
    class="interactive-3d-world"
    :class="[
      `tier-${uiTier}`,
      { 'is-focused': Boolean(selectedNode), 'is-loading': loading, 'is-paused': paused }
    ]"
    ref="containerRef"
    :style="{ '--era-color': currentEra?.color || '#f7d358' }"
    @wheel="handleWheelEvent"
    @touchstart="onTouchStart"
    @touchmove="onTouchMove"
    @pointerleave="onPointerLeave"
  >
    <!-- 3D Canvas -->
    <canvas
      v-show="!webglUnavailable"
      ref="canvasRef"
      role="img"
      :aria-label="canvasAriaLabel"
      @click="onClickCanvas"
      @pointermove="onPointerMoveRaycast"
    ></canvas>

    <!-- Overlays cinéma (vignette, grain, saut temporel) -->
    <div
      v-if="!webglUnavailable"
      class="cinema-overlay"
      :class="{ 'no-grain': uiTier === 'low' }"
      aria-hidden="true"
    >
      <div class="cinema-vignette"></div>
      <div class="cinema-grain"></div>
      <div class="cinema-scanlines"></div>
    </div>

    <div
      v-if="!webglUnavailable && timeJumpActive"
      :key="timeJumpKey"
      class="time-jump-overlay"
      aria-hidden="true"
    ></div>

    <div
      v-if="!webglUnavailable && eraFlash"
      :key="eraFlashKey"
      class="era-flash"
      :style="{ '--flash-color': eraFlashColor }"
      aria-hidden="true"
    ></div>

    <div v-if="!webglUnavailable && loading" class="scene-loading" aria-hidden="true">
      <span class="scene-loading-ring"></span>
      <span class="scene-loading-text">Voyage en cours…</span>
    </div>

    <!-- Fallback accessible lorsque WebGL est indisponible -->
    <section
      v-if="webglUnavailable"
      class="webgl-fallback"
      aria-label="Chronologie des événements (affichage simplifié sans 3D)"
    >
      <h2 class="webgl-fallback-title">Affichage simplifié</h2>
      <p class="webgl-fallback-notice">
        La scène 3D n'est pas disponible sur cet appareil ou ce navigateur.
        Voici les événements de la date sélectionnée, dans l'ordre chronologique.
      </p>
      <p v-if="loading" class="webgl-fallback-status" role="status">Chargement des archives…</p>
      <p v-else-if="error" class="webgl-fallback-status webgl-fallback-error" role="alert">{{ error }}</p>
      <p v-else-if="sortedEvents.length === 0" class="webgl-fallback-status">Aucun événement à afficher.</p>
      <ol v-else class="webgl-fallback-list">
        <li
          v-for="(ev, index) in sortedEvents"
          :key="ev.id || `${ev.type}-${ev.year}-${index}`"
          class="webgl-fallback-item"
        >
          <div class="webgl-fallback-meta">
            <strong>{{ ev.year }}</strong>
            <span>{{ ev.type === 'births' ? 'Naissance' : ev.type === 'deaths' ? 'Décès' : 'Événement' }}</span>
          </div>
          <p class="webgl-fallback-text">{{ ev.text }}</p>
          <a
            v-if="ev.pages?.[0]?.wiki_url"
            :href="ev.pages[0].wiki_url"
            target="_blank"
            rel="noopener noreferrer"
            class="webgl-fallback-link"
          >
            Consulter sur Wikipédia
          </a>
        </li>
      </ol>
    </section>

    <!-- Annonce discrète pour lecteurs d'écran -->
    <div class="sr-only" role="status" aria-live="polite">{{ liveAnnouncement }}</div>

    <!-- Horloge céleste mécanique -->
    <CelestialClock
      v-show="!webglUnavailable"
      :progress="scrollProgress"
      :current-year="currentYearLabel"
      :visible="!selectedNode"
    />

    <!-- Editorial HUD overlay -->
    <TimelineHud
      :progress="scrollProgress"
      :total-count="sortedEvents.length"
      :current-index="currentIndex"
      :current-year-label="currentYearLabel"
      :selected-node="selectedNode"
      :active-event="activeEvent"
      :iso-date="isoDate"
      :active-category="activeCategory"
      :loading="loading"
      :error="error"
      :has-scrolled="hasScrolled"
      :era-markers="eraMarkers"
      @scroll-top="onScrollTop"
      @scroll-bottom="onScrollBottom"
      @set-progress="onSetProgress"
      @unselect="closeFocus"
      @prev-day="$emit('prev-day')"
      @next-day="$emit('next-day')"
      @today="$emit('today')"
      @change-date="(d) => $emit('change-date', d)"
      @update:category="(c) => $emit('update:category', c)"
      @toggle-bookmarks="$emit('toggle-bookmarks')"
      @retry="$emit('retry')"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import * as THREE from 'three'
import gsap from 'gsap'
import { useTimelineScroll } from '../composables/useTimelineScroll.js'
import { ERAS, getEraForYear } from '../config/eras.js'
import { useReducedMotion } from '../utils/reducedMotion.js'
import { createDisplayProfile } from '../utils/displayProfile.js'
import {
  sortEventsChronologically,
  getCardWindowIndices,
  getCardVisibility
} from '../utils/timeline.js'
import TimelineHud from './TimelineHud.vue'
import CelestialClock from './CelestialClock.vue'

const props = defineProps({
  events: { type: Array, default: () => [] },
  isoDate: { type: String, default: '' },
  activeCategory: { type: String, default: 'all' },
  loading: { type: Boolean, default: false },
  error: { type: String, default: null },
  paused: { type: Boolean, default: false }
})

defineEmits([
  'prev-day',
  'next-day',
  'today',
  'change-date',
  'update:category',
  'toggle-bookmarks',
  'retry'
])

const containerRef = ref(null)
const canvasRef = ref(null)
const selectedNode = ref(null)
const hasScrolled = ref(false)
const webglUnavailable = ref(false)
const timeJumpActive = ref(false)
const timeJumpKey = ref(0)
const eraFlash = ref(false)
const eraFlashKey = ref(0)
const eraFlashColor = ref('#f7d358')

const reducedMotion = useReducedMotion()
const profile = createDisplayProfile()
const uiTier = ref(profile.tier)

let scene, camera, renderer, animationFrameId
let timelineGroup = null
let ambientLight = null
let pathLut = null
let portals = []
let corridorMaterials = []
const raycaster = new THREE.Raycaster()
const mouse = new THREE.Vector2()
let interactiveMeshes = []
let cardSlots = []
let cardLayout = null
let hoveredMesh = null

// État de focus (clic sur une carte = arrêt devant la « vitrine »)
let focusMesh = null
const focusState = { blend: 0 }
const tmpPoint = new THREE.Vector3()
const tmpLook = new THREE.Vector3()
const tmpNormal = new THREE.Vector3()
const tmpFocus = new THREE.Vector3()
let currentRoll = 0

// Scrollytelling
const scrollVelocity = ref(0)
let lastProgress = 0
let lastTime = 0
let lastFov = profile.fov

// Touch
let touchStartY = 0
let touchMoved = false

// Raycast coalescé dans la boucle de rendu
let pointerRaf = 0
let pendingPointer = null

// Parallaxe souris
const mouseParallax = { x: 0, y: 0 }

// Compteurs d'images pour la qualité adaptative
const frameStats = { elapsed: 0, frames: 0 }

// Timers d'overlays
let timeJumpTimer = null
let eraFlashTimer = null

// Chronologie complète triée : le HUD, le rail et la 3D partagent le même total.
// Seules les cartes 3D sont virtualisées (pool recyclé) pour borner mémoire et rendu.
const sortedEvents = computed(() => sortEventsChronologically(props.events))

// Unité de scroll = 1 événement (4 unités de scrollY abstraites)
const SCROLL_STEP = 4

const getZSpacing = () => profile.zSpacing

const isCompactLayout = () => {
  if (typeof window === 'undefined') return false
  return window.innerWidth <= 768 || profile.isTouchMobile
}

const {
  scrollProgress,
  currentScrollY,
  setProgress,
  reset: resetScroll,
  scrollToTop,
  scrollToBottom,
  handleWheel,
  handleKeydown,
  update: updateScroll
} = useTimelineScroll(sortedEvents, SCROLL_STEP)

const currentIndex = computed(() => {
  if (sortedEvents.value.length === 0) return 0
  const idx = Math.round(scrollProgress.value * (sortedEvents.value.length - 1))
  return Math.max(0, Math.min(sortedEvents.value.length - 1, idx))
})

const currentYearLabel = computed(() => {
  const ev = sortedEvents.value[currentIndex.value]
  return ev ? String(ev.year) : ''
})

const activeEvent = computed(() => sortedEvents.value[currentIndex.value] || null)

const currentEra = computed(() => {
  const y = parseInt(currentYearLabel.value, 10)
  return Number.isFinite(y) ? getEraForYear(y) : null
})

// Graduations d'époque cliquables sur le rail du HUD
const eraMarkers = computed(() => {
  const items = sortedEvents.value
  if (items.length === 0) return []
  const lastIndex = Math.max(items.length - 1, 1)
  return ERAS.map((era) => {
    const index = items.findIndex((item) => {
      const y = Number(item.year)
      return y >= era.minYear && y < era.maxYear
    })
    if (index === -1) return null
    return {
      id: era.id,
      label: era.label,
      color: era.color,
      ratio: items.length > 1 ? index / lastIndex : 0
    }
  }).filter(Boolean)
})

const canvasAriaLabel = computed(() => {
  const count = sortedEvents.value.length
  return count > 0
    ? `Corridor temporel 3D en perspective : ${count} événements historiques. Utilisez la molette, le glissement, les flèches du clavier ou le rail de progression pour voyager dans le temps.`
    : 'Corridor temporel 3D en perspective. Les événements de la date sélectionnée apparaîtront ici.'
})

const liveAnnouncement = computed(() => {
  if (props.loading) return 'Chargement des archives…'
  if (props.error) return props.error
  const node = selectedNode.value || activeEvent.value
  if (!node) return ''
  const type = node.type === 'births' ? 'Naissance' : node.type === 'deaths' ? 'Décès' : 'Événement'
  return `${node.year}, ${type} : ${node.text}`
})

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

const clamp01 = (v) => Math.max(0, Math.min(1, v))

const smoothstep = (v) => {
  const x = clamp01(v)
  return x * x * (3 - 2 * x)
}

const getColorByType = (type) => {
  switch (type) {
    case 'events': return '#4488ff'
    case 'births': return '#00ffcc'
    case 'deaths': return '#ffcc00'
    default: return '#ffffff'
  }
}

const TYPE_LABELS = {
  events: 'ÉVÉNEMENT',
  births: 'NAISSANCE',
  deaths: 'DÉCÈS'
}

const roundedRectPath = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

const wrapLines = (context, text, maxWidth, maxLines) => {
  const words = String(text ?? '').split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word
    if (context.measureText(testLine).width > maxWidth && line) {
      lines.push(line)
      line = word
      if (lines.length === maxLines) break
    } else {
      line = testLine
    }
  }
  if (line && lines.length < maxLines) lines.push(line)
  else if (line && lines.length === maxLines) {
    // Tronquer la dernière ligne si le texte continue
    let last = lines[lines.length - 1]
    while (context.measureText(`${last}…`).width > maxWidth && last.length > 1) {
      last = last.slice(0, -1)
    }
    lines[lines.length - 1] = `${last}…`
  }
  return lines
}

// ---------------------------------------------------------------------------
// LUT de la spline : échantillonnage O(1) sans allocations (A1)
// ---------------------------------------------------------------------------

const samplePath = (t, out = tmpPoint) => {
  if (!pathLut || pathLut.length === 0) return out.set(0, 0, 0)
  const max = pathLut.length - 1
  const f = clamp01(t) * max
  const i0 = Math.floor(f)
  const i1 = Math.min(max, i0 + 1)
  const a = f - i0
  const p0 = pathLut[i0]
  const p1 = pathLut[i1]
  return out.set(
    p0.x + (p1.x - p0.x) * a,
    p0.y + (p1.y - p0.y) * a,
    p0.z + (p1.z - p0.z) * a
  )
}

// ---------------------------------------------------------------------------
// Ambiances d'époque
// ---------------------------------------------------------------------------

let currentEraId = ''

const triggerEraFlash = (color) => {
  eraFlashColor.value = color
  eraFlashKey.value++
  eraFlash.value = true
  clearTimeout(eraFlashTimer)
  eraFlashTimer = setTimeout(() => { eraFlash.value = false }, 950)
}

const triggerTimeJump = () => {
  timeJumpKey.value++
  timeJumpActive.value = true
  clearTimeout(timeJumpTimer)
  timeJumpTimer = setTimeout(() => { timeJumpActive.value = false }, 900)
}

const killAmbianceTweens = () => {
  if (scene) {
    if (scene.background) gsap.killTweensOf(scene.background)
    if (scene.fog) {
      gsap.killTweensOf(scene.fog)
      if (scene.fog.color) gsap.killTweensOf(scene.fog.color)
    }
    const timeRiver = scene.userData.timeRiver
    if (timeRiver?.material?.color) gsap.killTweensOf(timeRiver.material.color)
    const warpField = scene.userData.warpField
    if (warpField?.material?.color) gsap.killTweensOf(warpField.material.color)
  }
  if (ambientLight) gsap.killTweensOf(ambientLight)
  corridorMaterials.forEach(m => gsap.killTweensOf(m.color))
  gsap.killTweensOf(focusState)
}

const applyEraAmbiance = (era, immediate = false) => {
  if (!scene || !era) return
  const bg = new THREE.Color(era.bgColor)
  const fogColor = new THREE.Color(era.fogColor)
  const particleColor = new THREE.Color(era.particleColor)
  const duration = immediate || reducedMotion.value ? 0.01 : 1.8

  gsap.to(scene.background, {
    r: bg.r, g: bg.g, b: bg.b, duration, overwrite: 'auto'
  })
  if (scene.fog) {
    gsap.to(scene.fog.color, {
      r: fogColor.r, g: fogColor.g, b: fogColor.b, duration, overwrite: 'auto'
    })
    gsap.to(scene.fog, { density: era.fogDensity, duration, overwrite: 'auto' })
  }
  if (ambientLight) {
    gsap.to(ambientLight, { intensity: era.ambientLight, duration, overwrite: 'auto' })
  }

  const timeRiver = scene.userData.timeRiver
  if (timeRiver?.material) {
    gsap.to(timeRiver.material.color, {
      r: particleColor.r, g: particleColor.g, b: particleColor.b, duration, overwrite: 'auto'
    })
  }
  const warpField = scene.userData.warpField
  if (warpField?.material) {
    gsap.to(warpField.material.color, {
      r: particleColor.r, g: particleColor.g, b: particleColor.b, duration, overwrite: 'auto'
    })
  }
  corridorMaterials.forEach((material) => {
    gsap.to(material.color, {
      r: particleColor.r, g: particleColor.g, b: particleColor.b, duration, overwrite: 'auto'
    })
  })
}

watch(currentEra, (era) => {
  if (!era || !scene) return
  if (era.id === currentEraId) return
  const hadPrevious = Boolean(currentEraId)
  currentEraId = era.id
  applyEraAmbiance(era)
  if (hadPrevious) triggerEraFlash(era.color)
})

// ---------------------------------------------------------------------------
// Cycle de vie
// ---------------------------------------------------------------------------

onMounted(() => {
  const initialized = initThree()
  if (!initialized) return
  window.addEventListener('resize', onWindowResize)
  window.addEventListener('keydown', onWindowKeydown)
  if (!profile.isTouchMobile) {
    window.addEventListener('mousemove', onMouseMove)
  }
})

onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrameId)
  cancelAnimationFrame(pointerRaf)
  pointerRaf = 0
  clearTimeout(timeJumpTimer)
  clearTimeout(eraFlashTimer)
  cancelPendingImages()
  window.removeEventListener('resize', onWindowResize)
  window.removeEventListener('keydown', onWindowKeydown)
  window.removeEventListener('mousemove', onMouseMove)

  killAmbianceTweens()
  disposeSceneResources()
  disposeParticleFields()

  if (scene) {
    scene.userData.mainSpline = null
  }
  if (renderer) {
    renderer.dispose()
    renderer.forceContextLoss?.()
  }
  renderer = null
  scene = null
  camera = null
  timelineGroup = null
  ambientLight = null
  pathLut = null
  focusMesh = null
  portals = []
  corridorMaterials = []
})

const disposeSceneResources = () => {
  if (!timelineGroup) return
  timelineGroup.traverse((child) => {
    if (child.isMesh || child.isLine || child.isPoints) {
      if (child.geometry) child.geometry.dispose()
      if (child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material]
        materials.forEach((material) => {
          if (material.map) material.map.dispose()
          material.dispose()
        })
      }
    }
  })
  while (timelineGroup.children.length > 0) {
    timelineGroup.remove(timelineGroup.children[0])
  }
  hoveredMesh = null
  interactiveMeshes = []
  cardSlots = []
  cardLayout = null
  focusMesh = null
  portals = []
  corridorMaterials = []
  if (containerRef.value) containerRef.value.style.cursor = 'default'
}

const disposeParticleFields = () => {
  if (!scene) return
  for (const key of ['timeRiver', 'warpField']) {
    const field = scene.userData[key]
    if (!field) continue
    scene.remove(field)
    field.geometry?.dispose()
    field.material?.dispose()
    scene.userData[key] = null
  }
}

// ---------------------------------------------------------------------------
// Initialisation Three.js
// ---------------------------------------------------------------------------

const initThree = () => {
  if (!containerRef.value || !canvasRef.value) return false

  const width = containerRef.value.clientWidth || window.innerWidth
  const height = containerRef.value.clientHeight || window.innerHeight

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x020408)
  scene.fog = new THREE.FogExp2(0x020408, 0.012)

  camera = new THREE.PerspectiveCamera(profile.fov, width / height, 0.1, 2400)
  camera.position.set(0, 0, profile.cameraBaseZ)
  lastFov = profile.fov

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.value,
      antialias: profile.antialias,
      alpha: false,
      powerPreference: 'high-performance'
    })
  } catch (e) {
    // Pas de contexte WebGL (navigateur/appareil non compatible, GPU bloqué…) :
    // on bascule sur la liste chronologique accessible.
    console.warn('[Interactive3DWorld] WebGL indisponible, affichage simplifié activé.', e)
    renderer = null
    scene = null
    camera = null
    webglUnavailable.value = true
    return false
  }
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.dprCap))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  ambientLight = new THREE.AmbientLight(0xffffff, 2.5)
  scene.add(ambientLight)

  // Rivière de particules le long du couloir
  const streamCount = Math.max(profile.particleCount, 520)
  const streamGeo = new THREE.BufferGeometry()
  const streamPos = new Float32Array(streamCount * 3)
  const streamSpeeds = new Float32Array(streamCount)
  const streamOffsets = new Float32Array(streamCount)
  for (let i = 0; i < streamCount; i++) {
    streamSpeeds[i] = 0.015 + Math.random() * 0.04
    streamOffsets[i] = Math.random() * 100
  }
  streamGeo.setAttribute('position', new THREE.BufferAttribute(streamPos, 3))
  streamGeo.setDrawRange(0, profile.particleCount)
  const streamMat = new THREE.PointsMaterial({
    color: 0x4488ff,
    size: profile.particleSize,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const timeRiver = new THREE.Points(streamGeo, streamMat)
  timeRiver.userData = { speeds: streamSpeeds, offsets: streamOffsets }
  timeRiver.frustumCulled = false
  scene.add(timeRiver)
  scene.userData.timeRiver = timeRiver

  timelineGroup = new THREE.Group()
  scene.add(timelineGroup)
  containerRef.value.dataset.compact = isCompactLayout() ? '1' : '0'

  buildTimeline()
  createWarpField()

  const initialEra = currentEra.value || getEraForYear(new Date().getFullYear())
  currentEraId = initialEra.id
  applyEraAmbiance(initialEra, true)
  updateTimeRiver(nowMs() / 1000, 0)

  lastTime = nowMs()
  animate()
  return true
}

const onMouseMove = (e) => {
  mouseParallax.x = (e.clientX / window.innerWidth - 0.5) * 4
  mouseParallax.y = (e.clientY / window.innerHeight - 0.5) * 4
}

const onWindowResize = () => {
  if (!containerRef.value || !renderer || !camera) return
  const width = containerRef.value.clientWidth
  const height = containerRef.value.clientHeight
  const wasCompact = containerRef.value.dataset.compact === '1'
  const isCompact = isCompactLayout()
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.dprCap))
  renderer.setSize(width, height)
  containerRef.value.dataset.compact = isCompact ? '1' : '0'
  if (wasCompact !== isCompact) {
    // Rotation / redimensionnement changent le cadrage du couloir
    resetFocusImmediate()
    buildTimeline()
  }
}

const selectMesh = (mesh) => {
  if (!mesh) return
  selectedNode.value = mesh.userData.item
  focusMesh = mesh
  gsap.killTweensOf(focusState)
  gsap.to(focusState, {
    blend: 1,
    duration: reducedMotion.value ? 0.01 : 0.75,
    ease: 'power3.out',
    overwrite: 'auto'
  })
}

const closeFocus = () => {
  if (!selectedNode.value && !focusMesh) return
  selectedNode.value = null
  gsap.killTweensOf(focusState)
  gsap.to(focusState, {
    blend: 0,
    duration: reducedMotion.value ? 0.01 : 0.5,
    ease: 'power2.inOut',
    overwrite: 'auto',
    onComplete: () => {
      focusMesh = null
    }
  })
}

const resetFocusImmediate = () => {
  gsap.killTweensOf(focusState)
  focusState.blend = 0
  focusMesh = null
  selectedNode.value = null
}

// ---------------------------------------------------------------------------
// Construction de la scène
// ---------------------------------------------------------------------------

let buildGeneration = 0
let pendingImages = []
let lastBuiltSignature = ''

const cancelPendingImages = () => {
  buildGeneration++
  pendingImages.forEach((img) => {
    img.onload = null
    img.onerror = null
  })
  pendingImages = []
}

const releasePendingImage = (img) => {
  img.onload = null
  img.onerror = null
  pendingImages = pendingImages.filter(pending => pending !== img)
}

const buildTimelineSignature = (items, iso, category) => {
  return `${iso}|${category}|${items.map(item =>
    `${item.id || ''}:${item.year}:${item.pages?.[0]?.thumbnail ? 1 : 0}`
  ).join(',')}`
}

// Taille du pool de cartes recyclées : couvre toute la plage visible
// (proche → lointaine) sans jamais instancier une carte par événement.
const getCardPoolSize = (compact) => (compact ? 12 : 14)

const drawCardFace = (ctx, item, image, layout) => {
  const { renderScale } = layout
  const typeColor = getColorByType(item.type)
  const typeLabel = TYPE_LABELS[item.type] || 'ARCHIVE'

  ctx.save()
  ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0)
  ctx.clearRect(0, 0, 512, 360)

  // Fond profond avec halo coloré
  const bgGrad = ctx.createRadialGradient(256, 170, 30, 256, 180, 340)
  bgGrad.addColorStop(0, 'rgba(27, 36, 58, 0.98)')
  bgGrad.addColorStop(0.62, 'rgba(13, 18, 29, 0.98)')
  bgGrad.addColorStop(1, 'rgba(5, 7, 12, 0.99)')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, 512, 360)

  // Liseré lumineux supérieur
  const topGlow = ctx.createLinearGradient(0, 0, 512, 0)
  topGlow.addColorStop(0, 'rgba(255,255,255,0)')
  topGlow.addColorStop(0.5, typeColor)
  topGlow.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = topGlow
  ctx.fillRect(0, 0, 512, 3)

  // Cadre néon
  ctx.save()
  ctx.shadowColor = typeColor
  ctx.shadowBlur = 18
  ctx.strokeStyle = typeColor
  ctx.lineWidth = 4
  roundedRectPath(ctx, 4, 4, 504, 352, 16)
  ctx.stroke()
  ctx.restore()

  // Cadre interne
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'
  ctx.lineWidth = 1
  roundedRectPath(ctx, 16, 16, 480, 328, 10)
  ctx.stroke()

  // Pastille année
  ctx.fillStyle = typeColor
  roundedRectPath(ctx, 28, 27, 132, 44, 10)
  ctx.fill()
  ctx.fillStyle = '#05090f'
  ctx.font = '900 27px "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(item.year ?? '—'), 94, 50)

  // Catégorie (français)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
  ctx.font = 'bold 13px "Segoe UI", sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText(typeLabel, 482, 50)

  // Séparateur
  ctx.beginPath()
  ctx.moveTo(28, 88)
  ctx.lineTo(484, 88)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
  ctx.lineWidth = 1
  ctx.stroke()

  let textStartX = 30
  let textWidth = 452

  // Vignette Wikipédia plus généreuse et lisible
  if (image) {
    const box = { x: 30, y: 106, w: 150, h: 186 }
    ctx.save()
    roundedRectPath(ctx, box.x, box.y, box.w, box.h, 8)
    ctx.clip()
    const iw = image.naturalWidth || image.width || box.w
    const ih = image.naturalHeight || image.height || box.h
    const cover = Math.max(box.w / iw, box.h / ih)
    const sw = box.w / cover
    const sh = box.h / cover
    const sx = (iw - sw) / 2
    const sy = (ih - sh) / 2
    ctx.drawImage(image, sx, sy, sw, sh, box.x, box.y, box.w, box.h)
    const shade = ctx.createLinearGradient(0, box.y + box.h * 0.55, 0, box.y + box.h)
    shade.addColorStop(0, 'rgba(0,0,0,0)')
    shade.addColorStop(1, 'rgba(0,0,0,0.55)')
    ctx.fillStyle = shade
    ctx.fillRect(box.x, box.y, box.w, box.h)
    ctx.restore()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
    ctx.lineWidth = 1.5
    roundedRectPath(ctx, box.x, box.y, box.w, box.h, 8)
    ctx.stroke()
    textStartX = 198
    textWidth = 286
  }

  // Titre sur 2 lignes max
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.font = 'bold 24px Georgia, serif'
  const title = item.pages?.[0]?.title || 'Récit historique'
  const titleLines = wrapLines(ctx, title, textWidth, 2)
  let cursorY = 106
  titleLines.forEach((line) => {
    ctx.fillText(line, textStartX, cursorY)
    cursorY += 29
  })

  // Texte avec limite de lignes selon l'espace restant
  cursorY += 6
  const bodyY = cursorY
  const maxBodyLines = Math.max(2, Math.floor((332 - bodyY) / 24))
  ctx.fillStyle = '#cbd5e1'
  ctx.font = '18px Georgia, serif'
  const bodyLines = wrapLines(ctx, item.text || '', textWidth, maxBodyLines)
  bodyLines.forEach((line, lineIndex) => {
    ctx.fillText(line, textStartX, bodyY + lineIndex * 24)
  })

  // Finition holographique (scanlines)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)'
  for (let i = 0; i < 360; i += 4) {
    ctx.fillRect(0, i, 512, 1)
  }
  ctx.restore()
}

const createCardSlot = (layout, generation) => {
  const canvas = document.createElement('canvas')
  canvas.width = layout.canvasWidth
  canvas.height = layout.canvasHeight
  const ctx = canvas.getContext('2d')

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() ?? 1)

  const geometry = new THREE.PlaneGeometry(layout.cardW, layout.cardH)
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })

  const mesh = new THREE.Mesh(geometry, material)
  mesh.visible = false
  timelineGroup.add(mesh)
  interactiveMeshes.push(mesh)

  return {
    mesh,
    ctx,
    texture,
    item: null,
    index: -1,
    image: null,
    loadToken: 0,
    generation
  }
}

const paintCardSlot = (slot) => {
  if (!slot.item || !cardLayout) return
  drawCardFace(slot.ctx, slot.item, slot.image, cardLayout)
  slot.texture.needsUpdate = true
}

const assignCardSlot = (slot, index) => {
  const items = sortedEvents.value
  const item = items[index]
  const layout = cardLayout
  if (!item || !layout) return

  // Invalide tout chargement d'image encore en cours pour cet emplacement.
  slot.loadToken += 1
  const token = slot.loadToken
  slot.index = index
  slot.item = item
  slot.image = null

  const z = index * -layout.zSpacing
  samplePath(index / Math.max(items.length, 1), tmpPoint)
  const side = index % 2 === 0 ? 1 : -1
  const baseRadius = layout.compact
    ? profile.lateralRadius
    : profile.lateralRadius + (index % 3) * 1.15
  const x = tmpPoint.x + side * baseRadius
  const y = tmpPoint.y + (layout.compact ? 0 : Math.sin(index * 1.7) * 2.1)

  const mesh = slot.mesh
  mesh.position.set(x, y, z)
  // Orientée vers l'avant du couloir pour être lisible en approchant
  mesh.lookAt(tmpPoint.x, tmpPoint.y, z + (layout.compact ? 16 : 14))
  mesh.scale.setScalar(1)
  mesh.material.opacity = 0
  mesh.visible = false
  mesh.userData = {
    item,
    index,
    typeColor: getColorByType(item.type),
    basePosition: new THREE.Vector3(x, y, z),
    phase: index * 0.9
  }

  paintCardSlot(slot)

  const thumbnail = item.pages?.[0]?.thumbnail
  if (!thumbnail) return

  const generation = slot.generation
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    releasePendingImage(img)
    if (slot.loadToken !== token || generation !== buildGeneration || slot.item !== item) return
    slot.image = img
    paintCardSlot(slot)
  }
  img.onerror = () => {
    releasePendingImage(img)
  }
  pendingImages.push(img)
  img.src = thumbnail
}

const releaseCardSlot = (slot) => {
  slot.loadToken += 1
  slot.item = null
  slot.index = -1
  slot.image = null
  slot.mesh.visible = false
  slot.mesh.material.opacity = 0
  slot.mesh.userData.item = null
  slot.mesh.userData.index = -1
  if (hoveredMesh === slot.mesh) hoveredMesh = null
}

/**
 * Aligne le pool sur la fenêtre [index courant - 2, index courant + 11] environ.
 * Les emplacements déjà affectés à un index de la fenêtre sont conservés ;
 * seuls les entrants sont repeints (un seul par événement en défilement fluide).
 */
const syncCardWindow = () => {
  if (!cardLayout || cardSlots.length === 0) return
  const items = sortedEvents.value
  const pinnedIndex = focusMesh ? focusMesh.userData.index : null
  const desired = getCardWindowIndices(items.length, currentIndex.value, cardSlots.length, pinnedIndex)
  const desiredSet = new Set(desired)

  const kept = new Map()
  const freeSlots = []
  const focusSlot = focusMesh ? cardSlots.find(slot => slot.mesh === focusMesh) : null

  if (focusSlot && desiredSet.has(focusSlot.index) && focusSlot.item === items[focusSlot.index]) {
    kept.set(focusSlot.index, focusSlot)
  }

  for (const slot of cardSlots) {
    if (slot === focusSlot) continue
    const index = slot.index
    if (index >= 0 && desiredSet.has(index) && !kept.has(index) && slot.item === items[index]) {
      kept.set(index, slot)
    } else {
      freeSlots.push(slot)
    }
  }

  let cursor = 0
  for (const index of desired) {
    if (kept.has(index)) continue
    const slot = freeSlots[cursor]
    if (!slot) break
    cursor += 1
    assignCardSlot(slot, index)
  }
  for (; cursor < freeSlots.length; cursor++) {
    releaseCardSlot(freeSlots[cursor])
  }
}

const buildTimeline = () => {
  if (!timelineGroup || !scene) return
  cancelPendingImages()
  const generation = buildGeneration
  disposeSceneResources()

  const items = sortedEvents.value
  const total = Math.max(items.length, 1)
  const zSpacing = getZSpacing()
  const compact = isCompactLayout()

  // LUT équirépartie : fin des milliers de getPointAt() par frame (A1)
  const curvePoints = []
  for (let i = -5; i < total + 10; i++) {
    curvePoints.push(new THREE.Vector3(
      Math.sin(i * 0.25) * 8,
      Math.cos(i * 0.25) * 8,
      i * -zSpacing
    ))
  }
  const spline = new THREE.CatmullRomCurve3(curvePoints)
  scene.userData.mainSpline = spline
  pathLut = spline.getSpacedPoints(512)

  buildCorridorRails(compact)

  // Portails d'époque positionnés sur les années réelles
  if (items.length > 0) {
    ERAS.forEach((era) => {
      const index = items.findIndex((item) => {
        const y = Number(item.year)
        return y >= era.minYear && y < era.maxYear
      })
      if (index === -1) return
      addEraPortal(index, era, items.length)
    })
  }

  const canvasWidth = profile.cardCanvasWidth
  const canvasHeight = Math.round(canvasWidth * (360 / 512))
  const cardW = compact ? Math.max(profile.cardW, 7.2) : profile.cardW
  const cardH = cardW * (360 / 512)

  cardLayout = {
    total,
    zSpacing,
    compact,
    canvasWidth,
    canvasHeight,
    renderScale: canvasWidth / 512,
    cardW,
    cardH
  }

  // Pool borné : seules les cartes de la fenêtre courante sont peintes et chargées.
  const poolSize = Math.min(getCardPoolSize(compact), items.length)
  for (let i = 0; i < poolSize; i++) {
    cardSlots.push(createCardSlot(cardLayout, generation))
  }
  syncCardWindow()

  lastBuiltSignature = buildTimelineSignature(items, props.isoDate, props.activeCategory)
  if (scene.userData.timeRiver) {
    updateTimeRiver(nowMs() / 1000, 0)
  }
}

const buildCorridorRails = (compact) => {
  if (!pathLut || !timelineGroup) return
  const halfWidth = compact ? 4.9 : 12.5
  const offsets = [
    [-halfWidth, -halfWidth],
    [halfWidth, -halfWidth],
    [-halfWidth, halfWidth],
    [halfWidth, halfWidth]
  ]
  const samples = 140
  offsets.forEach(([ox, oy]) => {
    const points = []
    for (let i = 0; i <= samples; i++) {
      const t = i / samples
      samplePath(t, tmpPoint)
      points.push(new THREE.Vector3(tmpPoint.x + ox, tmpPoint.y + oy, tmpPoint.z))
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points)
    const mat = new THREE.LineBasicMaterial({
      color: 0x66a3ff,
      transparent: true,
      opacity: compact ? 0.28 : 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
    const line = new THREE.Line(geo, mat)
    line.frustumCulled = false
    timelineGroup.add(line)
    corridorMaterials.push(mat)
  })
}

const addEraPortal = (index, era, itemCount) => {
  const zSpacing = getZSpacing()
  const compact = isCompactLayout()
  const z = index * -zSpacing + (compact ? 4 : 8)
  samplePath(index / Math.max(itemCount, 1), tmpPoint)

  const portal = new THREE.Group()
  portal.position.set(tmpPoint.x, tmpPoint.y, z)

  const ringRadius = compact ? 5.4 : 12.2
  const ringColor = new THREE.Color(era.color)

  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, 0.14, 10, 96), ringMat)

  const innerMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(ringRadius - 0.55, 0.05, 8, 96),
    innerMat
  )

  // Étiquette d'époque en français
  const labelCanvas = document.createElement('canvas')
  labelCanvas.width = 1024
  labelCanvas.height = 256
  const ctx = labelCanvas.getContext('2d')
  ctx.clearRect(0, 0, 1024, 256)
  ctx.fillStyle = 'rgba(8, 12, 20, 0.62)'
  roundedRectPath(ctx, 40, 46, 944, 164, 22)
  ctx.fill()
  ctx.strokeStyle = era.color
  ctx.lineWidth = 4
  roundedRectPath(ctx, 40, 46, 944, 164, 22)
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#FFFFFF'
  let fontSize = 76
  ctx.font = `900 ${fontSize}px Georgia, serif`
  const title = era.label.toUpperCase()
  while (ctx.measureText(title).width > 860 && fontSize > 40) {
    fontSize -= 4
    ctx.font = `900 ${fontSize}px Georgia, serif`
  }
  ctx.fillText(title, 512, 112)
  ctx.fillStyle = era.color
  ctx.font = '600 30px "Segoe UI", sans-serif'
  ctx.fillText(era.period, 512, 174)

  const labelTexture = new THREE.CanvasTexture(labelCanvas)
  labelTexture.colorSpace = THREE.SRGBColorSpace
  const labelMat = new THREE.MeshBasicMaterial({
    map: labelTexture,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const labelW = compact ? 18 : 30
  const labelH = labelW * (256 / 1024)
  const label = new THREE.Mesh(new THREE.PlaneGeometry(labelW, labelH), labelMat)
  label.position.set(0, ringRadius + (compact ? 4.4 : 7.2), 0.2)

  portal.add(ring, innerRing, label)
  portal.userData = {
    z,
    ring,
    innerRing,
    ringMat,
    innerMat,
    labelMat,
    baseRingOpacity: 0.62,
    phase: Math.random() * Math.PI * 2
  }
  timelineGroup.add(portal)
  portals.push(portal)
}

// ---------------------------------------------------------------------------
// Champs de particules : rivière du temps + traînées de warp
// ---------------------------------------------------------------------------

const timeRiverCache = {
  lutMax: 0
}

const updateTimeRiver = (time, speedFactor) => {
  if (!scene || !pathLut || pathLut.length === 0) return
  const timeRiver = scene.userData.timeRiver
  if (!timeRiver) return
  const posAttr = timeRiver.geometry.attributes.position
  const array = posAttr.array
  const speeds = timeRiver.userData.speeds
  const offsets = timeRiver.userData.offsets
  const activeCount = Math.min(profile.particleCount, speeds.length)
  const max = pathLut.length - 1
  const speedBoost = 1 + speedFactor * 1.6

  for (let i = 0; i < activeCount; i++) {
    const idx = i * 3
    let t = (time * speeds[i] * speedBoost + offsets[i]) % 1
    if (t < 0) t += 1
    const f = t * max
    const i0 = Math.floor(f)
    const i1 = Math.min(max, i0 + 1)
    const a = f - i0
    const p0 = pathLut[i0]
    const p1 = pathLut[i1]
    const px = p0.x + (p1.x - p0.x) * a
    const py = p0.y + (p1.y - p0.y) * a
    const pz = p0.z + (p1.z - p0.z) * a
    const angle = offsets[i] * 10 + time * 0.5
    const rad = 2 + Math.sin(time + offsets[i]) * 1.5
    array[idx] = px + Math.cos(angle) * rad
    array[idx + 1] = py + Math.sin(angle) * rad
    array[idx + 2] = pz
  }
  timeRiver.geometry.setDrawRange(0, activeCount)
  posAttr.needsUpdate = true
  timeRiver.material.size = profile.particleSize * (1 + speedFactor * 0.75)
  timeRiver.material.opacity = 0.42 + speedFactor * 0.22
  timeRiverCache.lutMax = max
}

const createWarpField = () => {
  if (!scene || !pathLut || profile.warpCount <= 0) return
  const count = profile.warpCount
  const geometry = new THREE.BufferGeometry()
  const positions = new Float32Array(count * 2 * 3)
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setDrawRange(0, count * 2)

  const mat = new THREE.LineBasicMaterial({
    color: 0x66a3ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const warpField = new THREE.LineSegments(geometry, mat)
  warpField.frustumCulled = false
  warpField.visible = false
  warpField.userData = {
    speeds: new Float32Array(count).map(() => 0.04 + Math.random() * 0.08),
    offsets: new Float32Array(count).map(() => Math.random()),
    angles: new Float32Array(count).map(() => Math.random() * Math.PI * 2),
    radii: new Float32Array(count).map(() => 1.6 + Math.random() * 2.6)
  }
  scene.add(warpField)
  scene.userData.warpField = warpField
}

const warpStart = { x: 0, y: 0, z: 0 }
const warpEnd = { x: 0, y: 0, z: 0 }

const sampleLutInto = (t, out) => {
  if (!pathLut || pathLut.length === 0) {
    out.x = 0; out.y = 0; out.z = 0
    return out
  }
  const max = pathLut.length - 1
  const f = clamp01(t) * max
  const i0 = Math.floor(f)
  const i1 = Math.min(max, i0 + 1)
  const a = f - i0
  const p0 = pathLut[i0]
  const p1 = pathLut[i1]
  out.x = p0.x + (p1.x - p0.x) * a
  out.y = p0.y + (p1.y - p0.y) * a
  out.z = p0.z + (p1.z - p0.z) * a
  return out
}

const updateWarpField = (time, speedFactor) => {
  if (!scene || !pathLut) return
  const warpField = scene.userData.warpField
  if (!warpField) return
  const active = profile.warp && !reducedMotion.value && speedFactor > 0.04
  warpField.visible = active
  if (!active) return

  const segments = Math.min(profile.warpCount, warpField.userData.speeds.length)
  if (segments <= 0) {
    warpField.visible = false
    return
  }
  warpField.geometry.setDrawRange(0, segments * 2)
  const posAttr = warpField.geometry.attributes.position
  const array = posAttr.array
  const { speeds, offsets, angles, radii } = warpField.userData
  const trail = 0.004 + speedFactor * 0.016
  const boost = 1 + speedFactor * 2

  for (let i = 0; i < segments; i++) {
    let t = (time * speeds[i] * boost + offsets[i]) % 1
    if (t < 0) t += 1
    const tEnd = Math.max(0, t - trail * (0.5 + speedFactor))
    sampleLutInto(t, warpStart)
    sampleLutInto(tEnd, warpEnd)
    const angle = angles[i] + time * 0.2
    const ox = Math.cos(angle) * radii[i]
    const oy = Math.sin(angle) * radii[i]
    const idx = i * 6
    array[idx] = warpStart.x + ox
    array[idx + 1] = warpStart.y + oy
    array[idx + 2] = warpStart.z
    array[idx + 3] = warpEnd.x + ox * 0.7
    array[idx + 4] = warpEnd.y + oy * 0.7
    array[idx + 5] = warpEnd.z
  }
  posAttr.needsUpdate = true
  warpField.material.opacity = Math.min(0.85, speedFactor * 0.8)
}

// ---------------------------------------------------------------------------
// Données -> reconstruction de la timeline (A3 : signature, pas de deep watch)
// ---------------------------------------------------------------------------

watch(
  [sortedEvents, () => props.isoDate, () => props.activeCategory],
  ([items, iso, category], oldValues) => {
    const oldIso = oldValues?.[1]
    if (iso !== oldIso) {
      resetScroll()
      hasScrolled.value = false
      if (oldIso) triggerTimeJump()
    }
    const signature = buildTimelineSignature(items, iso, category)
    if (signature === lastBuiltSignature) return
    resetFocusImmediate()
    buildTimeline()
  }
)

// ---------------------------------------------------------------------------
// Interactions
// ---------------------------------------------------------------------------

const markScrolled = () => {
  if (!hasScrolled.value) hasScrolled.value = true
}

const onScrollTop = () => {
  markScrolled()
  if (selectedNode.value) closeFocus()
  scrollToTop()
}

const onScrollBottom = () => {
  markScrolled()
  if (selectedNode.value) closeFocus()
  scrollToBottom()
}

const onSetProgress = (val) => {
  markScrolled()
  if (selectedNode.value) closeFocus()
  setProgress(val)
}

const handleWheelEvent = (e) => {
  if (webglUnavailable.value || props.paused) return
  if (selectedNode.value) closeFocus()
  markScrolled()
  handleWheel(e)
}

const onTouchStart = (e) => {
  if (webglUnavailable.value || props.paused) return
  if (e.touches.length === 1) {
    touchStartY = e.touches[0].clientY
    touchMoved = false
  }
}

const onTouchMove = (e) => {
  if (webglUnavailable.value || props.paused) return
  if (e.touches.length !== 1) return
  const currentTouchY = e.touches[0].clientY
  if (Math.abs(currentTouchY - touchStartY) > 6) {
    touchMoved = true
    if (selectedNode.value) closeFocus()
    markScrolled()
    handleWheel({ deltaY: (touchStartY - currentTouchY) * 3 })
  }
  touchStartY = currentTouchY
}

const onWindowKeydown = (e) => {
  if (e.key === 'Escape' && selectedNode.value && !props.paused) {
    e.preventDefault()
    closeFocus()
    return
  }
  if (props.paused) return
  if (handleKeydown(e)) {
    if (selectedNode.value) closeFocus()
    markScrolled()
  }
}

const onPointerLeave = () => {
  pendingPointer = null
  if (pointerRaf) {
    cancelAnimationFrame(pointerRaf)
    pointerRaf = 0
  }
  hoveredMesh = null
  if (containerRef.value) containerRef.value.style.cursor = 'default'
}

const raycastAtClient = (clientX, clientY) => {
  if (!canvasRef.value || !camera) return null
  const rect = canvasRef.value.getBoundingClientRect()
  mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(mouse, camera)
  const visibleMeshes = interactiveMeshes.filter(mesh => mesh.visible)
  if (visibleMeshes.length === 0) return null
  const intersects = raycaster.intersectObjects(visibleMeshes, false)
  return intersects.length > 0 ? intersects[0].object : null
}

const processPendingPointer = () => {
  pointerRaf = 0
  if (!pendingPointer || webglUnavailable.value || !containerRef.value) return
  const hit = raycastAtClient(pendingPointer.x, pendingPointer.y)
  pendingPointer = null
  if (hit) {
    hoveredMesh = hit
    containerRef.value.style.cursor = 'pointer'
  } else {
    hoveredMesh = null
    containerRef.value.style.cursor = 'default'
  }
}

const onPointerMoveRaycast = (e) => {
  if (webglUnavailable.value || props.paused) return
  if (e.pointerType === 'touch') return
  pendingPointer = { x: e.clientX, y: e.clientY }
  if (!pointerRaf) {
    pointerRaf = requestAnimationFrame(processPendingPointer)
  }
}

const onClickCanvas = (e) => {
  if (webglUnavailable.value || props.paused) return
  if (touchMoved) {
    touchMoved = false
    return
  }
  const hit = raycastAtClient(e.clientX, e.clientY)
  if (hit) {
    selectMesh(hit)
  } else if (selectedNode.value) {
    closeFocus()
  }
}

// ---------------------------------------------------------------------------
// Boucle d'animation
// ---------------------------------------------------------------------------

const animate = (rafTime) => {
  animationFrameId = requestAnimationFrame(animate)
  const frameNow = typeof rafTime === 'number' ? rafTime : nowMs()

  // Pause propre : onglet caché ou tiroir Favoris ouvert
  if ((typeof document !== 'undefined' && document.hidden) || props.paused) {
    lastTime = frameNow
    lastProgress = scrollProgress.value
    return
  }

  if (!lastTime) lastTime = frameNow
  const dt = Math.min(0.1, Math.max(0.001, (frameNow - lastTime) / 1000))
  lastTime = frameNow

  updateScroll()
  syncCardWindow()

  // Vélocité de scroll lissée
  const velocity = (scrollProgress.value - lastProgress) / dt
  scrollVelocity.value += (velocity - scrollVelocity.value) * 0.1
  lastProgress = scrollProgress.value
  const speedFactor = reducedMotion.value ? 0 : clamp01(Math.abs(scrollVelocity.value) * 18)

  const time = frameNow * 0.001
  const itemsCount = sortedEvents.value.length || 1
  const indexFloat = currentScrollY.value / SCROLL_STEP
  const zPos = -indexFloat * getZSpacing()

  if (scene && camera && pathLut) {
    const t = clamp01(indexFloat / itemsCount)
    samplePath(t, tmpPoint)
    samplePath(Math.min(1, t + 0.05), tmpLook)

    // Champ de vision dynamique (plafonné) — désactivé en mouvement réduit
    const targetFOV = reducedMotion.value ? profile.fov : profile.fov + speedFactor * 9
    camera.fov += (targetFOV - camera.fov) * 0.12
    if (Math.abs(camera.fov - lastFov) > 0.01) {
      camera.updateProjectionMatrix()
      lastFov = camera.fov
    }

    // Respiration au repos + léger balancement de pas en mouvement
    const breathX = reducedMotion.value ? 0 : Math.sin(time * 0.55) * 0.12
    const breathY = reducedMotion.value ? 0 : Math.cos(time * 0.43) * 0.1
    const walkBob = reducedMotion.value ? 0 : Math.sin(time * 8.5) * 0.06 * speedFactor

    const parallaxFactor = isCompactLayout() ? 0 : 0.8
    let targetX = tmpPoint.x + mouseParallax.x * parallaxFactor + breathX
    let targetY = tmpPoint.y + mouseParallax.y * parallaxFactor + breathY + walkBob
    let targetZ = profile.cameraBaseZ + zPos
    let lookX = tmpLook.x
    let lookY = tmpLook.y
    let lookZ = zPos - 60

    const focusBlend = focusMesh ? smoothstep(focusState.blend) : 0
    if (focusMesh && focusBlend > 0.001) {
      // Caméra devant la carte, face à elle
      tmpNormal.set(0, 0, 1).applyQuaternion(focusMesh.quaternion)
      const focusDistance = profile.isTouchMobile ? 15 : 10
      tmpFocus.set(
        focusMesh.position.x + tmpNormal.x * focusDistance,
        focusMesh.position.y + tmpNormal.y * focusDistance + 0.3,
        focusMesh.position.z + tmpNormal.z * focusDistance
      )
      targetX = targetX + (tmpFocus.x - targetX) * focusBlend
      targetY = targetY + (tmpFocus.y - targetY) * focusBlend
      targetZ = targetZ + (tmpFocus.z - targetZ) * focusBlend
      lookX = lookX + (focusMesh.position.x - lookX) * focusBlend
      lookY = lookY + (focusMesh.position.y - lookY) * focusBlend
      lookZ = lookZ + (focusMesh.position.z - lookZ) * focusBlend
    }

    const posLerp = focusMesh ? 0.12 : 0.1
    camera.position.x += (targetX - camera.position.x) * posLerp
    camera.position.y += (targetY - camera.position.y) * posLerp
    camera.position.z += (targetZ - camera.position.z) * (focusMesh ? 0.14 : 0.3)

    // Roulis doux (appliqué après lookAt pour ne pas être écrasé)
    const targetRoll = reducedMotion.value
      ? 0
      : (-(tmpPoint.x - camera.position.x) * 0.035 + Math.sin(time * 0.35) * 0.004) * (1 - focusBlend)
    currentRoll += (targetRoll - currentRoll) * 0.055
    camera.lookAt(lookX, lookY, lookZ)
    camera.rotateZ(currentRoll)

    // Ambiance des portails
    portals.forEach((portal) => {
      const distZ = portal.position.z - camera.position.z
      const visible = distZ < 40 && distZ > -280
      portal.visible = visible
      if (!visible) return
      const near = Math.max(0, 1 - Math.abs(distZ) / 26)
      const pulse = 0.78 + Math.sin(time * 1.6 + portal.userData.phase) * 0.12
      portal.userData.ringMat.opacity = portal.userData.baseRingOpacity * pulse + near * 0.25
      portal.userData.innerMat.opacity = 0.3 * pulse + near * 0.3
      portal.userData.ring.rotation.z += dt * 0.18
      portal.userData.innerRing.rotation.z -= dt * 0.12
      const scale = 1 + near * 0.035
      portal.scale.setScalar(scale)
    })
  }

  // Rivière de particules et traînées de warp
  if (!reducedMotion.value) {
    updateTimeRiver(time, speedFactor)
  }
  updateWarpField(time, speedFactor)

  // Dynamique des cartes : lévitation, proximité, survol, focus
  const cardTime = time
  const focusBlendNow = focusMesh ? smoothstep(focusState.blend) : 0
  for (let i = 0; i < interactiveMeshes.length; i++) {
    const mesh = interactiveMeshes[i]
    const data = mesh.userData
    const base = data.basePosition
    const isFocus = mesh === focusMesh

    if (!reducedMotion.value) {
      const bob = Math.sin(cardTime * 0.9 + data.phase) * 0.16 * (isFocus ? 1 - focusBlendNow : 1)
      mesh.position.y = base.y + bob
    } else {
      mesh.position.y = base.y
    }

    const { visible, opacity: baseOpacity, proximityScale } = getCardVisibility(
      camera.position.z,
      mesh.position.z,
      isFocus
    )
    let opacity = baseOpacity

    if (focusMesh && !isFocus) {
      opacity *= 1 - 0.85 * focusBlendNow
    }

    mesh.visible = visible && opacity > 0.001
    mesh.material.opacity = opacity

    let targetScale = proximityScale
    if (mesh === hoveredMesh) targetScale *= 1.055
    if (isFocus) targetScale *= 1 + 0.08 * focusBlendNow

    const currentScale = mesh.scale.x
    const nextScale = currentScale + (targetScale - currentScale) * 0.18
    mesh.scale.setScalar(nextScale)
  }

  if (renderer && scene && camera) {
    renderer.render(scene, camera)
  }

  // Qualité adaptative : dégradation progressive si FPS insuffisant
  frameStats.elapsed += dt
  frameStats.frames += 1
  if (frameStats.elapsed >= 2.5) {
    const fps = frameStats.frames / frameStats.elapsed
    frameStats.elapsed = 0
    frameStats.frames = 0
    if (fps < 42 && profile.downgrade()) {
      uiTier.value = profile.tier
      if (renderer) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.dprCap))
      }
      const river = scene?.userData?.timeRiver
      if (river) {
        const active = Math.min(profile.particleCount, river.userData.speeds.length)
        river.geometry.setDrawRange(0, active)
        river.material.size = profile.particleSize
      }
      const warp = scene?.userData?.warpField
      if (warp && !profile.warp) warp.visible = false
    }
  }
}
</script>

<style scoped>
.interactive-3d-world {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  z-index: 1000;
  background: #020408;
  overflow: hidden;
  touch-action: pan-y;
  overscroll-behavior: none;
}

canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* ---------------- Overlays cinéma ---------------- */
.cinema-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  overflow: hidden;
}

.cinema-vignette {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse at center, rgba(0, 0, 0, 0) 42%, rgba(0, 0, 0, 0.55) 82%, rgba(0, 0, 0, 0.82) 100%),
    linear-gradient(180deg, rgba(0, 0, 0, 0.28) 0%, rgba(0, 0, 0, 0) 18%, rgba(0, 0, 0, 0) 78%, rgba(0, 0, 0, 0.4) 100%);
}

.cinema-grain {
  position: absolute;
  inset: -30%;
  opacity: 0.055;
  mix-blend-mode: screen;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.75'/%3E%3C/svg%3E");
  animation: grain-shift 1.2s steps(3) infinite;
}

.no-grain .cinema-grain {
  display: none;
}

.cinema-scanlines {
  position: absolute;
  inset: 0;
  opacity: 0.05;
  background: repeating-linear-gradient(
    0deg,
    rgba(255, 255, 255, 0.35) 0px,
    rgba(255, 255, 255, 0.35) 1px,
    transparent 1px,
    transparent 4px
  );
}

@keyframes grain-shift {
  0% { transform: translate3d(0, 0, 0); }
  25% { transform: translate3d(-3%, 2%, 0); }
  50% { transform: translate3d(2%, -3%, 0); }
  75% { transform: translate3d(-2%, -1%, 0); }
  100% { transform: translate3d(0, 0, 0); }
}

.time-jump-overlay {
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
  background: radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.85) 0%, var(--era-color, #f7d358) 18%, rgba(2, 4, 8, 0.95) 62%);
  animation: time-jump 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes time-jump {
  0% { opacity: 0; transform: scale(1.35); }
  22% { opacity: 0.9; transform: scale(1.05); }
  100% { opacity: 0; transform: scale(0.85); }
}

.era-flash {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  background: radial-gradient(circle at 50% 55%, var(--flash-color, #f7d358) 0%, transparent 55%);
  opacity: 0;
  animation: era-flash 0.9s ease-out forwards;
}

@keyframes era-flash {
  0% { opacity: 0; }
  18% { opacity: 0.3; }
  100% { opacity: 0; }
}

.scene-loading {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  pointer-events: none;
  color: rgba(255, 255, 255, 0.8);
  font-family: var(--font-ui);
  font-size: 12px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.scene-loading-ring {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-top-color: var(--era-color, #f7d358);
  border-right-color: var(--era-color, #f7d358);
  box-shadow: 0 0 28px rgba(247, 211, 88, 0.2);
  animation: scene-spin 1.1s linear infinite;
}

@keyframes scene-spin {
  to { transform: rotate(360deg); }
}

/* Fallback accessible sans WebGL */
.webgl-fallback {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow-y: auto;
  padding: 120px 24px 280px;
  background: #020408;
  color: #f4f5f7;
  font-family: var(--font-ui);
  pointer-events: auto;
  -webkit-overflow-scrolling: touch;
}

.webgl-fallback-title {
  max-width: 760px;
  margin: 0 auto 8px;
  font-family: var(--font-display);
  font-size: 1.35rem;
  color: #f7d358;
}

.webgl-fallback-notice {
  max-width: 760px;
  margin: 0 auto 20px;
  font-size: 14px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.78);
}

.webgl-fallback-status {
  max-width: 760px;
  margin: 24px auto;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.78);
}

.webgl-fallback-error {
  color: #ffb4b4;
}

.webgl-fallback-list {
  max-width: 760px;
  margin: 0 auto;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.webgl-fallback-item {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 10px;
  padding: 14px 16px;
}

.webgl-fallback-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.6);
}

.webgl-fallback-meta strong {
  font-family: var(--font-display);
  font-size: 1.1rem;
  letter-spacing: 0;
  color: #f7d358;
}

.webgl-fallback-text {
  font-family: var(--font-body);
  font-size: 15px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.88);
}

.webgl-fallback-link {
  display: inline-block;
  margin-top: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #7eb3ff;
}

.webgl-fallback-link:hover {
  text-decoration: underline;
}

@media (max-width: 768px) {
  .webgl-fallback {
    padding: 200px 14px 240px;
  }
  .scene-loading-ring {
    width: 44px;
    height: 44px;
  }
  .cinema-grain {
    opacity: 0.04;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cinema-grain {
    animation: none;
  }
  .time-jump-overlay,
  .era-flash {
    animation-duration: 0.01ms;
  }
  .scene-loading-ring {
    animation: none;
  }
}
</style>
