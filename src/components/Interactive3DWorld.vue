<template>
  <div
    class="interactive-3d-world"
    ref="containerRef"
    @wheel="handleWheelEvent"
    @touchstart="onTouchStart"
    @touchmove="onTouchMove"
  >
    <!-- 3D Canvas -->
    <canvas v-show="!webglUnavailable" ref="canvasRef" @click="onClickCanvas" @pointermove="onPointerMoveRaycast"></canvas>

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

    <!-- Hyper-realistic Scrolling Scrub Clock -->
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
      :is-bookmarked="isBookmarked"
      :iso-date="isoDate"
      :active-category="activeCategory"
      :bookmark-count="bookmarkCount"
      :loading="loading"
      :error="error"
      :has-scrolled="hasScrolled"
      @scroll-top="scrollToTop"
      @scroll-bottom="scrollToBottom"
      @set-progress="onSetProgress"
      @unselect="selectedNode = null"
      @toggle-bookmark="(item) => $emit('toggle-bookmark', item)"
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
import TimelineHud from './TimelineHud.vue'
import CelestialClock from './CelestialClock.vue'

const props = defineProps({
  events: { type: Array, default: () => [] },
  isBookmarked: { type: Function, required: true },
  isoDate: { type: String, default: '' },
  activeCategory: { type: String, default: 'all' },
  bookmarkCount: { type: Number, default: 0 },
  loading: { type: Boolean, default: false },
  error: { type: String, default: null }
})

