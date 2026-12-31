import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  composeRotations4D,
  createZeroRotations,
  getGeometry4D,
  mulMat4Vec4,
  particleSliceAlpha,
  project4Dto3D,
  slicePolytopeAtW,
  vec4,
  type Polytope4D,
  type ProjectionMode4D,
  type RotationAngles4D,
  type RotationPlane,
  type Vector4D,
} from "@pxl3d/math-4d";

export interface Engine4DState {
  geometryId: string;
  projection: ProjectionMode4D;
  projectionDistance: number;
  rotations: RotationAngles4D;
  autoRotate: boolean;
  autoRotateSpeed: number;
  sliceEnabled: boolean;
  slicePosition: number;
  sliceThickness: number;
  colorByW: boolean;
  showWireframe: boolean;
  pointSize: number;
  opacity: number;
  particleCount: number;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
}

export interface Engine4DStats {
  fps: number;
  particleCount: number;
  vertices: number;
  edges: number;
  faces: number;
  cells: number;
  sliceVertices: number;
  sliceEdges: number;
}

export function createDefault4DState(): Engine4DState {
  return {
    geometryId: "tesseract",
    projection: "perspective",
    projectionDistance: 4.2,
    rotations: { ...createZeroRotations(), XW: 0.45, YW: 0.25 },
    autoRotate: true,
    autoRotateSpeed: 0.45,
    sliceEnabled: false,
    slicePosition: 0,
    sliceThickness: 0.35,
    colorByW: true,
    showWireframe: true,
    pointSize: 1.0,
    opacity: 0.95,
    particleCount: 4000,
    primaryColor: "#40bff0",
    secondaryColor: "#a855f7",
    backgroundColor: "#09090d",
  };
}

/**
 * Authoritative 4D mathematics engine rendered in Three.js via true 4D→3D projection.
 * Note: 4D transformations and topology-aware W slicing run on CPU typed arrays;
 * Three.js handles GPU rendering of projected points, wireframe edges, and slice overlays.
 */
