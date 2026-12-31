import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TimelineController } from "@pxl3d/animation";
import { compileEffectUniforms } from "@pxl3d/effects";
import {
  ImageProcessorClient,
  type ImageWorkerProgress,
  type RawImageData,
} from "@pxl3d/image-processing";
import { createNewProject, type ProjectData } from "@pxl3d/project-format";
import { AudioAnalyzer } from "../audio/AudioAnalyzer.js";
import { exportCanvasToGif, exportCanvasToWebM } from "../exporters/index.js";
import { getGenerator, listGenerators, registerGenerator } from "../generators/index.js";
import {
  COLOR_MODE_INDEX_MAP,
  PARTICLE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER,
  SHAPE_INDEX_MAP,
} from "../shaders/particleShaders.js";
import {
  QUALITY_PRESETS,
  type AudioReactivityConfig,
  type CameraPresetView,
  type EngineEventMap,
  type EngineOptions,
  type EngineStats,
  type GifExportOptions,
  type ParticleBufferSet,
  type ParticleGenerator,
  type PngExportOptions,
  type QualityTier,
  type VideoExportOptions,
} from "../types/index.js";

type Listener<K extends keyof EngineEventMap> = (payload: EngineEventMap[K]) => void;

export class PXL3DEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private perspectiveCamera: THREE.PerspectiveCamera;
  private orthoCamera: THREE.OrthographicCamera;
  private activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  private controls: OrbitControls;
  private points: THREE.Points | null = null;
  private geometry: THREE.BufferGeometry | null = null;
  private material: THREE.ShaderMaterial | null = null;
  private gridHelper: THREE.GridHelper;
  private axesHelper: THREE.AxesHelper;

  private project: ProjectData;
  private quality: QualityTier;
  private adaptiveQuality: Exclude<QualityTier, "auto"> = "high";
  private sourceImage: RawImageData | null = null;
  private customDepthMap: RawImageData | null = null;
  private currentBuffers: ParticleBufferSet | null = null;
  private offsetVelocities: Float32Array | null = null;
  private offsetPositions: Float32Array | null = null;

  private timeline: TimelineController;
  private imageWorker = new ImageProcessorClient();
  private activeImageAbort: AbortController | null = null;
  private audio = new AudioAnalyzer();
  private audioConfig: AudioReactivityConfig = {
    enabled: false,
    sensitivity: 1.2,
    smoothing: 0.78,
    targetSize: true,
    targetWave: true,
    targetExplosion: false,
    targetBrightness: true,
  };

  private pointerNDC = new THREE.Vector2(999, 999);
  private pointerActive = false;
  private raycaster = new THREE.Raycaster();
  private interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private pointerWorld = new THREE.Vector3();
  private smoothedPointerWorld = new THREE.Vector3();
  private smoothedPointerActive = 0;

  private rafId: number | null = null;
  private disposed = false;
  private contextLost = false;
  private simulationPlaying = true;
  private elapsedTime = 0;
  private lastFrameTs = 0;
  private fpsSamples: number[] = [];
  private lastStatsTs = 0;
  private morphProgress = 0;
  private webglVersion = 2;
  private maxPointSize = 64;
  private resizeObserver: ResizeObserver | null = null;

  private listeners = new Map<keyof EngineEventMap, Set<Listener<keyof EngineEventMap>>>();

  constructor(options: EngineOptions) {
    this.canvas = options.canvas;
    this.quality = options.quality ?? "high";
    this.project = options.initialProject ? structuredClone(options.initialProject) : createNewProject();
    this.timeline = new TimelineController(this.project.timeline);

    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: options.preserveDrawingBuffer ?? true,
    });
    this.renderer = renderer;
    this.webglVersion = renderer.capabilities.isWebGL2 ? 2 : 1;
    const gl = renderer.getContext();
    const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array | null;
    this.maxPointSize = range ? (range[1] ?? 64) : 64;

    this.scene = new THREE.Scene();

    const width = Math.max(1, this.canvas.clientWidth || 800);
    const height = Math.max(1, this.canvas.clientHeight || 600);
    const aspect = width / height;

    this.perspectiveCamera = new THREE.PerspectiveCamera(this.project.camera.fov, aspect, 0.05, 200);
    this.perspectiveCamera.position.set(...this.project.camera.position);

    const frustum = 5.5;
    this.orthoCamera = new THREE.OrthographicCamera(
      (-frustum * aspect) / 2,
      (frustum * aspect) / 2,
      frustum / 2,
      -frustum / 2,
      0.05,
      200,
    );
    this.orthoCamera.position.set(...this.project.camera.position);

    this.activeCamera =
      this.project.camera.type === "orthographic" ? this.orthoCamera : this.perspectiveCamera;

    this.controls = new OrbitControls(this.activeCamera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(...this.project.camera.target);
    this.controls.update();

    this.gridHelper = new THREE.GridHelper(12, 24, 0x334155, 0x1e293b);
    this.gridHelper.position.y = -2.2;
    this.gridHelper.visible = false;
    this.scene.add(this.gridHelper);

    this.axesHelper = new THREE.AxesHelper(2.2);
    this.axesHelper.visible = false;
    this.scene.add(this.axesHelper);

    this.bindEvents();
    this.applyQualityPixelRatio();
    this.resize(width, height);
    this.applyBackground();
  }

  on<K extends keyof EngineEventMap>(event: K, listener: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<keyof EngineEventMap>);
    return () => {
      set?.delete(listener as Listener<keyof EngineEventMap>);
    };
  }

  private emit<K extends keyof EngineEventMap>(event: K, payload: EngineEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const cb of set) {
      (cb as Listener<K>)(payload);
    }
  }

  async initialize(): Promise<void> {
    this.regenerateParticles();
    this.startLoop();
    this.emit("ready", { webglVersion: this.webglVersion, maxPointSize: this.maxPointSize });
  }

  registerGenerator(gen: ParticleGenerator): void {
    registerGenerator(gen);
  }

  getGenerators(): ParticleGenerator[] {
    return listGenerators();
  }

  getProject(): ProjectData {
    return structuredClone(this.project);
  }

  setProject(project: ProjectData, regenerate = true): void {
    this.project = structuredClone(project);
    this.timeline.setData(this.project.timeline);
    this.syncCameraType();
    this.applyBackground();
    if (regenerate) {
      this.regenerateParticles();
    } else {
      this.syncUniforms();
    }
  }

  async loadImage(
    file: Blob | File,
    options?: { onProgress?: (progress: ImageWorkerProgress) => void },
  ): Promise<{ width: number; height: number }> {
    this.activeImageAbort?.abort();
    const controller = new AbortController();
    this.activeImageAbort = controller;

    try {
      const img = await this.imageWorker.decodeImage(file, 1024, {
        signal: controller.signal,
        onProgress: options?.onProgress,
      });
      if (controller.signal.aborted) {
        return { width: img.width, height: img.height };
      }
      this.sourceImage = img;
      this.project.sourceImageMeta = {
        name: file instanceof File ? file.name : "image.png",
        mimeType: file.type || "image/png",
        width: img.width,
        height: img.height,
      };
      // Preserve image mode if user already picked one (image / depth-surface / volumetric-image)
      const imageModes = new Set(["image", "depth-surface", "volumetric-image"]);
      if (!imageModes.has(this.project.generation.mode)) {
        this.project.generation.mode = "image";
      }
      this.regenerateParticles();
      return { width: img.width, height: img.height };
    } finally {
      if (this.activeImageAbort === controller) {
        this.activeImageAbort = null;
      }
    }
  }

  async loadDepthMap(file: Blob | File): Promise<void> {
    this.customDepthMap = await this.imageWorker.decodeImage(file, 1024);
    this.project.generation.depthMethod = "depth-map";
    this.regenerateParticles();
  }

  clearDepthMap(): void {
    this.customDepthMap = null;
    if (this.project.generation.depthMethod === "depth-map") {
      this.project.generation.depthMethod = "luminance";
    }
    this.regenerateParticles();
  }

  setRawImage(image: RawImageData | null): void {
    this.sourceImage = image;
    this.regenerateParticles();
  }

  updateGeneration(partial: Partial<ProjectData["generation"]>): void {
    this.project.generation = { ...this.project.generation, ...partial };
    this.regenerateParticles();
  }

  updateAppearance(partial: Partial<ProjectData["appearance"]>): void {
    this.project.appearance = { ...this.project.appearance, ...partial };
    this.applyBackground();
    this.syncUniforms();
  }

  updatePhysics(partial: Partial<ProjectData["physics"]>): void {
    this.project.physics = { ...this.project.physics, ...partial };
  }

  updateEffects(effects: ProjectData["effects"]): void {
    this.project.effects = structuredClone(effects);
    this.syncUniforms();
  }

  updateCamera(partial: Partial<ProjectData["camera"]>): void {
    this.project.camera = { ...this.project.camera, ...partial };
    this.syncCameraType();
    if (partial.fov !== undefined) {
      this.perspectiveCamera.fov = partial.fov;
      this.perspectiveCamera.updateProjectionMatrix();
    }
  }

  setTimelineData(data: ProjectData["timeline"]): void {
    this.project.timeline = structuredClone(data);
    this.timeline.setData(this.project.timeline);
  }

  playTimeline(): void {
    this.simulationPlaying = true;
    this.timeline.play();
    this.emit("timelineTick", { time: this.timeline.getTime(), playing: true });
  }

  pauseTimeline(): void {
    this.timeline.pause();
    this.emit("timelineTick", { time: this.timeline.getTime(), playing: false });
  }

  stopTimeline(): void {
    this.timeline.stop();
    this.emit("timelineTick", { time: this.timeline.getTime(), playing: false });
    this.renderSingleFrame(0);
  }

  seekTimeline(time: number): void {
    this.timeline.seek(time);
    this.applyTimelineValues(this.timeline.step(0));
    this.emit("timelineTick", { time: this.timeline.getTime(), playing: this.timeline.isPlaying() });
  }

  play(): void {
    this.simulationPlaying = true;
  }

  pause(): void {
    this.simulationPlaying = false;
  }

  resetSimulation(): void {
    this.elapsedTime = 0;
    this.morphProgress = 0;
    if (this.offsetPositions && this.offsetVelocities) {
      this.offsetPositions.fill(0);
      this.offsetVelocities.fill(0);
      const attr = this.geometry?.getAttribute("aOffset") as THREE.BufferAttribute | undefined;
      if (attr) attr.needsUpdate = true;
    }
    this.syncUniforms();
  }

  setOverlays(options: { grid?: boolean; axes?: boolean }): void {
    if (options.grid !== undefined) this.gridHelper.visible = options.grid;
    if (options.axes !== undefined) this.axesHelper.visible = options.axes;
  }

  setQuality(quality: QualityTier): void {
    this.quality = quality;
    this.applyQualityPixelRatio();
    this.regenerateParticles();
  }

  setCameraView(view: CameraPresetView): void {
    const dist = 5.5;
    switch (view) {
      case "front":
      case "reset":
        this.activeCamera.position.set(0, 0, dist);
        break;
      case "side":
        this.activeCamera.position.set(dist, 0, 0);
        break;
      case "top":
        this.activeCamera.position.set(0, dist, 0.01);
        break;
      case "isometric":
        this.activeCamera.position.set(dist * 0.7, dist * 0.55, dist * 0.75);
        break;
    }
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  focusObject(): void {
    if (!this.geometry) {
      this.setCameraView("front");
      return;
    }
    this.geometry.computeBoundingSphere();
    const bs = this.geometry.boundingSphere;
    if (!bs) return;
    const dist = Math.max(2.2, bs.radius * 2.4);
    const dir = this.activeCamera.position.clone().sub(this.controls.target).normalize();
    if (dir.lengthSq() < 0.001) dir.set(0, 0, 1);
    this.controls.target.copy(bs.center);
    this.activeCamera.position.copy(bs.center).add(dir.multiplyScalar(dist));
    this.controls.update();
  }

  /**
   * Generates a target formation for smooth GPU morphing.
   */
  morphToMode(targetMode: string, durationMs = 1200): void {
    if (!this.geometry || !this.currentBuffers) return;
    const gen = getGenerator(targetMode);
    const targetBuffers = gen.generate({
      ...this.project.generation,
      count: this.currentBuffers.count,
      image: this.sourceImage,
      depthMap: this.customDepthMap,
    });

    const n = this.currentBuffers.count;
    const tPos = new Float32Array(n * 3);
    const tCol = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const src = i % Math.max(1, targetBuffers.count);
      tPos[i * 3] = targetBuffers.positions[src * 3] ?? 0;
      tPos[i * 3 + 1] = targetBuffers.positions[src * 3 + 1] ?? 0;
      tPos[i * 3 + 2] = targetBuffers.positions[src * 3 + 2] ?? 0;
      tCol[i * 3] = targetBuffers.colors[src * 3] ?? 1;
      tCol[i * 3 + 1] = targetBuffers.colors[src * 3 + 1] ?? 1;
      tCol[i * 3 + 2] = targetBuffers.colors[src * 3 + 2] ?? 1;
    }

    this.geometry.setAttribute("aTargetPos", new THREE.BufferAttribute(tPos, 3));
    this.geometry.setAttribute("aTargetColor", new THREE.BufferAttribute(tCol, 3));

    const start = performance.now();
    const animateMorph = () => {
      if (this.disposed) return;
      const p = Math.min(1, (performance.now() - start) / Math.max(100, durationMs));
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      this.morphProgress = eased;
      if (this.material?.uniforms.uMorphProgress) {
        this.material.uniforms.uMorphProgress.value = eased;
      }
      if (p < 1) {
        requestAnimationFrame(animateMorph);
      } else {
        this.project.generation.mode = targetMode;
      }
    };
    requestAnimationFrame(animateMorph);
  }

  async enableAudioMicrophone(): Promise<void> {
    await this.audio.startMicrophone();
    this.audioConfig.enabled = true;
  }

  async enableAudioSystem(onEnded?: () => void): Promise<void> {
    await this.audio.startSystemAudio(() => {
      this.audioConfig.enabled = false;
      onEnded?.();
    });
    this.audioConfig.enabled = true;
  }

  async enableAudioFile(file: File): Promise<void> {
    await this.audio.startFile(file);
    this.audioConfig.enabled = true;
  }

  stopAudio(): void {
    this.audio.stop();
    this.audioConfig.enabled = false;
    if (this.material?.uniforms.uAudioBass) this.material.uniforms.uAudioBass.value = 0;
    if (this.material?.uniforms.uAudioMid) this.material.uniforms.uAudioMid.value = 0;
    if (this.material?.uniforms.uAudioTreble) this.material.uniforms.uAudioTreble.value = 0;
  }

  setAudioConfig(partial: Partial<AudioReactivityConfig>): void {
    this.audioConfig = { ...this.audioConfig, ...partial };
  }

  regenerateParticles(): void {
    if (this.disposed) return;
    const t0 = performance.now();

    const tier = this.quality === "auto" ? this.adaptiveQuality : this.quality;
    const limit = QUALITY_PRESETS[tier].maxParticles;
    const targetCount = Math.min(this.project.generation.particleCount, limit);

    const gen = getGenerator(this.project.generation.mode);
    const buffers = gen.generate({
      ...this.project.generation,
      count: targetCount,
      image: this.sourceImage,
      depthMap: this.customDepthMap,
    });

    this.currentBuffers = buffers;
    this.morphProgress = 0;
    this.offsetPositions = new Float32Array(buffers.count * 3);
    this.offsetVelocities = new Float32Array(buffers.count * 3);

    this.disposeParticles();

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(buffers.positions, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(buffers.colors, 3));
    geo.setAttribute("aTargetPos", new THREE.BufferAttribute(new Float32Array(buffers.positions), 3));
    geo.setAttribute("aTargetColor", new THREE.BufferAttribute(new Float32Array(buffers.colors), 3));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(buffers.alphas, 1));
    geo.setAttribute("aDepth", new THREE.BufferAttribute(buffers.depths, 1));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(buffers.seeds, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(buffers.sizes, 1));
    geo.setAttribute("aOffset", new THREE.BufferAttribute(this.offsetPositions, 3));

    const mat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: this.project.appearance.blendMode !== "additive",
      blending:
        this.project.appearance.blendMode === "additive"
          ? THREE.AdditiveBlending
          : THREE.NormalBlending,
      uniforms: this.buildUniforms(),
    });

    this.geometry = geo;
    this.material = mat;
    this.points = new THREE.Points(geo, mat);
    this.scene.add(this.points);

    const durationMs = performance.now() - t0;
    this.emit("generated", {
      mode: gen.id,
      count: buffers.count,
      durationMs,
    });
  }

  private buildUniforms(): Record<string, THREE.IUniform> {
    const a = this.project.appearance;
    const fx = compileEffectUniforms(this.project.effects);
    return {
      uTime: { value: this.elapsedTime },
      uPixelRatio: { value: this.renderer.getPixelRatio() },
      uBaseSize: { value: a.particleSize },
      uSizeRandomness: { value: a.sizeRandomness },
      uColorRandomness: { value: a.colorRandomness },
      uOpacity: { value: a.opacity },
      uBrightness: { value: a.brightness },
      uContrast: { value: a.contrast },
      uSaturation: { value: a.saturation },
      uGlow: { value: a.glow },
      uDepthFade: { value: a.depthFade },
      uMorphProgress: { value: this.morphProgress },
      uShape: { value: SHAPE_INDEX_MAP[a.particleShape] ?? 2 },
      uColorMode: { value: COLOR_MODE_INDEX_MAP[a.colorMode] ?? 0 },
      uPrimaryColor: { value: new THREE.Color(a.primaryColor) },
      uSecondaryColor: { value: new THREE.Color(a.secondaryColor) },
      uExplosion: { value: fx.explosion },
      uAssembly: { value: fx.assembly },
      uWave: { value: fx.wave },
      uWaveSpeed: { value: fx.waveSpeed },
      uRipple: { value: fx.ripple },
      uVortex: { value: fx.vortex },
      uSpiral: { value: fx.spiral },
      uTurbulence: { value: fx.turbulence },
      uNoise: { value: fx.noise },
      uMagnetic: { value: fx.magnetic },
      uGravity: { value: fx.gravity },
      uFloat: { value: fx.floatAmp },
      uScatter: { value: fx.scatter },
      uPulse: { value: fx.pulse },
      uDissolve: { value: fx.dissolve },
      uColorShift: { value: fx.colorShift },
      uDepthDisplacement: { value: fx.depthDisplacement },
      uTrails: { value: fx.trails },
      uOrbit: { value: fx.orbit },
      uAudioBass: { value: 0 },
      uAudioMid: { value: 0 },
      uAudioTreble: { value: 0 },
      uPointerWorld: { value: new THREE.Vector3() },
      uPointerActive: { value: 0 },
      uInteractionMode: { value: 0 },
      uInteractionStrength: { value: this.project.physics.interactionStrength },
      uInteractionRadius: { value: this.project.physics.interactionRadius },
    };
  }

  private syncUniforms(): void {
    if (!this.material) return;
    const u = this.material.uniforms;
    const a = this.project.appearance;
    const fx = compileEffectUniforms(this.project.effects);

    u.uBaseSize!.value = a.particleSize;
    u.uSizeRandomness!.value = a.sizeRandomness;
    u.uColorRandomness!.value = a.colorRandomness;
    u.uOpacity!.value = a.opacity;
    u.uBrightness!.value = a.brightness;
    u.uContrast!.value = a.contrast;
    u.uSaturation!.value = a.saturation;
    u.uGlow!.value = a.glow;
    u.uDepthFade!.value = a.depthFade;
    u.uShape!.value = SHAPE_INDEX_MAP[a.particleShape] ?? 2;
    u.uColorMode!.value = COLOR_MODE_INDEX_MAP[a.colorMode] ?? 0;
    (u.uPrimaryColor!.value as THREE.Color).set(a.primaryColor);
    (u.uSecondaryColor!.value as THREE.Color).set(a.secondaryColor);

    this.material.blending =
      a.blendMode === "additive" ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.material.depthWrite = a.blendMode !== "additive";
    this.material.needsUpdate = true;

    u.uExplosion!.value = fx.explosion;
    u.uAssembly!.value = fx.assembly;
    u.uWave!.value = fx.wave;
    u.uWaveSpeed!.value = fx.waveSpeed;
    u.uRipple!.value = fx.ripple;
    u.uVortex!.value = fx.vortex;
    u.uSpiral!.value = fx.spiral;
    u.uTurbulence!.value = fx.turbulence;
    u.uNoise!.value = fx.noise;
    u.uMagnetic!.value = fx.magnetic;
    u.uGravity!.value = fx.gravity;
    u.uFloat!.value = fx.floatAmp;
    u.uScatter!.value = fx.scatter;
    u.uPulse!.value = fx.pulse;
    u.uDissolve!.value = fx.dissolve;
    u.uColorShift!.value = fx.colorShift;
    u.uDepthDisplacement!.value = fx.depthDisplacement;
    u.uTrails!.value = fx.trails;
    u.uOrbit!.value = fx.orbit;
  }

  private applyBackground(): void {
    const a = this.project.appearance;
    if (a.transparentBackground) {
      this.renderer.setClearColor(0x000000, 0);
    } else {
      this.renderer.setClearColor(new THREE.Color(a.backgroundColor), 1);
    }
  }

  private syncCameraType(): void {
    const wantOrtho = this.project.camera.type === "orthographic";
    const isOrtho = this.activeCamera === this.orthoCamera;
    if (wantOrtho !== isOrtho) {
      const prevPos = this.activeCamera.position.clone();
      const prevTarget = this.controls.target.clone();
      this.activeCamera = wantOrtho ? this.orthoCamera : this.perspectiveCamera;
      this.activeCamera.position.copy(prevPos);
      this.controls.object = this.activeCamera;
      this.controls.target.copy(prevTarget);
      this.controls.update();
    }
  }

  private applyQualityPixelRatio(): void {
    const tier = this.quality === "auto" ? this.adaptiveQuality : this.quality;
    const cap = QUALITY_PRESETS[tier].pixelRatioCap;
    const pr = Math.min(window.devicePixelRatio || 1, cap);
    this.renderer.setPixelRatio(pr);
    if (this.material?.uniforms.uPixelRatio) {
      this.material.uniforms.uPixelRatio.value = pr;
    }
  }

  resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    const aspect = width / height;
    this.perspectiveCamera.aspect = aspect;
    this.perspectiveCamera.updateProjectionMatrix();
    const frustum = 5.5;
    this.orthoCamera.left = (-frustum * aspect) / 2;
    this.orthoCamera.right = (frustum * aspect) / 2;
    this.orthoCamera.top = frustum / 2;
    this.orthoCamera.bottom = -frustum / 2;
    this.orthoCamera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  /**
   * Exports current viewport as a PNG Blob with optional 1x/2x/4x scale and transparency.
   */
  async exportPNG(options: PngExportOptions): Promise<Blob> {
    const prevW = this.canvas.width;
    const prevH = this.canvas.height;
    const prevPR = this.renderer.getPixelRatio();
    const prevTransparent = this.project.appearance.transparentBackground;

    try {
      const cssW = Math.max(1, this.canvas.clientWidth || 1280);
      const cssH = Math.max(1, this.canvas.clientHeight || 720);
      this.project.appearance.transparentBackground = options.transparent;
      this.applyBackground();
      this.renderer.setPixelRatio(options.scale);
      this.renderer.setSize(cssW, cssH, false);
      if (this.material?.uniforms.uPixelRatio) {
        this.material.uniforms.uPixelRatio.value = options.scale;
      }
      this.renderer.render(this.scene, this.activeCamera);

      return await new Promise<Blob>((resolve, reject) => {
        this.canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Failed to encode PNG from canvas."));
        }, "image/png");
      });
    } finally {
      this.project.appearance.transparentBackground = prevTransparent;
      this.applyBackground();
      this.renderer.setPixelRatio(prevPR);
      this.renderer.setSize(prevW / prevPR, prevH / prevPR, false);
      if (this.material?.uniforms.uPixelRatio) {
        this.material.uniforms.uPixelRatio.value = prevPR;
      }
      this.renderer.render(this.scene, this.activeCamera);
    }
  }

  async exportGIF(options: GifExportOptions): Promise<Blob> {
    const wasPlaying = this.timeline.isPlaying();
    this.pauseTimeline();
    try {
      return await exportCanvasToGif(
        (t) => this.renderAtTime(t),
        this.canvas,
        options,
      );
    } finally {
      if (wasPlaying) this.playTimeline();
    }
  }

  async exportWebM(options: VideoExportOptions): Promise<Blob> {
    const wasPlaying = this.timeline.isPlaying();
    this.pauseTimeline();
    try {
      return await exportCanvasToWebM(
        (t) => this.renderAtTime(t),
        this.canvas,
        options,
      );
    } finally {
      if (wasPlaying) this.playTimeline();
    }
  }

  captureThumbnail(size = 240): string {
    const off = document.createElement("canvas");
    off.width = size;
    off.height = Math.round((size * 9) / 16);
    const ctx = off.getContext("2d");
    if (!ctx) return "";
    this.renderer.render(this.scene, this.activeCamera);
    ctx.drawImage(this.canvas, 0, 0, off.width, off.height);
    return off.toDataURL("image/png", 0.72);
  }

  private renderAtTime(t: number): void {
    this.timeline.seek(t);
    this.elapsedTime = t;
    if (this.material?.uniforms.uTime) {
      this.material.uniforms.uTime.value = t;
    }
    this.applyTimelineValues(this.timeline.step(0));
    this.renderer.render(this.scene, this.activeCamera);
  }

  private applyTimelineValues(vals: Partial<Record<string, number>>): void {
    if (!this.material) return;
    const u = this.material.uniforms;
    if (vals.explosion !== undefined && u.uExplosion) u.uExplosion.value = vals.explosion;
    if (vals.waveAmplitude !== undefined && u.uWave) u.uWave.value = vals.waveAmplitude;
    if (vals.depthIntensity !== undefined && u.uDepthDisplacement) {
      u.uDepthDisplacement.value = (vals.depthIntensity - 0.8) * 0.65;
    }
    if (vals.particleSize !== undefined && u.uBaseSize) u.uBaseSize.value = vals.particleSize;
    if (vals.opacity !== undefined && u.uOpacity) u.uOpacity.value = vals.opacity;
    if (vals.brightness !== undefined && u.uBrightness) u.uBrightness.value = vals.brightness;
    if (vals.glow !== undefined && u.uGlow) u.uGlow.value = vals.glow;
    if (vals.rotationY !== undefined && this.points) {
      this.points.rotation.y = vals.rotationY;
    }
  }

  private updateInteractivePhysics(): void {
    const mode = this.project.physics.interactionMode;
    if (
      !this.geometry ||
      !this.currentBuffers ||
      !this.offsetPositions ||
      !this.offsetVelocities
    ) {
      return;
    }

    const pos = this.currentBuffers.positions;
    const seeds = this.currentBuffers.seeds;
    const off = this.offsetPositions;
    const vel = this.offsetVelocities;
    const n = this.currentBuffers.count;
    const radius = this.project.physics.interactionRadius;
    const radiusSq = radius * radius;
    const strength = this.project.physics.interactionStrength * 0.009;
    const damping = this.project.physics.damping;
    const spring = this.project.physics.springStrength;
    const maxD = this.project.physics.maxDisplacement;

    // Adaptive fallback: <= 65k uses CPU spring-damped velocity persistence;
    // > 65k seamlessly switches to smooth GPU vertex-shader cursor force field.
    const useCpuSpring = n <= 65000;
    const shouldInteract = this.pointerActive && mode !== "none";
    let moved = false;

    if (shouldInteract) {
      this.raycaster.setFromCamera(this.pointerNDC, this.activeCamera);
      this.raycaster.ray.intersectPlane(this.interactionPlane, this.pointerWorld);
      if (this.smoothedPointerActive < 0.02) {
        // Snap smoothly on first hover so it doesn't drag in from the origin
        this.smoothedPointerWorld.copy(this.pointerWorld);
      } else {
        this.smoothedPointerWorld.lerp(this.pointerWorld, 0.14);
      }
    }

    const targetActive = shouldInteract ? 1.0 : 0.0;
    this.smoothedPointerActive += (targetActive - this.smoothedPointerActive) * 0.1;

    if (this.material) {
      const u = this.material.uniforms;
      const gpuMode =
        mode === "attract" || mode === "magnetic"
          ? 1
          : mode === "repel"
            ? 2
            : mode === "vortex"
              ? 3
              : mode === "wave"
                ? 4
                : 0;
      (u.uPointerWorld!.value as THREE.Vector3).copy(this.smoothedPointerWorld);
      u.uPointerActive!.value = !useCpuSpring ? this.smoothedPointerActive : 0.0;
      u.uInteractionMode!.value = gpuMode;
      u.uInteractionStrength!.value = this.project.physics.interactionStrength;
      u.uInteractionRadius!.value = this.project.physics.interactionRadius;
    }

    const px = this.smoothedPointerWorld.x;
    const py = this.smoothedPointerWorld.y;
    const pz = this.smoothedPointerWorld.z;

    const stepCount = useCpuSpring ? n : 0;
    for (let i = 0; i < stepCount; i++) {
      const i3 = i * 3;
      let ox = off[i3] ?? 0;
      let oy = off[i3 + 1] ?? 0;
      let oz = off[i3 + 2] ?? 0;
      let vx = vel[i3] ?? 0;
      let vy = vel[i3 + 1] ?? 0;
      let vz = vel[i3 + 2] ?? 0;

      if (this.smoothedPointerActive > 0.01 && mode !== "none") {
        const cx = (pos[i3] ?? 0) + ox;
        const cy = (pos[i3 + 1] ?? 0) + oy;
        const cz = (pos[i3 + 2] ?? 0) + oz;
        const dx = cx - px;
        const dy = cy - py;
        const dz = cz - pz;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < radiusSq && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const u = d / radius;
          const norm = 1 - u;
          const seed = seeds[i] ?? 0.5;
          const vary = 0.35 + 0.9 * seed;
          // Cubic smoothstep falloff for silky fluid motion
          const falloff = norm * norm * (3 - 2 * norm) * strength * this.smoothedPointerActive * vary;
          if (mode === "repel") {
            // Soft off-center ripple + tiny swirl + 3D lift (no hollow bald spot)
            const centerFade = Math.min(1, u / 0.35);
            const bell = centerFade * (2 - centerFade) * norm * norm * 2.2;
            const rAmt = bell * strength * this.smoothedPointerActive * vary * 1.45;
            const tx = -dy / d;
            const ty = dx / d;
            const twist = (seed - 0.5) * 0.85;
            vx += (dx / d + tx * twist) * rAmt;
            vy += (dy / d + ty * twist) * rAmt;
            vz += Math.sin(seed * 6.28318 + this.elapsedTime * 2) * rAmt * 0.7;
          } else if (mode === "attract" || mode === "magnetic") {
            vx -= (dx / d) * falloff * 1.5;
            vy -= (dy / d) * falloff * 1.5;
            vz -= (dz / d) * falloff * 0.8;
          } else if (mode === "vortex") {
            vx += (-dy / d) * falloff * 1.8;
            vy += (dx / d) * falloff * 1.8;
          } else if (mode === "wave") {
            vz += Math.sin(d * 6 - this.elapsedTime * 8) * falloff * 2.5;
          }
        }
      }

      // Spring force back toward original formation
      vx -= ox * spring;
      vy -= oy * spring;
      vz -= oz * spring;

      vx *= damping;
      vy *= damping;
      vz *= damping;

      ox = Math.max(-maxD, Math.min(maxD, ox + vx));
      oy = Math.max(-maxD, Math.min(maxD, oy + vy));
      oz = Math.max(-maxD, Math.min(maxD, oz + vz));

      if (Math.abs(ox) > 1e-4 || Math.abs(oy) > 1e-4 || Math.abs(oz) > 1e-4 || Math.abs(vx) > 1e-4) {
        moved = true;
      }

      off[i3] = ox;
      off[i3 + 1] = oy;
      off[i3 + 2] = oz;
      vel[i3] = vx;
      vel[i3 + 1] = vy;
      vel[i3 + 2] = vz;
    }

    if (moved) {
      const attr = this.geometry.getAttribute("aOffset") as THREE.BufferAttribute | undefined;
      if (attr) attr.needsUpdate = true;
    }
  }

  private renderSingleFrame(dt: number): void {
    if (this.contextLost || this.disposed) return;

    if (this.simulationPlaying) {
      this.elapsedTime += dt;
    }
    if (this.material?.uniforms.uTime) {
      this.material.uniforms.uTime.value = this.elapsedTime;
    }

    if (this.timeline.isPlaying()) {
      const vals = this.timeline.step(dt);
      this.applyTimelineValues(vals);
      this.emit("timelineTick", { time: this.timeline.getTime(), playing: true });
    }

    if (this.audioConfig.enabled && this.audio.isActive() && this.material) {
      const m = this.audio.sample(this.audioConfig.smoothing, this.audioConfig.sensitivity);
      this.material.uniforms.uAudioBass!.value = this.audioConfig.targetSize ? m.bass : 0;
      this.material.uniforms.uAudioMid!.value = this.audioConfig.targetWave ? m.mid : 0;
      this.material.uniforms.uAudioTreble!.value = this.audioConfig.targetBrightness ? m.treble : 0;
      this.emit("audio", m);
    }

    this.updateInteractivePhysics();
    this.controls.update();
    this.renderer.render(this.scene, this.activeCamera);
  }

  private startLoop(): void {
    this.lastFrameTs = performance.now();
    const tick = (ts: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);

      const frameMs = Math.min(100, Math.max(1, ts - this.lastFrameTs));
      this.lastFrameTs = ts;
      const dt = frameMs / 1000;

      this.renderSingleFrame(dt);

      const fps = 1000 / frameMs;
      this.fpsSamples.push(fps);
      if (this.fpsSamples.length > 30) this.fpsSamples.shift();

      if (ts - this.lastStatsTs > 500) {
        this.lastStatsTs = ts;
        const avgFps =
          this.fpsSamples.reduce((a, b) => a + b, 0) / Math.max(1, this.fpsSamples.length);

        const stats: EngineStats = {
          fps: Math.round(avgFps),
          frameTimeMs: Number(frameMs.toFixed(1)),
          particleCount: this.currentBuffers?.count ?? 0,
          pixelRatio: this.renderer.getPixelRatio(),
          quality: this.quality === "auto" ? this.adaptiveQuality : this.quality,
          drawCalls: this.renderer.info.render.calls,
          webglVersion: this.webglVersion,
          contextLost: this.contextLost,
        };
        this.emit("stats", stats);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerActive = true;
  };

  private handlePointerLeave = () => {
    this.pointerActive = false;
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.emit("contextLost", undefined);
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.regenerateParticles();
    this.emit("contextRestored", undefined);
  };

  private bindEvents(): void {
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerleave", this.handlePointerLeave);
    this.canvas.addEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.handleContextRestored);

    if (typeof ResizeObserver !== "undefined" && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          this.resize(entry.contentRect.width, entry.contentRect.height);
        }
      });
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  private disposeParticles(): void {
    if (this.points) {
      this.scene.remove(this.points);
      this.points = null;
    }
    if (this.geometry) {
      this.geometry.dispose();
      this.geometry = null;
    }
    if (this.material) {
      this.material.dispose();
      this.material = null;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.activeImageAbort?.abort();
    this.imageWorker.dispose();
    this.audio.stop();
    this.resizeObserver?.disconnect();
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerleave", this.handlePointerLeave);
    this.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.handleContextRestored);
    this.controls.dispose();
    this.disposeParticles();
    this.gridHelper.geometry.dispose();
    (this.gridHelper.material as THREE.Material).dispose();
    this.axesHelper.geometry.dispose();
    (this.axesHelper.material as THREE.Material).dispose();
    this.renderer.dispose();
    this.listeners.clear();
  }
}