const emit = defineEmits([
  'toggle-bookmark',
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

let scene, camera, renderer, animationFrameId
let timelineGroup = null
const raycaster = new THREE.Raycaster()
const mouse = new THREE.Vector2()
let interactiveMeshes = []
let hoveredMesh = null

// Scrollytelling state
const scrollVelocity = ref(0)
let lastProgress = 0
let lastTime = Date.now()

// Touch state for smooth mobile swipe
let touchStartY = 0

// Événements triés chronologiquement (ordre strictement croissant, sans
// regroupement par vignette), limités à 90 pour les performances.
const MAX_EVENTS = 90
const sortedEvents = computed(() => {
  const items = [...(props.events || [])]
  items.sort((a, b) => Number(a.year) - Number(b.year))
  return items.slice(0, MAX_EVENTS)
})

// Unité de scroll = 1 événement (4 unités de scrollY abstraites)
const SCROLL_STEP = 4

const {
  scrollProgress,
  currentScrollY,
  maxScrollY,
  setProgress,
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

// Scrollytelling Era Transitions
watch(currentYearLabel, (newYear) => {
  if (!scene) return
  const y = parseInt(newYear)
  let bgColor, fogColor, lightIntensity

  if (y < 500) {
    bgColor = 0x050508; fogColor = 0x050508; lightIntensity = 2.0 // Deep dark ancient
  } else if (y < 1500) {
    bgColor = 0x0a0805; fogColor = 0x0a0805; lightIntensity = 2.5 // Parchment medieval
  } else if (y < 1800) {
    bgColor = 0x080a08; fogColor = 0x080a08; lightIntensity = 3.0 // Golden renaissance
  } else {
    bgColor = 0x020408; fogColor = 0x020408; lightIntensity = 2.5 // Modern deep blue
  }

  gsap.to(scene.background, {
    r: ((bgColor >> 16) & 255) / 255,
    g: ((bgColor >> 8) & 255) / 255,
    b: (bgColor & 255) / 255,
    duration: 2
  })
  gsap.to(scene.fog.color, {
    r: ((fogColor >> 16) & 255) / 255,
    g: ((fogColor >> 8) & 255) / 255,
    b: (fogColor & 255) / 255,
    duration: 2
  })
})

onMounted(() => {
  const initialized = initThree()
  if (!initialized) return
  window.addEventListener('resize', onWindowResize)
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrameId)
  cancelPendingImages()
  window.removeEventListener('resize', onWindowResize)
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('mousemove', onMouseMove)

  disposeSceneResources()
  disposeParticleField()

  if (scene) {
    if (scene.background) gsap.killTweensOf(scene.background)
    if (scene.fog?.color) gsap.killTweensOf(scene.fog.color)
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
})

const disposeSceneResources = () => {
  if (!timelineGroup) return
  timelineGroup.traverse((child) => {
    if (child.isMesh) {
      if (child.geometry) child.geometry.dispose()
      if (child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material]
        materials.forEach((material) => {
          if (material.map) material.map.dispose()
          material.dispose()
        })
      }
    }
    if (child.isLine || child.isPoints) {
      if (child.geometry) child.geometry.dispose()
      if (child.material) child.material.dispose()
    }
  })
  hoveredMesh = null
  interactiveMeshes = []
}

const disposeParticleField = () => {
  const timeRiver = scene?.userData?.timeRiver
  if (!timeRiver) return
  scene.remove(timeRiver)
  timeRiver.geometry?.dispose()
  timeRiver.material?.dispose()
  scene.userData.timeRiver = null
}

const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
const mouseParallax = { x: 0, y: 0 }

// Espacement Z entre deux cartes : source unique de vérité pour la scène
// (cartes, repères d'époque) et pour l'avancée de la caméra.
const getZSpacing = () => (isMobile ? 22 : 18)

const getColorByType = (type) => {
  switch (type) {
    case 'events': return '#4488ff' // Blue
    case 'births': return '#00ffcc' // Emerald/Cyan
    case 'deaths': return '#ffcc00' // Gold/Amber
    default: return '#ffffff'
  }
}

const initThree = () => {
  if (!containerRef.value || !canvasRef.value) return false

  const width = containerRef.value.clientWidth || window.innerWidth
  const height = containerRef.value.clientHeight || window.innerHeight

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x020408)
  scene.fog = new THREE.FogExp2(0x020408, 0.012)

  camera = new THREE.PerspectiveCamera(isMobile ? 70 : 60, width / height, 0.1, 2000)
  camera.position.set(0, 0, 20)

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.value,
      antialias: !isMobile, // Disable antialias on mobile for performance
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const ambientLight = new THREE.AmbientLight(0xffffff, 2.5)
  scene.add(ambientLight)

  // Streamlined particles for mobile
  const streamCount = isMobile ? 1200 : 3500
  const streamGeo = new THREE.BufferGeometry()
  const streamPos = new Float32Array(streamCount * 3)
  const streamSpeeds = new Float32Array(streamCount)
  const streamOffsets = new Float32Array(streamCount)
  
  for (let i = 0; i < streamCount; i++) {
    streamSpeeds[i] = 0.015 + Math.random() * 0.04
    streamOffsets[i] = Math.random() * 100
  }
  
  streamGeo.setAttribute('position', new THREE.BufferAttribute(streamPos, 3))
  const streamMat = new THREE.PointsMaterial({
    color: 0x4488ff,
    size: isMobile ? 0.4 : 0.25,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending
  })
  const timeRiver = new THREE.Points(streamGeo, streamMat)
  timeRiver.userData = { speeds: streamSpeeds, offsets: streamOffsets }
  scene.add(timeRiver)
  scene.userData.timeRiver = timeRiver

  timelineGroup = new THREE.Group()
  scene.add(timelineGroup)

  buildTimeline()
  animate()
  
  if (!isMobile) {
    window.addEventListener('mousemove', onMouseMove)
  }
  return true
}

const onMouseMove = (e) => {
  mouseParallax.x = (e.clientX / window.innerWidth - 0.5) * 4
  mouseParallax.y = (e.clientY / window.innerHeight - 0.5) * 4
}

// Bornes d'époques alignées sur watch(currentYearLabel) (y < 500, < 1500, < 1800, sinon)
const ERA_LANDMARKS = [
  { minYear: -Infinity, maxYear: 500, label: 'ANCIENT CIVILIZATIONS', color: '#4488ff' },
  { minYear: 500, maxYear: 1500, label: 'MEDIEVAL AGES', color: '#00ffcc' },
  { minYear: 1500, maxYear: 1800, label: 'THE RENAISSANCE', color: '#ffcc00' },
  { minYear: 1800, maxYear: Infinity, label: 'MODERN ERA', color: '#ff4444' }
]

// Génération de construction : invalide les callbacks img.onload/onerror de l'ancienne scène.
let buildGeneration = 0
let pendingImages = []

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

const buildTimeline = () => {
  if (!timelineGroup) return
  cancelPendingImages()
  const generation = buildGeneration
  disposeSceneResources()
  
  while (timelineGroup.children.length > 0) {
    timelineGroup.remove(timelineGroup.children[0])
  }

  const items = sortedEvents.value
  const total = Math.max(items.length, 1)
  const zSpacing = getZSpacing()

  // Repères d'époque positionnés sur les années réelles (mêmes seuils que
  // watch(currentYearLabel) pour la transition d'ambiance).
  if (items.length > 0) {
    ERA_LANDMARKS.forEach(({ minYear, maxYear, label, color }) => {
      const index = items.findIndex(item => {
        const y = Number(item.year)
        return y >= minYear && y < maxYear
      })
      if (index === -1) return
      addEraLandmark(index, label, color)
    })
  }
  
  const curvePoints = []
  for (let i = -5; i < total + 10; i++) {
    const z = i * -zSpacing
    curvePoints.push(new THREE.Vector3(
      Math.sin(i * 0.25) * 8,
      Math.cos(i * 0.25) * 8,
      z
    ))
  }
  const spline = new THREE.CatmullRomCurve3(curvePoints)
  scene.userData.mainSpline = spline

  items.forEach((item, index) => {
    const z = index * -zSpacing
    const angle = index * 0.8
    const radius = isMobile ? 12 : 10 + Math.random() * 5
    
    const pathPoint = spline.getPointAt(index / total)
    const x = pathPoint.x + Math.cos(angle) * radius
    const y = pathPoint.y + Math.sin(angle) * radius

    const typeColor = getColorByType(item.type)
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 360
    const ctx = canvas.getContext('2d')

    const drawCard = (image = null) => {
      // Clear
      ctx.clearRect(0, 0, 512, 360)
      
      // Deep Background with gradient
      const bgGrad = ctx.createRadialGradient(256, 180, 50, 256, 180, 300)
      bgGrad.addColorStop(0, 'rgba(25, 30, 45, 0.95)')
      bgGrad.addColorStop(1, 'rgba(10, 12, 18, 0.98)')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, 512, 360)
      
      // Neon Glow Edge
      ctx.strokeStyle = typeColor
      ctx.lineWidth = 4
      ctx.strokeRect(2, 2, 508, 356)
      
      // Inner Frame
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'
      ctx.lineWidth = 1
      ctx.strokeRect(15, 15, 482, 330)

      // Header Area
      ctx.fillStyle = typeColor
      ctx.fillRect(30, 30, 120, 45)
      ctx.fillStyle = '#FFFFFF'
      ctx.font = '900 28px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(item.year || '', 90, 52)

      // Category Label (Right-aligned)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
      ctx.font = 'bold 14px sans-serif'
      ctx.textAlign = 'right'
      ctx.fillText(item.type.toUpperCase(), 482, 52)

      // Horizontal Divider
      ctx.beginPath()
      ctx.moveTo(30, 85)
      ctx.lineTo(482, 85)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'
      ctx.stroke()

      let textStartX = 30
      let textWidth = 452

      // Drawing Image if available
      if (image) {
        ctx.save()
        // Image Frame
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
        ctx.lineWidth = 2
        ctx.strokeRect(30, 105, 120, 160)
        ctx.drawImage(image, 32, 107, 116, 156)
        ctx.restore()
        textStartX = 170
        textWidth = 312
      }

      // Title
      ctx.fillStyle = '#FFFFFF'
      ctx.font = 'bold 24px Georgia, serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      const title = item.pages?.[0]?.title || 'Archive'
      ctx.fillText(truncateText(title, image ? 18 : 28), textStartX, 105)

      // Content text
      ctx.fillStyle = '#cbd5e1'
      ctx.font = '20px Georgia, serif'
      wrapText(ctx, item.text || '', textStartX, 145, textWidth, 26)

      // Holographic "scanlines" effect
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)'
      for (let i = 0; i < 360; i += 4) {
        ctx.fillRect(0, i, 512, 1)
      }
    }

    drawCard() // Initial draw

    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.needsUpdate = true

    // Async Image Loading (annulé si la timeline est reconstruite ou démontée)
    if (item.pages?.[0]?.thumbnail) {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        releasePendingImage(img)
        if (generation !== buildGeneration) return
        drawCard(img)
        texture.needsUpdate = true
      }
      img.onerror = () => {
        releasePendingImage(img)
      }
      pendingImages.push(img)
      img.src = item.pages[0].thumbnail
    }

    const geometry = new THREE.PlaneGeometry(isMobile ? 8.5 : 7, isMobile ? 6 : 5)
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending
    })

    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.lookAt(pathPoint.x, pathPoint.y, z)
    
    mesh.userData = { item, index, typeColor }
    timelineGroup.add(mesh)
    interactiveMeshes.push(mesh)
  })
}

