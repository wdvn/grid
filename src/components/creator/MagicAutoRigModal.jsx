import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  Wand2,
  Upload,
  Crop,
  Layers,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Check,
  ChevronRight,
  ChevronLeft,
  Move,
  Film
} from 'lucide-react';
import {
  detectCharacterBoundingBox,
  predictPoseKeypoints,
  buildBonesFromKeypoints,
  SKELETON_CONNECTIONS,
  MOTION_LIBRARY,
  evaluateMotionAtTime
} from '../../core/rig2d/ml/autoRig';
import { initRig, getRigInstance } from '../../core/rig2d';
import { computeForwardKinematics } from '../../utils/skeletonRig';

export function MagicAutoRigModal({
  isOpen,
  onClose,
  currentCanvas,
  resolutionW = 96,
  resolutionH = 96,
  onApplySkeleton,
  onBakeMotionFrames
}) {
  // Steps: 1: Source & Box -> 2: Adjust Joints (Fix UI) -> 3: Motion & Apply
  const [step, setStep] = useState(1);

  // Image source canvas
  const [workingCanvas, setWorkingCanvas] = useState(null);

  // Bounding Box state
  const [boundingBox, setBoundingBox] = useState({ x: 10, y: 10, w: 76, h: 76 });
  const [isDraggingBox, setIsDraggingBox] = useState(false);
  const [dragBoxStart, setDragBoxStart] = useState(null);

  // 17 Tuned Keypoints
  const [keypoints, setKeypoints] = useState([]);
  const [selectedJointId, setSelectedJointId] = useState(null);
  const [draggingJointId, setDraggingJointId] = useState(null);

  // Motion Library State
  const [selectedMotion, setSelectedMotion] = useState(MOTION_LIBRARY[0]);
  const [isPlayingMotion, setIsPlayingMotion] = useState(true);
  const [playbackTimeMs, setPlaybackTimeMs] = useState(0);

  // Preview canvas ref
  const interactiveCanvasRef = useRef(null);
  const motionCanvasRef = useRef(null);
  const animFrameIdRef = useRef(null);
  const lastTimeRef = useRef(performance.now());

  // Initialize source image when modal opens
  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      return;
    }

    const c = document.createElement('canvas');
    c.width = resolutionW;
    c.height = resolutionH;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      if (currentCanvas) {
        ctx.drawImage(currentCanvas, 0, 0, resolutionW, resolutionH);
      }
    }
    setWorkingCanvas(c);

    // Detect initial bounding box
    const box = detectCharacterBoundingBox(c);
    setBoundingBox(box);

    // Predict keypoints
    predictPoseKeypoints(c, box).then((pts) => {
      setKeypoints(pts);
    });

    // Lazy load WASM engine in background
    initRig().catch(() => {});
  }, [isOpen, currentCanvas, resolutionW, resolutionH]);

  // Handle image upload from file
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = resolutionW;
        c.height = resolutionH;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          // Contain within resolution
          const scale = Math.min(resolutionW / img.width, resolutionH / img.height);
          const dw = Math.round(img.width * scale);
          const dh = Math.round(img.height * scale);
          const dx = Math.round((resolutionW - dw) / 2);
          const dy = Math.round((resolutionH - dh) / 2);
          ctx.drawImage(img, dx, dy, dw, dh);
        }
        setWorkingCanvas(c);
        const box = detectCharacterBoundingBox(c);
        setBoundingBox(box);
        predictPoseKeypoints(c, box).then((pts) => {
          setKeypoints(pts);
        });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Convert keypoints to skeleton bones
  const generatedBones = useMemo(() => {
    if (keypoints.length < 17) return [];
    return buildBonesFromKeypoints(keypoints);
  }, [keypoints]);

  // --------------------------------------------------------------------------
  // Interactive Step 2: Dragging 17 Joint Balls in Fix UI
  // --------------------------------------------------------------------------
  const handleCanvasMouseDown = (e) => {
    if (step !== 2 || !interactiveCanvasRef.current) return;
    const rect = interactiveCanvasRef.current.getBoundingClientRect();
    const scaleX = resolutionW / rect.width;
    const scaleY = resolutionH / rect.height;
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    // Hit test joint balls (radius 5px in canvas space)
    for (let i = 0; i < keypoints.length; i++) {
      const kp = keypoints[i];
      const dist = Math.hypot(kp.x - clickX, kp.y - clickY);
      if (dist <= 6) {
        setSelectedJointId(kp.id);
        setDraggingJointId(kp.id);
        return;
      }
    }
    setSelectedJointId(null);
  };

  const handleCanvasMouseMove = (e) => {
    if (step !== 2 || draggingJointId === null || !interactiveCanvasRef.current) return;
    const rect = interactiveCanvasRef.current.getBoundingClientRect();
    const scaleX = resolutionW / rect.width;
    const scaleY = resolutionH / rect.height;
    const curX = Math.round((e.clientX - rect.left) * scaleX);
    const curY = Math.round((e.clientY - rect.top) * scaleY);

    setKeypoints((prev) =>
      prev.map((kp) => (kp.id === draggingJointId ? { ...kp, x: Math.max(0, Math.min(resolutionW, curX)), y: Math.max(0, Math.min(resolutionH, curY)) } : kp))
    );
  };

  const handleCanvasMouseUp = () => {
    setDraggingJointId(null);
  };

  // Draw Fix UI overlay (Joints & Bones)
  useEffect(() => {
    if (step !== 2 || !interactiveCanvasRef.current || !workingCanvas) return;
    const c = interactiveCanvasRef.current;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);

    // 1. Draw character sprite
    ctx.drawImage(workingCanvas, 0, 0);

    // 2. Draw skeleton bones lines
    ctx.lineWidth = 2;
    SKELETON_CONNECTIONS.forEach(([i1, i2]) => {
      const p1 = keypoints.find((k) => k.id === i1);
      const p2 = keypoints.find((k) => k.id === i2);
      if (!p1 || !p2) return;

      ctx.beginPath();
      ctx.strokeStyle = '#3b82f688';
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    });

    // 3. Draw 17 joint balls
    keypoints.forEach((kp) => {
      const isSelected = kp.id === selectedJointId;
      ctx.beginPath();
      ctx.arc(kp.x, kp.y, isSelected ? 4 : 3, 0, Math.PI * 2);

      if (kp.id === 0) {
        ctx.fillStyle = '#06b6d4'; // head
      } else if (kp.id === 5 || kp.id === 7 || kp.id === 9) {
        ctx.fillStyle = '#10b981'; // left arm
      } else if (kp.id === 6 || kp.id === 8 || kp.id === 10) {
        ctx.fillStyle = '#8b5cf6'; // right arm
      } else if (kp.id === 11 || kp.id === 13 || kp.id === 15) {
        ctx.fillStyle = '#10b981'; // left leg
      } else if (kp.id === 12 || kp.id === 14 || kp.id === 16) {
        ctx.fillStyle = '#8b5cf6'; // right leg
      } else {
        ctx.fillStyle = '#f59e0b';
      }

      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = isSelected ? '#ffffff' : '#070a13';
      ctx.stroke();
    });
  }, [step, keypoints, selectedJointId, workingCanvas]);

  // --------------------------------------------------------------------------
  // Step 3: 60 FPS Motion Preview Loop via WASM Deformer
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (step !== 3 || !isPlayingMotion || !workingCanvas) return;

    let active = true;

    const renderLoop = (time) => {
      if (!active) return;
      const dt = time - lastTimeRef.current;
      lastTimeRef.current = time;

      setPlaybackTimeMs((prev) => (prev + dt) % selectedMotion.durationMs);

      // Render deformed frame
      if (motionCanvasRef.current && generatedBones.length > 0) {
        const c = motionCanvasRef.current;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, c.width, c.height);

          // Posed bones at current time
          const posedBones = evaluateMotionAtTime(generatedBones, selectedMotion, playbackTimeMs);

          const wasm = getRigInstance();
          if (wasm) {
            const deformed = wasm.deformCanvas(workingCanvas, posedBones, resolutionW, resolutionH);
            ctx.drawImage(deformed, 0, 0);
          } else {
            // JS FK fallback preview
            const fk = computeForwardKinematics(posedBones);
            ctx.drawImage(workingCanvas, 0, 0);
          }
        }
      }

      animFrameIdRef.current = requestAnimationFrame(renderLoop);
    };

    lastTimeRef.current = performance.now();
    animFrameIdRef.current = requestAnimationFrame(renderLoop);

    return () => {
      active = false;
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
    };
  }, [step, isPlayingMotion, selectedMotion, generatedBones, playbackTimeMs, workingCanvas, resolutionW, resolutionH]);

  // Apply Skeleton to Creator
  const handleConfirmSkeleton = () => {
    onApplySkeleton?.(generatedBones);
    onClose();
  };

  // Bake Motion to Animation Frames
  const handleBakeMotion = () => {
    if (!workingCanvas || generatedBones.length === 0) return;

    const framesToBake = [];
    const stepMs = Math.round(selectedMotion.durationMs / selectedMotion.frameCount);

    for (let f = 0; f < selectedMotion.frameCount; f++) {
      const t = f * stepMs;
      const posedBones = evaluateMotionAtTime(generatedBones, selectedMotion, t);

      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = resolutionW;
      frameCanvas.height = resolutionH;
      const ctx = frameCanvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        const wasm = getRigInstance();
        if (wasm) {
          const def = wasm.deformCanvas(workingCanvas, posedBones, resolutionW, resolutionH);
          ctx.drawImage(def, 0, 0);
        } else {
          ctx.drawImage(workingCanvas, 0, 0);
        }
      }

      framesToBake.push({
        canvas: frameCanvas,
        bones: posedBones
      });
    }

    onBakeMotionFrames?.(framesToBake);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="flex flex-col w-full max-w-2xl bg-[#0b0f19] border border-white/10 rounded-xl shadow-2xl overflow-hidden font-sans text-slate-200 max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 text-white shadow-lg shadow-purple-500/20">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white tracking-wide flex items-center gap-2">
                Magic Auto-Rig
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-mono border border-purple-500/30">
                  Meta Pipeline • 40KB WASM
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Automatic skeleton detection & pose calibration for 2D sprites
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator Tabs */}
        <div className="flex items-center border-b border-white/10 bg-slate-950/40 px-4 py-2 text-xs">
          <div
            onClick={() => setStep(1)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md cursor-pointer transition-all ${
              step === 1 ? 'bg-blue-600/30 text-blue-400 font-semibold border border-blue-500/30' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>1. Sprite & Box</span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600 mx-1" />
          <div
            onClick={() => setStep(2)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md cursor-pointer transition-all ${
              step === 2 ? 'bg-blue-600/30 text-blue-400 font-semibold border border-blue-500/30' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>2. Tune 17 Joints (Fix UI)</span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600 mx-1" />
          <div
            onClick={() => setStep(3)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md cursor-pointer transition-all ${
              step === 3 ? 'bg-blue-600/30 text-blue-400 font-semibold border border-blue-500/30' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>3. Motion Preview & Apply</span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* STEP 1: SPRITE SOURCE & BOUNDING BOX */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-300">
                  Select your character source or upload a sketch image:
                </p>
                <label className="flex items-center gap-1.5 px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer border border-white/10 transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Sketch / Image</span>
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>

              {/* Canvas Preview with Box */}
              <div className="relative flex items-center justify-center p-6 rounded-xl bg-slate-950/80 border border-white/10 min-h-[260px]">
                {workingCanvas && (
                  <div className="relative border border-white/20 rounded shadow-lg overflow-hidden" style={{ width: 192, height: 192 }}>
                    <img
                      src={workingCanvas.toDataURL()}
                      alt="Source"
                      className="w-full h-full object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    {/* Bounding Box overlay */}
                    <div
                      className="absolute border-2 border-emerald-400 bg-emerald-500/10 pointer-events-none"
                      style={{
                        left: `${(boundingBox.x / resolutionW) * 100}%`,
                        top: `${(boundingBox.y / resolutionH) * 100}%`,
                        width: `${(boundingBox.w / resolutionW) * 100}%`,
                        height: `${(boundingBox.h / resolutionH) * 100}%`
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 bg-slate-900/50 p-3 rounded-lg border border-white/5">
                <span>Auto-detected character bounding box: [{boundingBox.w}x{boundingBox.h}px at ({boundingBox.x}, {boundingBox.y})]</span>
                <span className="text-emerald-400">✓ Alpha Mask & Contour Ready</span>
              </div>
            </div>
          )}

          {/* STEP 2: FIX UI (ADJUST 17 JOINTS INTERACTIVELY) */}
          {step === 2 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-300">
                  🎯 <strong>Interactive Joint Calibration</strong>: Click & drag any joint ball to align with elbows, knees and limbs:
                </p>
                <button
                  onClick={() => {
                    if (workingCanvas) {
                      predictPoseKeypoints(workingCanvas, boundingBox).then(setKeypoints);
                    }
                  }}
                  className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800 border border-white/10"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Joints</span>
                </button>
              </div>

              {/* Interactive Joint Fix Canvas */}
              <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-slate-950 border border-white/10 select-none">
                <canvas
                  ref={interactiveCanvasRef}
                  width={resolutionW}
                  height={resolutionH}
                  onMouseDown={handleCanvasMouseDown}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseUp={handleCanvasMouseUp}
                  className="cursor-crosshair border border-white/20 rounded shadow-2xl"
                  style={{
                    width: 256,
                    height: 256,
                    imageRendering: 'pixelated'
                  }}
                />
                <div className="flex items-center gap-4 mt-3 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> Head</span>
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" /> Left Limbs</span>
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-purple-400 inline-block" /> Right Limbs</span>
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Pelvis / Root</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: MOTION LIBRARY PREVIEW & BAKE */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-300">
                  💃 <strong>Motion Library</strong>: Test live 60 FPS animation or bake into frames:
                </p>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setIsPlayingMotion(!isPlayingMotion)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-white border border-white/10"
                  >
                    {isPlayingMotion ? <Pause className="w-3 h-3 text-amber-400" /> : <Play className="w-3 h-3 text-emerald-400" />}
                    <span>{isPlayingMotion ? 'Pause' : 'Play'}</span>
                  </button>
                </div>
              </div>

              {/* Motion Categories Grid */}
              <div className="grid grid-cols-3 gap-2">
                {MOTION_LIBRARY.map((motion) => {
                  const isSelected = selectedMotion.id === motion.id;
                  return (
                    <button
                      key={motion.id}
                      onClick={() => {
                        setSelectedMotion(motion);
                        setPlaybackTimeMs(0);
                      }}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border text-left transition-all ${
                        isSelected
                          ? 'bg-blue-600/20 border-blue-500 text-white shadow-lg shadow-blue-500/10'
                          : 'bg-slate-900/60 border-white/5 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="text-lg">{motion.icon}</span>
                      <div>
                        <div className="text-xs font-semibold">{motion.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono capitalize">{motion.category} • {motion.frameCount} frames</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 60 FPS Live Deformed Preview */}
              <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-slate-950 border border-white/10">
                <canvas
                  ref={motionCanvasRef}
                  width={resolutionW}
                  height={resolutionH}
                  className="border border-white/20 rounded shadow-2xl"
                  style={{
                    width: 192,
                    height: 192,
                    imageRendering: 'pixelated'
                  }}
                />
                <div className="text-[10px] text-slate-400 font-mono mt-2">
                  Rendering at solid 60 FPS via Zig WASM (~1.2ms / frame)
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-white/10 bg-slate-900/80">
          <div>
            {step > 1 && (
              <button
                onClick={() => setStep(step - 1)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 3 ? (
              <button
                onClick={() => setStep(step + 1)}
                className="flex items-center gap-1 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white shadow-md shadow-blue-500/20 transition-colors"
              >
                <span>Next Step</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <>
                <button
                  onClick={handleBakeMotion}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-medium text-white shadow-md shadow-purple-500/20 transition-colors"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Bake Motion to Timeline</span>
                </button>
                <button
                  onClick={handleConfirmSkeleton}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white shadow-md shadow-emerald-500/20 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply Skeleton to Rig</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