export class PXL4DEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private gridHelper: THREE.GridHelper;
  private axesHelper: THREE.AxesHelper;

  private pointsObj: THREE.Points | null = null;
  private wireObj: THREE.LineSegments | null = null;
  private sliceObj: THREE.LineSegments | null = null;
  private vertexPointsObj: THREE.Points | null = null;

  private polytope: Polytope4D;
  private state: Engine4DState;
  private rafId: number | null = null;
  private lastTs = 0;
  private lastStatsTs = 0;
  private fpsSamples: number[] = [];
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private onStatsCb?: (stats: Engine4DStats) => void;
  private onTickCb?: (rotations: RotationAngles4D) => void;

  private colorA = new THREE.Color();
  private colorB = new THREE.Color();
  private sliceColor = new THREE.Color("#fbbf24");

  constructor(options: {
    canvas: HTMLCanvasElement;
    initialState?: Partial<Engine4DState>;
    onStats?: (stats: Engine4DStats) => void;
    onTick?: (rotations: RotationAngles4D) => void;
  }) {
    this.canvas = options.canvas;
    this.onStatsCb = options.onStats;
    this.onTickCb = options.onTick;
    this.state = {
      ...createDefault4DState(),
      ...options.initialState,
      rotations: {
        ...createDefault4DState().rotations,
        ...options.initialState?.rotations,
      },
    };
    this.polytope = getGeometry4D(this.state.geometryId).generate(this.state.particleCount);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.setClearColor(new THREE.Color(this.state.backgroundColor), 1);

    this.scene = new THREE.Scene();
    const w = Math.max(1, this.canvas.clientWidth || 800);
    const h = Math.max(1, this.canvas.clientHeight || 600);
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.05, 100);
    this.camera.position.set(0, 0.6, 5.2);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;

    this.gridHelper = new THREE.GridHelper(10, 20, 0x292934, 0x191922);
    this.gridHelper.position.y = -2.2;
    this.scene.add(this.gridHelper);

    this.axesHelper = new THREE.AxesHelper(1.8);
    this.axesHelper.visible = false;
    this.scene.add(this.axesHelper);

    this.resize(w, h);
    if (typeof ResizeObserver !== "undefined" && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          this.resize(entry.contentRect.width, entry.contentRect.height);
        }
      });
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    this.rebuildBuffers();
    this.updateFrame(0);
    this.startLoop();
  }

  getState(): Engine4DState {
    return structuredClone(this.state);
  }

  updateState(partial: Partial<Engine4DState>): void {
    const geomChanged =
      (partial.geometryId !== undefined && partial.geometryId !== this.state.geometryId) ||
      (partial.particleCount !== undefined && partial.particleCount !== this.state.particleCount);

    this.state = {
      ...this.state,
      ...partial,
      rotations: partial.rotations ? { ...this.state.rotations, ...partial.rotations } : this.state.rotations,
    };

    if (partial.backgroundColor) {
      this.renderer.setClearColor(new THREE.Color(this.state.backgroundColor), 1);
    }

    if (geomChanged) {
      this.polytope = getGeometry4D(this.state.geometryId).generate(this.state.particleCount);
      this.rebuildBuffers();
    }
    this.updateFrame(0);
  }

  setRotation(plane: RotationPlane, angle: number): void {
    this.state.rotations[plane] = angle;
    this.updateFrame(0);
  }

  resetRotations(): void {
    this.state.rotations = createZeroRotations();
    this.updateFrame(0);
  }

  setOverlays(options: { grid?: boolean; axes?: boolean }): void {
    if (options.grid !== undefined) this.gridHelper.visible = options.grid;
    if (options.axes !== undefined) this.axesHelper.visible = options.axes;
  }

  resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
  }

  async exportPNG(): Promise<Blob> {
    this.renderer.render(this.scene, this.camera);
    return await new Promise<Blob>((resolve, reject) => {
      this.canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error("Failed to encode 4D PNG."));
      }, "image/png");
    });
  }

  private clearObjects(): void {
    for (const obj of [this.pointsObj, this.wireObj, this.sliceObj, this.vertexPointsObj]) {
      if (!obj) continue;
      this.scene.remove(obj);
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
    this.pointsObj = null;
    this.wireObj = null;
    this.sliceObj = null;
    this.vertexPointsObj = null;
  }

  private rebuildBuffers(): void {
    this.clearObjects();

    const pCount = this.polytope.particleCount;
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pCount * 3), 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pCount * 3), 3));
    const pMat = new THREE.PointsMaterial({
      size: Math.max(0.02, this.state.pointSize * 0.018),
      vertexColors: true,
      transparent: true,
      opacity: this.state.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.pointsObj = new THREE.Points(pGeo, pMat);
    this.scene.add(this.pointsObj);

    // Wireframe edges
    if (this.polytope.edges.length > 0) {
      const eCount = this.polytope.edges.length;
      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(eCount * 2 * 3), 3));
      wGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(eCount * 2 * 3), 3));
      const wMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
      });
      this.wireObj = new THREE.LineSegments(wGeo, wMat);
      this.scene.add(this.wireObj);
    }

    // Highlighted corner vertices
    if (this.polytope.vertices.length > 0) {
      const vGeo = new THREE.BufferGeometry();
      vGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array(this.polytope.vertices.length * 3), 3),
      );
      const vMat = new THREE.PointsMaterial({
        size: 0.14,
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
      });
      this.vertexPointsObj = new THREE.Points(vGeo, vMat);
      this.scene.add(this.vertexPointsObj);
    }

    // Genuine hyperplane slice overlay mesh
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(128 * 2 * 3), 3));
    const sMat = new THREE.LineBasicMaterial({
      color: this.sliceColor,
      transparent: true,
      opacity: 1.0,
    });
    this.sliceObj = new THREE.LineSegments(sGeo, sMat);
    this.sliceObj.visible = false;
    this.scene.add(this.sliceObj);
  }

  private updateFrame(dt: number): void {
    if (this.state.autoRotate && dt > 0) {
      const sp = this.state.autoRotateSpeed * dt;
      this.state.rotations.XW += sp;
      this.state.rotations.ZW += sp * 0.65;
      this.onTickCb?.({ ...this.state.rotations });
    }

    const mat4 = composeRotations4D(this.state.rotations);
    this.colorA.set(this.state.primaryColor);
    this.colorB.set(this.state.secondaryColor);

    const projOpts = {
      mode: this.state.projection,
      distance: this.state.projectionDistance,
    };

    // Transform & project particle cloud
    if (this.pointsObj) {
      const pMat = this.pointsObj.material as THREE.PointsMaterial;
      pMat.size = Math.max(0.015, this.state.pointSize * 0.018);
      pMat.opacity = this.state.opacity;

      const posAttr = this.pointsObj.geometry.getAttribute("position") as THREE.BufferAttribute;
      const colAttr = this.pointsObj.geometry.getAttribute("color") as THREE.BufferAttribute;
      const src = this.polytope.particles;
      const n = this.polytope.particleCount;
      const tmp = new THREE.Color();

      for (let i = 0; i < n; i++) {
        const tv = mulMat4Vec4(
          mat4,
          vec4(src[i * 4], src[i * 4 + 1], src[i * 4 + 2], src[i * 4 + 3]),
        );
        const pp = project4Dto3D(tv, projOpts);

        const sliceFade = this.state.sliceEnabled
          ? particleSliceAlpha(tv.w, this.state.slicePosition, this.state.sliceThickness)
          : 1;

        if (!pp.valid || sliceFade < 0.02) {
          posAttr.setXYZ(i, 9999, 9999, 9999);
          continue;
        }

        posAttr.setXYZ(i, pp.x, pp.y, pp.z);
        const wt = Math.max(0, Math.min(1, (tv.w + 1.5) / 3));
        if (this.state.colorByW) {
          tmp.copy(this.colorA).lerp(this.colorB, wt);
        } else {
          tmp.copy(this.colorA);
        }
        tmp.multiplyScalar(sliceFade);
        colAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }

    // Transform polytope vertices for wireframe & genuine hyperplane slicing
    const transformedVerts: Vector4D[] = this.polytope.vertices.map((v) => mulMat4Vec4(mat4, v));
    const projectedVerts = transformedVerts.map((v) => project4Dto3D(v, projOpts));

    if (this.vertexPointsObj) {
      this.vertexPointsObj.visible = this.state.showWireframe;
      const attr = this.vertexPointsObj.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < projectedVerts.length; i++) {
        const p = projectedVerts[i]!;
        attr.setXYZ(i, p.valid ? p.x : 9999, p.valid ? p.y : 9999, p.valid ? p.z : 9999);
      }
      attr.needsUpdate = true;
    }

    if (this.wireObj) {
      this.wireObj.visible = this.state.showWireframe;
      const posAttr = this.wireObj.geometry.getAttribute("position") as THREE.BufferAttribute;
      const colAttr = this.wireObj.geometry.getAttribute("color") as THREE.BufferAttribute;
      const tmp = new THREE.Color();

      for (let e = 0; e < this.polytope.edges.length; e++) {
        const [aIdx, bIdx] = this.polytope.edges[e]!;
        const pa = projectedVerts[aIdx]!;
        const pb = projectedVerts[bIdx]!;
        const i2 = e * 2;
        if (!pa.valid || !pb.valid) {
          posAttr.setXYZ(i2, 9999, 9999, 9999);
          posAttr.setXYZ(i2 + 1, 9999, 9999, 9999);
          continue;
        }
        posAttr.setXYZ(i2, pa.x, pa.y, pa.z);
        posAttr.setXYZ(i2 + 1, pb.x, pb.y, pb.z);

        const wa = Math.max(0, Math.min(1, (pa.w + 1.5) / 3));
        const wb = Math.max(0, Math.min(1, (pb.w + 1.5) / 3));
        const fade = this.state.sliceEnabled ? 0.28 : 1.0;
        tmp.copy(this.colorA).lerp(this.colorB, wa).multiplyScalar(fade);
        colAttr.setXYZ(i2, tmp.r, tmp.g, tmp.b);
        tmp.copy(this.colorA).lerp(this.colorB, wb).multiplyScalar(fade);
        colAttr.setXYZ(i2 + 1, tmp.r, tmp.g, tmp.b);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }

    // Genuine topology-aware hyperplane cross-section slice
    let sliceVertsCount = 0;
    let sliceEdgesCount = 0;
    if (this.sliceObj) {
      if (this.state.sliceEnabled && this.polytope.faces.length > 0) {
        const slice = slicePolytopeAtW(this.polytope, transformedVerts, this.state.slicePosition);
        sliceVertsCount = slice.vertices.length;
        sliceEdgesCount = slice.edges.length;
        const posAttr = this.sliceObj.geometry.getAttribute("position") as THREE.BufferAttribute;
        const maxEdges = Math.min(128, slice.edges.length);
        for (let i = 0; i < maxEdges; i++) {
          const [u, v] = slice.edges[i]!;
          const va = slice.vertices[u]!;
          const vb = slice.vertices[v]!;
          posAttr.setXYZ(i * 2, va.x, va.y, va.z);
          posAttr.setXYZ(i * 2 + 1, vb.x, vb.y, vb.z);
        }
        this.sliceObj.geometry.setDrawRange(0, maxEdges * 2);
        posAttr.needsUpdate = true;
        this.sliceObj.visible = maxEdges > 0;
      } else {
        this.sliceObj.visible = false;
      }
    }

    const now = performance.now();
    if (dt > 0) {
      this.fpsSamples.push(1 / dt);
      if (this.fpsSamples.length > 25) this.fpsSamples.shift();
    }
    if (this.onStatsCb && now - this.lastStatsTs > 350) {
      this.lastStatsTs = now;
      const avg =
        this.fpsSamples.reduce((a, b) => a + b, 0) / Math.max(1, this.fpsSamples.length);
      this.onStatsCb({
        fps: Math.round(avg || 60),
        particleCount: this.polytope.particleCount,
        vertices: this.polytope.vertices.length,
        edges: this.polytope.edges.length,
        faces: this.polytope.faces.length,
        cells: this.polytope.cells.length,
        sliceVertices: sliceVertsCount,
        sliceEdges: sliceEdgesCount,
      });
    }
  }

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.updateFrame(dt);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.clearObjects();
    this.gridHelper.geometry.dispose();
    (this.gridHelper.material as THREE.Material).dispose();
    this.axesHelper.geometry.dispose();
    (this.axesHelper.material as THREE.Material).dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