const addEraLandmark = (index, label, color) => {
  const zSpacing = getZSpacing()
  const z = index * -zSpacing
  
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  
  // High-end glass typography
  ctx.clearRect(0, 0, 1024, 256)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)'
  ctx.fillRect(0, 50, 1024, 156)
  
  ctx.strokeStyle = color
  ctx.lineWidth = 4
  ctx.strokeRect(20, 70, 984, 116)
  
  ctx.fillStyle = '#FFFFFF'
  ctx.font = '900 80px "Georgia", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.letterSpacing = '20px'
  ctx.fillText(label, 512, 128)
  
  const texture = new THREE.CanvasTexture(canvas)
  const geometry = new THREE.PlaneGeometry(40, 10)
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  })
  
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(0, 15, z + 10)
  timelineGroup.add(mesh)
}

const createTerminalMarker = (x, y, label, colorHex) => {
  const canvas = document.createElement('canvas')
  canvas.width = 400
  canvas.height = 100
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#1a1d23'
  ctx.fillRect(0, 0, 400, 100)
  ctx.strokeStyle = `#${colorHex.toString(16).padStart(6, '0')}`
  ctx.lineWidth = 6
  ctx.strokeRect(3, 3, 394, 94)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 30px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 200, 50)

  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  
  const geometry = new THREE.PlaneGeometry(6, 1.5)
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, 0)
  timelineGroup.add(mesh)
}

