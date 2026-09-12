/**
 * G.R.I.D. Studio — Rig2D Zig WebAssembly Core Loader & Bridge
 * High-performance 60 FPS 2D Skeletal Skinning & Deformation (~1.2ms/frame on mobile)
 */

export interface BoneState {
  id: number;
  parent: number;
  headX: number;
  headY: number;
  tailX: number;
  tailY: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  deltaAngleRad: number;
  deltaAngleDeg: number;
  worldAngleRad: number;
  worldAngleDeg: number;
  length: number;
}

export interface RigWasmCore {
  resetAll(): void;
  addBone(headX: number, headY: number, tailX: number, tailY: number, parent?: number): number;
  setParent(id: number, parent: number): void;
  setTransform(id: number, rotDeg: number): void;
  setOffset(id: number, offX: number, offY: number): void;
  removeBone(id: number): void;
  update(): void;
  getBoneCount(): number;
  getWorldMatrix(id: number): Float32Array;
  getBoneInfo(id: number): BoneState | null;
  assignAutoWeights(): void;
  setWeightPaint(boneId: number, vertexIdx: number, weight: number): void;
  evaluateSkinning(inX: Float32Array, inY: Float32Array): { outX: Float32Array; outY: Float32Array };
  splitLayerByBone(srcRgba: Uint8ClampedArray, width: number, height: number, boneId: number): Uint8ClampedArray;
  autoBindLayer(boneId: number, layerIdx: number): void;
  addFabrikIK(tipId: number, targetX: number, targetY: number, chainLen: number): void;
  addLimitRotation(id: number, minDeg: number, maxDeg: number): void;
  setBendy(id: number, segments: number, curveFactor: number): void;
  insertKeyframe(boneId: number, timeMs: number, rotDeg: number): void;
  removeKeyframe(boneId: number, timeMs: number): void;
  evaluateAnim(timeMs: number): void;
  setInterpolation(mode: 0 | 1 | 2): void;
  bakePose(srcRgba: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray;
  renderToRgbaBuffer(srcRgba: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray;
  exportJson(): any;
  createGpLayer(): number;
  addGpStroke(layerId: number, pointsX: Float32Array, pointsY: Float32Array, colorRgba?: number): void;
  syncFromPreset(bonesList: any[]): void;
  deformCanvas(sourceCanvas: HTMLCanvasElement, bones: any[], w: number, h: number): HTMLCanvasElement;
  autoSegmentLayer(layer: any, bones: any[], w: number, h: number): { layers: any[]; bones: any[] };
}

let rigCoreInstance: RigWasmCore | null = null;
let initPromise: Promise<RigWasmCore> | null = null;

export function isRigInitialized(): boolean {
  return rigCoreInstance !== null;
}

export function getRigInstance(): RigWasmCore | null {
  return rigCoreInstance;
}

/**
 * Lazy loads /rig2d.wasm on-demand (only when entering Rig Mode B/R).
 * Zero bundle bloat when Rig Mode is not used.
 */
export async function initRig(): Promise<RigWasmCore> {
  if (rigCoreInstance) return rigCoreInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    let instance: WebAssembly.Instance;

    try {
      // 1. Try streaming instantiation
      const response = await fetch('/rig2d.wasm');
      if (!response.ok) {
        throw new Error(`Failed to fetch /rig2d.wasm: ${response.status} ${response.statusText}`);
      }

      if ('instantiateStreaming' in WebAssembly) {
        try {
          const res = await WebAssembly.instantiateStreaming(response.clone(), {});
          instance = res.instance;
        } catch {
          // Fallback to arrayBuffer if streaming failed
          const bytes = await response.arrayBuffer();
          const res = await WebAssembly.instantiate(bytes, {});
          instance = res.instance;
        }
      } else {
        const bytes = await response.arrayBuffer();
        const res = await WebAssembly.instantiate(bytes, {});
        instance = res.instance;
      }
    } catch (err) {
      console.warn('[Rig2D WASM] Falling back to local arrayBuffer load:', err);
      const response = await fetch('/rig2d.wasm');
      const bytes = await response.arrayBuffer();
      const res = await WebAssembly.instantiate(bytes, {});
      instance = res.instance;
    }

    const exp = instance.exports as any;
    const memory = exp.memory as WebAssembly.Memory;

    // Reset initial state
    exp.bone_reset_all();

    // Map WASM ID to caller bone ID and vice versa
    const idToWasmMap = new Map<string | number, number>();
    const wasmToIdMap = new Map<number, string | number>();

    const core: RigWasmCore = {
      resetAll() {
        exp.bone_reset_all();
        idToWasmMap.clear();
        wasmToIdMap.clear();
      },

      addBone(headX, headY, tailX, tailY, parent = -1) {
        return exp.bone_add(headX, headY, tailX, tailY, parent);
      },

      setParent(id, parent) {
        exp.bone_set_parent(id, parent);
      },

      setTransform(id, rotDeg) {
        exp.bone_set_transform(id, rotDeg);
      },

      setOffset(id, offX, offY) {
        exp.bone_set_offset(id, offX, offY);
      },

      removeBone(id) {
        exp.bone_remove(id);
      },

      update() {
        exp.update();
      },

      getBoneCount() {
        return exp.get_bone_count();
      },

      getWorldMatrix(id) {
        const ptr = exp.bone_get_world_matrix(id);
        return new Float32Array(memory.buffer, ptr, 6);
      },

      getBoneInfo(id) {
        const bufPtr = exp.alloc_buffer(14 * 4);
        exp.bone_get_info(id, bufPtr);
        const data = new Float32Array(memory.buffer, bufPtr, 14);
        const res: BoneState = {
          id,
          parent: Math.round(data[13]),
          headX: data[0],
          headY: data[1],
          tailX: data[2],
          tailY: data[3],
          startX: data[4],
          startY: data[5],
          endX: data[6],
          endY: data[7],
          deltaAngleRad: data[8],
          deltaAngleDeg: data[9],
          worldAngleRad: data[10],
          worldAngleDeg: data[11],
          length: data[12]
        };
        exp.free_buffer(bufPtr, 14 * 4);
        return res;
      },

      assignAutoWeights() {
        exp.weight_assign_auto();
      },

      setWeightPaint(boneId, vertexIdx, weight) {
        exp.weight_paint_set(boneId, vertexIdx, weight);
      },

      evaluateSkinning(inX, inY) {
        const count = inX.length;
        const byteSize = count * 4;
        const inXPtr = exp.alloc_buffer(byteSize);
        const inYPtr = exp.alloc_buffer(byteSize);
        const outXPtr = exp.alloc_buffer(byteSize);
        const outYPtr = exp.alloc_buffer(byteSize);

        new Float32Array(memory.buffer, inXPtr, count).set(inX);
        new Float32Array(memory.buffer, inYPtr, count).set(inY);

        exp.skinning_evaluate(inXPtr, inYPtr, count, outXPtr, outYPtr);

        const outX = new Float32Array(memory.buffer, outXPtr, count).slice();
        const outY = new Float32Array(memory.buffer, outYPtr, count).slice();

        exp.free_buffer(inXPtr, byteSize);
        exp.free_buffer(inYPtr, byteSize);
        exp.free_buffer(outXPtr, byteSize);
        exp.free_buffer(outYPtr, byteSize);

        return { outX, outY };
      },

      splitLayerByBone(srcRgba, width, height, boneId) {
        const byteSize = width * height * 4;
        const srcPtr = exp.alloc_buffer(byteSize);
        const outPtr = exp.alloc_buffer(byteSize);

        new Uint8ClampedArray(memory.buffer, srcPtr, byteSize).set(srcRgba);
        exp.layer_split_by_bone(srcPtr, width, height, boneId, outPtr);

        const result = new Uint8ClampedArray(memory.buffer, outPtr, byteSize).slice();
        exp.free_buffer(srcPtr, byteSize);
        exp.free_buffer(outPtr, byteSize);

        return result;
      },

      autoBindLayer(boneId, layerIdx) {
        exp.auto_bind_layer_to_bone(boneId, layerIdx);
      },

      addFabrikIK(tipId, targetX, targetY, chainLen) {
        exp.ik_add_fabrik(tipId, targetX, targetY, chainLen);
      },

      addLimitRotation(id, minDeg, maxDeg) {
        exp.limit_rotation_add(id, minDeg, maxDeg);
      },

      setBendy(id, segments, curveFactor) {
        exp.bendy_set(id, segments, curveFactor);
      },

      insertKeyframe(boneId, timeMs, rotDeg) {
        exp.keyframe_insert(boneId, timeMs, rotDeg);
      },

      removeKeyframe(boneId, timeMs) {
        exp.keyframe_remove(boneId, timeMs);
      },

      evaluateAnim(timeMs) {
        exp.anim_evaluate(timeMs);
      },

      setInterpolation(mode) {
        exp.interpolation_set(mode);
      },

      bakePose(srcRgba, width, height) {
        const byteSize = width * height * 4;
        const srcPtr = exp.alloc_buffer(byteSize);
        const outPtr = exp.alloc_buffer(byteSize);

        new Uint8ClampedArray(memory.buffer, srcPtr, byteSize).set(srcRgba);
        exp.bake_pose_to_frame(srcPtr, width, height, outPtr);

        const result = new Uint8ClampedArray(memory.buffer, outPtr, byteSize).slice();
        exp.free_buffer(srcPtr, byteSize);
        exp.free_buffer(outPtr, byteSize);

        return result;
      },

      renderToRgbaBuffer(srcRgba, width, height) {
        const byteSize = width * height * 4;
        const srcPtr = exp.alloc_buffer(byteSize);
        const outPtr = exp.alloc_buffer(byteSize);

        new Uint8ClampedArray(memory.buffer, srcPtr, byteSize).set(srcRgba);
        exp.render_to_rgba_buffer(srcPtr, width, height, outPtr);

        const result = new Uint8ClampedArray(memory.buffer, outPtr, byteSize).slice();
        exp.free_buffer(srcPtr, byteSize);
        exp.free_buffer(outPtr, byteSize);

        return result;
      },

      exportJson() {
        const maxLen = 64 * 1024;
        const bufPtr = exp.alloc_buffer(maxLen);
        const written = exp.export_json(bufPtr, maxLen);
        if (written === 0) {
          exp.free_buffer(bufPtr, maxLen);
          return { version: 1, bones: [] };
        }
        const utf8 = new TextDecoder().decode(new Uint8Array(memory.buffer, bufPtr, written));
        exp.free_buffer(bufPtr, maxLen);
        try {
          return JSON.parse(utf8);
        } catch {
          return { version: 1, bones: [] };
        }
      },

      createGpLayer() {
        return exp.gp_layer_create();
      },

      addGpStroke(layerId, pointsX, pointsY, colorRgba = 0xFFFFFFFF) {
        const count = pointsX.length;
        const byteSize = count * 4;
        const xPtr = exp.alloc_buffer(byteSize);
        const yPtr = exp.alloc_buffer(byteSize);

        new Float32Array(memory.buffer, xPtr, count).set(pointsX);
        new Float32Array(memory.buffer, yPtr, count).set(pointsY);

        exp.gp_stroke_add(layerId, xPtr, yPtr, count, colorRgba);

        exp.free_buffer(xPtr, byteSize);
        exp.free_buffer(yPtr, byteSize);
      },

      syncFromPreset(bonesList: any[]) {
        exp.bone_reset_all();
        idToWasmMap.clear();
        wasmToIdMap.clear();

        if (!bonesList || bonesList.length === 0) return;

        // Pass 1: create bones with parent = -1
        for (const b of bonesList) {
          const baseAngleRad = ((b.baseAngle || 0) * Math.PI) / 180;
          const length = b.length || 14;
          const tailX = b.x + Math.cos(baseAngleRad) * length;
          const tailY = b.y + Math.sin(baseAngleRad) * length;

          const wasmId = exp.bone_add(b.x, b.y, tailX, tailY, -1);
          idToWasmMap.set(b.id, wasmId);
          wasmToIdMap.set(wasmId, b.id);
        }

        // Pass 2: resolve parents and rotations
        for (const b of bonesList) {
          const wasmId = idToWasmMap.get(b.id);
          if (wasmId !== undefined) {
            if (b.parentId && idToWasmMap.has(b.parentId)) {
              exp.bone_set_parent(wasmId, idToWasmMap.get(b.parentId)!);
            }
            if (b.rotation) {
              exp.bone_set_transform(wasmId, b.rotation);
            }
            if (b.offsetX || b.offsetY) {
              exp.bone_set_offset(wasmId, b.offsetX || 0, b.offsetY || 0);
            }
          }
        }

        exp.update();
      },

      deformCanvas(sourceCanvas: HTMLCanvasElement, bonesList: any[], w: number, h: number): HTMLCanvasElement {
        const destCanvas = document.createElement('canvas');
        destCanvas.width = w;
        destCanvas.height = h;
        const destCtx = destCanvas.getContext('2d');
        if (!destCtx || !sourceCanvas) return destCanvas;
        destCtx.imageSmoothingEnabled = false;

        if (!bonesList || bonesList.length === 0) {
          destCtx.drawImage(sourceCanvas, 0, 0);
          return destCanvas;
        }

        // Check if any bone has rotation or offset
        const hasTransform = bonesList.some(
          (b) => Math.abs(b.rotation || 0) > 0.001 || Math.abs(b.offsetX || 0) > 0.001 || Math.abs(b.offsetY || 0) > 0.001
        );
        if (!hasTransform) {
          destCtx.drawImage(sourceCanvas, 0, 0);
          return destCanvas;
        }

        // Sync bones to WASM
        this.syncFromPreset(bonesList);

        const srcCtx = sourceCanvas.getContext('2d');
        if (!srcCtx) return destCanvas;
        const srcImg = srcCtx.getImageData(0, 0, w, h);

        const outRgba = this.renderToRgbaBuffer(srcImg.data, w, h);
        const outImg = destCtx.createImageData(w, h);
        outImg.data.set(outRgba);
        destCtx.putImageData(outImg, 0, 0);

        return destCanvas;
      },

      autoSegmentLayer(layer: any, bonesList: any[], w: number, h: number) {
        if (!layer || !layer.canvas || !bonesList || bonesList.length === 0) {
          return { layers: [layer], bones: bonesList };
        }

        this.syncFromPreset(bonesList);

        const ctx = layer.canvas.getContext('2d');
        if (!ctx) return { layers: [layer], bones: bonesList };
        const srcImg = ctx.getImageData(0, 0, w, h);

        const newLayers: any[] = [];
        const updatedBones = bonesList.map((b) => ({ ...b }));

        for (const b of bonesList) {
          const wasmId = idToWasmMap.get(b.id);
          if (wasmId === undefined) continue;

          const partRgba = this.splitLayerByBone(srcImg.data, w, h, wasmId);

          // Check if any non-zero alpha pixel exists
          let hasPixels = false;
          for (let i = 3; i < partRgba.length; i += 4) {
            if (partRgba[i] > 0) {
              hasPixels = true;
              break;
            }
          }
          if (!hasPixels) continue;

          const partCanvas = document.createElement('canvas');
          partCanvas.width = w;
          partCanvas.height = h;
          const pCtx = partCanvas.getContext('2d');
          if (pCtx) {
            pCtx.imageSmoothingEnabled = false;
            const pImg = pCtx.createImageData(w, h);
            pImg.data.set(partRgba);
            pCtx.putImageData(pImg, 0, 0);
          }

          const layerId = `layer_${b.id}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
          newLayers.push({
            id: layerId,
            name: b.name || `Bone ${b.id}`,
            visible: true,
            locked: false,
            alphaLocked: false,
            clipping: false,
            blendMode: 'normal',
            opacity: 1,
            canvas: partCanvas
          });

          const bIdx = updatedBones.findIndex((bone) => bone.id === b.id);
          if (bIdx >= 0) {
            updatedBones[bIdx].bindLayerId = layerId;
          }
        }

        if (newLayers.length === 0) {
          return { layers: [layer], bones: bonesList };
        }

        return { layers: newLayers, bones: updatedBones };
      }
    };

    rigCoreInstance = core;
    if (typeof globalThis !== 'undefined') {
      (globalThis as any).__GRID_RIG_WASM__ = core;
    }
    return core;
  })();

  return initPromise;
}