const truncateText = (str, maxLen) => {
  if (str.length <= maxLen) return str
  return str.substring(0, maxLen) + '…'
}

const wrapText = (context, text, x, y, maxWidth, lineHeight) => {
  const words = text.split(' ')
  let line = ''
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' '
    if (context.measureText(testLine).width > maxWidth && n > 0) {
      context.fillText(line, x, y)
      line = words[n] + ' '
      y += lineHeight
      if (y > 320) {
        context.fillText(line + '...', x, y)
        return
      }
    } else {
      line = testLine
    }
  }
  context.fillText(line, x, y)
}

// Toute modification des données (date, catégorie, liste d'événements) invalide
// la sélection courante puis reconstruit la timeline.
watch(
  [sortedEvents, () => props.isoDate, () => props.activeCategory],
  () => {
    selectedNode.value = null
    buildTimeline()
  },
  { deep: true }
)

const handleWheelEvent = (e) => {
  if (webglUnavailable.value) return
  hasScrolled.value = true
  handleWheel(e)
}

const onTouchStart = (e) => {
  if (webglUnavailable.value) return
  if (e.touches.length === 1) touchStartY = e.touches[0].clientY
}

const onTouchMove = (e) => {
  if (webglUnavailable.value) return
  if (e.touches.length === 1) {
    const currentTouchY = e.touches[0].clientY
    handleWheel({ deltaY: (touchStartY - currentTouchY) * 3 })
    touchStartY = currentTouchY
  }
}

const onSetProgress = (val) => setProgress(val)

const animate = () => {
  animationFrameId = requestAnimationFrame(animate)

  updateScroll()

  // Calculate scroll velocity for dynamic effects
  const now = Date.now()
  const deltaTime = (now - lastTime) / 1000
  if (deltaTime > 0) {
    const vel = (scrollProgress.value - lastProgress) / deltaTime
    scrollVelocity.value += (vel - scrollVelocity.value) * 0.1
  }
  lastProgress = scrollProgress.value
  lastTime = now

  // La caméra avance d'exactement un zSpacing par événement (aligné sur les cartes,
  // y compris sur mobile où zSpacing = 22).
  const indexFloat = currentScrollY.value / SCROLL_STEP
  const zPos = -indexFloat * getZSpacing()
  const spline = scene.userData.mainSpline
  
  if (spline) {
    const t = Math.max(0, Math.min(1, indexFloat / (sortedEvents.value.length || 1)))
    const pathPoint = spline.getPointAt(t)
    const lookAtPoint = spline.getPointAt(Math.min(1, t + 0.05))
    
    // Dynamic FOV based on scroll velocity (Speed effect)
    const targetFOV = (isMobile ? 70 : 60) + Math.abs(scrollVelocity.value) * 50
    camera.fov += (targetFOV - camera.fov) * 0.1
    camera.updateProjectionMatrix()

    // Smooth camera position with slight lag + parallax
    const parallaxFactor = isMobile ? 0 : 0.8
    camera.position.x += (pathPoint.x + mouseParallax.x * parallaxFactor - camera.position.x) * 0.1
    camera.position.y += (pathPoint.y + mouseParallax.y * parallaxFactor - camera.position.y) * 0.1
    camera.position.z = (isMobile ? 28 : 25) + zPos
    
    // Dynamic banking (roll)
    const deltaX = pathPoint.x - camera.position.x
    camera.rotation.z += (deltaX * -0.05 - camera.rotation.z) * 0.05
    
    camera.lookAt(lookAtPoint.x, lookAtPoint.y, zPos - 60)
  }

  // Update Time River particles
  const timeRiver = scene.userData.timeRiver
  if (timeRiver) {
    const posAttr = timeRiver.geometry.attributes.position
    const speeds = timeRiver.userData.speeds
    const offsets = timeRiver.userData.offsets
    const time = Date.now() * 0.001
    
    for (let i = 0; i < speeds.length; i++) {
      const idx = i * 3
      const t = (time * speeds[i] + offsets[i]) % 1
      const p = spline.getPointAt(t)
      // Add chaotic variance around spline
      const angle = offsets[i] * 10 + time * 0.5
      const rad = 2 + Math.sin(time + offsets[i]) * 1.5
      posAttr.array[idx] = p.x + Math.cos(angle) * rad
      posAttr.array[idx + 1] = p.y + Math.sin(angle) * rad
      posAttr.array[idx + 2] = p.z
    }
    posAttr.needsUpdate = true
  }

  // Card dynamics
  interactiveMeshes.forEach(mesh => {
    const dist = mesh.position.z - camera.position.z
    if (dist < 0 && dist > -150) {
      mesh.material.opacity = Math.min(1, (150 + dist) / 50)
      mesh.visible = true
      // Subtle scale up when close
      const s = 1 + Math.max(0, (50 + dist) / 50) * 0.15
      mesh.scale.set(s, s, s)
    } else if (dist >= 0 && dist < 50) {
      mesh.material.opacity = Math.min(1, dist / 25)
      mesh.visible = true
    } else {
      mesh.visible = false
    }
  })

  renderer.render(scene, camera)
}

const onWindowResize = () => {
  if (!containerRef.value || !renderer || !camera) return
  const width = containerRef.value.clientWidth
  const height = containerRef.value.clientHeight
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height)
}

const onPointerMoveRaycast = (e) => {
  if (!canvasRef.value) return
  const rect = canvasRef.value.getBoundingClientRect()
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(mouse, camera)
  const intersects = raycaster.intersectObjects(interactiveMeshes)

  if (intersects.length > 0) {
    containerRef.value.style.cursor = 'pointer'
    const hit = intersects[0].object
    if (hoveredMesh !== hit) {
      if (hoveredMesh) hoveredMesh.scale.set(1, 1, 1)
      hoveredMesh = hit
      hoveredMesh.scale.set(1.05, 1.05, 1.05)
    }
  } else {
    containerRef.value.style.cursor = 'default'
    if (hoveredMesh) {
      hoveredMesh.scale.set(1, 1, 1)
      hoveredMesh = null
    }
  }
}

const onClickCanvas = (e) => {
  if (!canvasRef.value) return
  const rect = canvasRef.value.getBoundingClientRect()
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(mouse, camera)
  const intersects = raycaster.intersectObjects(interactiveMeshes)
  if (intersects.length > 0) {
    selectedNode.value = intersects[0].object.userData.item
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
  z-index: 1000;
  background: #11141b;
  overflow: hidden;
  touch-action: pan-y;
}

canvas {
  width: 100%;
  height: 100%;
  display: block;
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
}
</style>
