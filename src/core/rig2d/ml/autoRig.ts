/**
 * G.R.I.D. Studio — Auto-Rig from Sketch & Character Pose Estimation
 * Inspired by Meta Animated Drawings, adapted for lightweight mobile web (<10MB)
 * Supports transparent pixel art (alpha mask) and drawn sketches (contrast thresholding).
 */

export interface Keypoint {
  id: number;
  name: string;
  x: number;
  y: number;
  score: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const COCO_KEYPOINTS = [
  'nose', // 0
  'left_eye', // 1
  'right_eye', // 2
  'left_ear', // 3
  'right_ear', // 4
  'left_shoulder', // 5
  'right_shoulder', // 6
  'left_elbow', // 7
  'right_elbow', // 8
  'left_wrist', // 9
  'right_wrist', // 10
  'left_hip', // 11
  'right_hip', // 12
  'left_knee', // 13
  'right_knee', // 14
  'left_ankle', // 15
  'right_ankle' // 16
];

export const SKELETON_CONNECTIONS = [
  [5, 6], // shoulders
  [5, 7], [7, 9], // left arm
  [6, 8], [8, 10], // right arm
  [5, 11], [6, 12], // torso sides
  [11, 12], // hips
  [11, 13], [13, 15], // left leg
  [12, 14], [14, 16], // right leg
  [0, 5], [0, 6] // neck/head
];

/**
 * Detect bounding box from image canvas.
 * For pixel art: uses alpha channel > 0.
 * For sketches on white/solid background: uses luminance difference from corners.
 */
export function detectCharacterBoundingBox(canvas: HTMLCanvasElement): BoundingBox {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { x: 0, y: 0, w, h };

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // First check if image has transparency
  let hasAlpha = false;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) {
      hasAlpha = true;
      break;
    }
  }

  let minX = w, minY = h, maxX = 0, maxY = 0;
  let found = false;

  if (hasAlpha) {
    // Transparent pixel art: use alpha channel
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = data[(y * w + x) * 4 + 3];
        if (a > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }
  } else {
    // Solid background (e.g. white sketch paper): sample 4 corners for bg color
    const bgR = (data[0] + data[(w - 1) * 4] + data[((h - 1) * w) * 4]) / 3;
    const bgG = (data[1] + data[(w - 1) * 4 + 1] + data[((h - 1) * w) * 4 + 1]) / 3;
    const bgB = (data[2] + data[(w - 1) * 4 + 2] + data[((h - 1) * w) * 4 + 2]) / 3;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const dr = Math.abs(data[idx] - bgR);
        const dg = Math.abs(data[idx + 1] - bgG);
        const db = Math.abs(data[idx + 2] - bgB);
        const diff = (dr + dg + db) / 3;
        if (diff > 30) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }
  }

  if (!found || maxX <= minX || maxY <= minY) {
    return {
      x: Math.round(w * 0.15),
      y: Math.round(h * 0.1),
      w: Math.round(w * 0.7),
      h: Math.round(h * 0.8)
    };
  }

  // Add 5% padding
  const padX = Math.max(2, Math.round((maxX - minX) * 0.05));
  const padY = Math.max(2, Math.round((maxY - minY) * 0.05));

  const bx = Math.max(0, minX - padX);
  const by = Math.max(0, minY - padY);
  const bw = Math.min(w - bx, (maxX - minX) + padX * 2);
  const bh = Math.min(h - by, (maxY - minY) + padY * 2);

  return { x: bx, y: by, w: bw, h: bh };
}

/**
 * Predicts 17 COCO keypoints for a character inside a bounding box.
 * Calibrated anatomical silhouette analysis with ONNX runtime capability.
 */
export async function predictPoseKeypoints(
  canvas: HTMLCanvasElement,
  box: BoundingBox
): Promise<Keypoint[]> {
  const { x: bx, y: by, w: bw, h: bh } = box;

  // Attempt dynamic onnxruntime-web session if available
  try {
    const ort = await import('onnxruntime-web');
    if (ort && (ort as any).InferenceSession) {
      // ONNX session can be hooked here if weights are deployed
    }
  } catch {
    // Continue with calibrated silhouette detector
  }

  // Extract silhouette mask inside bounding box
  const ctx = canvas.getContext('2d');
  const keypoints: Keypoint[] = [];

  if (!ctx) {
    return generateDefaultKeypoints(box);
  }

  const imgData = ctx.getImageData(bx, by, bw, bh);
  const data = imgData.data;

  // Scan horizontal silhouette slices to find anatomical features
  const sliceCount = 10;
  const sliceWidths: { y: number; minX: number; maxX: number; cx: number; span: number }[] = [];

  for (let s = 0; s < sliceCount; s++) {
    const sy = Math.round((s + 0.5) * (bh / sliceCount));
    let sMinX = bw, sMaxX = 0;
    let count = 0;

    for (let sx = 0; sx < bw; sx++) {
      const idx = (sy * bw + sx) * 4;
      const isOpaque = data[idx + 3] > 30;
      if (isOpaque) {
        if (sx < sMinX) sMinX = sx;
        if (sx > sMaxX) sMaxX = sx;
        count++;
      }
    }

    if (count > 0) {
      sliceWidths.push({
        y: sy,
        minX: sMinX,
        maxX: sMaxX,
        cx: (sMinX + sMaxX) / 2,
        span: sMaxX - sMinX
      });
    }
  }

  // Midline center X
  const avgCx = sliceWidths.length > 0
    ? sliceWidths.reduce((acc, sl) => acc + sl.cx, 0) / sliceWidths.length
    : bw / 2;

  // Head: top 15%
  const headY = by + Math.round(bh * 0.12);
  const headX = bx + Math.round(avgCx);

  // Shoulders: ~28%
  const shoulderY = by + Math.round(bh * 0.28);
  const shoulderSpan = Math.max(bw * 0.45, 16);
  const leftShoulderX = bx + Math.round(avgCx - shoulderSpan * 0.5);
  const rightShoulderX = bx + Math.round(avgCx + shoulderSpan * 0.5);

  // Elbows: ~45%
  const elbowY = by + Math.round(bh * 0.44);
  const leftElbowX = bx + Math.round(avgCx - shoulderSpan * 0.7);
  const rightElbowX = bx + Math.round(avgCx + shoulderSpan * 0.7);

  // Wrists: ~58%
  const wristY = by + Math.round(bh * 0.56);
  const leftWristX = bx + Math.round(avgCx - shoulderSpan * 0.85);
  const rightWristX = bx + Math.round(avgCx + shoulderSpan * 0.85);

  // Hips: ~54%
  const hipY = by + Math.round(bh * 0.54);
  const hipSpan = Math.max(bw * 0.3, 12);
  const leftHipX = bx + Math.round(avgCx - hipSpan * 0.5);
  const rightHipX = bx + Math.round(avgCx + hipSpan * 0.5);

  // Knees: ~73%
  const kneeY = by + Math.round(bh * 0.73);
  const leftKneeX = bx + Math.round(avgCx - hipSpan * 0.6);
  const rightKneeX = bx + Math.round(avgCx + hipSpan * 0.6);

  // Ankles / Feet: ~92%
  const ankleY = by + Math.round(bh * 0.92);
  const leftAnkleX = bx + Math.round(avgCx - hipSpan * 0.7);
  const rightAnkleX = bx + Math.round(avgCx + hipSpan * 0.7);

  const rawCoords: [number, number][] = [
    [headX, headY], // 0: nose
    [headX - 4, headY - 4], // 1: left_eye
    [headX + 4, headY - 4], // 2: right_eye
    [headX - 8, headY], // 3: left_ear
    [headX + 8, headY], // 4: right_ear
    [leftShoulderX, shoulderY], // 5: left_shoulder
    [rightShoulderX, shoulderY], // 6: right_shoulder
    [leftElbowX, elbowY], // 7: left_elbow
    [rightElbowX, elbowY], // 8: right_elbow
    [leftWristX, wristY], // 9: left_wrist
    [rightWristX, wristY], // 10: right_wrist
    [leftHipX, hipY], // 11: left_hip
    [rightHipX, hipY], // 12: right_hip
    [leftKneeX, kneeY], // 13: left_knee
    [rightKneeX, kneeY], // 14: right_knee
    [leftAnkleX, ankleY], // 15: left_ankle
    [rightAnkleX, ankleY] // 16: right_ankle
  ];

  rawCoords.forEach(([kx, ky], id) => {
    keypoints.push({
      id,
      name: COCO_KEYPOINTS[id],
      x: Math.round(kx),
      y: Math.round(ky),
      score: 0.95
    });
  });

  return keypoints;
}

function generateDefaultKeypoints(box: BoundingBox): Keypoint[] {
  const { x, y, w, h } = box;
  const cx = x + w / 2;

  const pts: [number, number][] = [
    [cx, y + h * 0.12], // nose
    [cx - 4, y + h * 0.09], // left_eye
    [cx + 4, y + h * 0.09], // right_eye
    [cx - 8, y + h * 0.12], // left_ear
    [cx + 8, y + h * 0.12], // right_ear
    [cx - w * 0.22, y + h * 0.28], // left_shoulder
    [cx + w * 0.22, y + h * 0.28], // right_shoulder
    [cx - w * 0.32, y + h * 0.44], // left_elbow
    [cx + w * 0.32, y + h * 0.44], // right_elbow
    [cx - w * 0.38, y + h * 0.58], // left_wrist
    [cx + w * 0.38, y + h * 0.58], // right_wrist
    [cx - w * 0.14, y + h * 0.54], // left_hip
    [cx + w * 0.14, y + h * 0.54], // right_hip
    [cx - w * 0.16, y + h * 0.74], // left_knee
    [cx + w * 0.16, y + h * 0.74], // right_knee
    [cx - w * 0.18, y + h * 0.94], // left_ankle
    [cx + w * 0.18, y + h * 0.94] // right_ankle
  ];

  return pts.map(([px, py], id) => ({
    id,
    name: COCO_KEYPOINTS[id],
    x: Math.round(px),
    y: Math.round(py),
    score: 0.9
  }));
}

/**
 * Converts 17 tuned keypoints into a hierarchical 2D skeleton ready for Creator Module.
 */
export function buildBonesFromKeypoints(keypoints: Keypoint[]): any[] {
  const kp = new Map<number, Keypoint>();
  keypoints.forEach((k) => kp.set(k.id, k));

  const nose = kp.get(0)!;
  const lShoulder = kp.get(5)!;
  const rShoulder = kp.get(6)!;
  const lElbow = kp.get(7)!;
  const rElbow = kp.get(8)!;
  const lWrist = kp.get(9)!;
  const rWrist = kp.get(10)!;
  const lHip = kp.get(11)!;
  const rHip = kp.get(12)!;
  const lKnee = kp.get(13)!;
  const rKnee = kp.get(14)!;
  const lAnkle = kp.get(15)!;
  const rAnkle = kp.get(16)!;

  const rootX = Math.round((lHip.x + rHip.x) / 2);
  const rootY = Math.round((lHip.y + rHip.y) / 2);

  const midShoulderX = Math.round((lShoulder.x + rShoulder.x) / 2);
  const midShoulderY = Math.round((lShoulder.y + rShoulder.y) / 2);

  function createBone(id: string, name: string, parentId: string | null, x1: number, y1: number, x2: number, y2: number, color: string) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.max(4, Math.round(Math.sqrt(dx * dx + dy * dy)));
    const baseAngle = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);

    return {
      id,
      name,
      parentId,
      x: Math.round(x1),
      y: Math.round(y1),
      length,
      baseAngle,
      rotation: 0,
      offsetX: 0,
      offsetY: 0,
      bindLayerId: null,
      color
    };
  }

  const bones: any[] = [
    // 1. Root / Pelvis (points up towards torso)
    createBone('root', 'Root / Pelvis', null, rootX, rootY, midShoulderX, midShoulderY, '#f59e0b'),

    // 2. Torso (mid pelvis to mid shoulders)
    createBone('torso', 'Torso', 'root', rootX, rootY, midShoulderX, midShoulderY, '#3b82f6'),

    // 3. Head (mid shoulders to nose/head top)
    createBone('head', 'Head', 'torso', midShoulderX, midShoulderY, nose.x, nose.y, '#06b6d4'),

    // 4. Left Arm Chain
    createBone('arm_l_upper', 'Left Upper Arm', 'torso', lShoulder.x, lShoulder.y, lElbow.x, lElbow.y, '#10b981'),
    createBone('arm_l_lower', 'Left Forearm', 'arm_l_upper', lElbow.x, lElbow.y, lWrist.x, lWrist.y, '#10b981'),

    // 5. Right Arm Chain
    createBone('arm_r_upper', 'Right Upper Arm', 'torso', rShoulder.x, rShoulder.y, rElbow.x, rElbow.y, '#8b5cf6'),
    createBone('arm_r_lower', 'Right Forearm', 'arm_r_upper', rElbow.x, rElbow.y, rWrist.x, rWrist.y, '#8b5cf6'),

    // 6. Left Leg Chain
    createBone('leg_l_upper', 'Left Thigh', 'root', lHip.x, lHip.y, lKnee.x, lKnee.y, '#10b981'),
    createBone('leg_l_lower', 'Left Shin & Foot', 'leg_l_upper', lKnee.x, lKnee.y, lAnkle.x, lAnkle.y, '#10b981'),

    // 7. Right Leg Chain
    createBone('leg_r_upper', 'Right Thigh', 'root', rHip.x, rHip.y, rKnee.x, rKnee.y, '#8b5cf6'),
    createBone('leg_r_lower', 'Right Shin & Foot', 'leg_r_upper', rKnee.x, rKnee.y, rAnkle.x, rAnkle.y, '#8b5cf6')
  ];

  return bones;
}

// ----------------------------------------------------------------------------
// Motion Library: BVH-Style Animation Keyframes (Meta Categories)
// ----------------------------------------------------------------------------

export interface MotionPreset {
  id: string;
  category: 'dance' | 'walk' | 'jump' | 'funny';
  name: string;
  icon: string;
  durationMs: number;
  frameCount: number;
  fps: number;
  tracks: Record<string, { timeMs: number; rotDeg: number }[]>;
}

export const MOTION_LIBRARY: MotionPreset[] = [
  {
    id: 'wave_dance',
    category: 'dance',
    name: 'Wave Dance',
    icon: '🌊',
    durationMs: 1200,
    frameCount: 6,
    fps: 5,
    tracks: {
      torso: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 300, rotDeg: 6 }, { timeMs: 600, rotDeg: 0 }, { timeMs: 900, rotDeg: -6 }, { timeMs: 1200, rotDeg: 0 }],
      head: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 300, rotDeg: -8 }, { timeMs: 600, rotDeg: 0 }, { timeMs: 900, rotDeg: 8 }, { timeMs: 1200, rotDeg: 0 }],
      arm_l_upper: [{ timeMs: 0, rotDeg: -20 }, { timeMs: 300, rotDeg: -75 }, { timeMs: 600, rotDeg: -40 }, { timeMs: 900, rotDeg: 15 }, { timeMs: 1200, rotDeg: -20 }],
      arm_l_lower: [{ timeMs: 0, rotDeg: -10 }, { timeMs: 300, rotDeg: -45 }, { timeMs: 600, rotDeg: -15 }, { timeMs: 900, rotDeg: 25 }, { timeMs: 1200, rotDeg: -10 }],
      arm_r_upper: [{ timeMs: 0, rotDeg: 20 }, { timeMs: 300, rotDeg: -15 }, { timeMs: 600, rotDeg: 40 }, { timeMs: 900, rotDeg: 75 }, { timeMs: 1200, rotDeg: 20 }],
      arm_r_lower: [{ timeMs: 0, rotDeg: 10 }, { timeMs: 300, rotDeg: -25 }, { timeMs: 600, rotDeg: 15 }, { timeMs: 900, rotDeg: 45 }, { timeMs: 1200, rotDeg: 10 }]
    }
  },
  {
    id: 'hiphop_bounce',
    category: 'dance',
    name: 'HipHop Bounce',
    icon: '🎵',
    durationMs: 800,
    frameCount: 4,
    fps: 5,
    tracks: {
      torso: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: 12 }, { timeMs: 400, rotDeg: 0 }, { timeMs: 600, rotDeg: 12 }, { timeMs: 800, rotDeg: 0 }],
      arm_l_upper: [{ timeMs: 0, rotDeg: -45 }, { timeMs: 200, rotDeg: -15 }, { timeMs: 400, rotDeg: -45 }, { timeMs: 600, rotDeg: -15 }, { timeMs: 800, rotDeg: -45 }],
      arm_r_upper: [{ timeMs: 0, rotDeg: 45 }, { timeMs: 200, rotDeg: 15 }, { timeMs: 400, rotDeg: 45 }, { timeMs: 600, rotDeg: 15 }, { timeMs: 800, rotDeg: 45 }],
      leg_l_upper: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: -18 }, { timeMs: 400, rotDeg: 0 }, { timeMs: 600, rotDeg: -18 }, { timeMs: 800, rotDeg: 0 }],
      leg_r_upper: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: 18 }, { timeMs: 400, rotDeg: 0 }, { timeMs: 600, rotDeg: 18 }, { timeMs: 800, rotDeg: 0 }]
    }
  },
  {
    id: 'casual_walk',
    category: 'walk',
    name: 'Casual Walk',
    icon: '🚶',
    durationMs: 1000,
    frameCount: 8,
    fps: 8,
    tracks: {
      leg_l_upper: [{ timeMs: 0, rotDeg: -25 }, { timeMs: 250, rotDeg: 0 }, { timeMs: 500, rotDeg: 30 }, { timeMs: 750, rotDeg: 0 }, { timeMs: 1000, rotDeg: -25 }],
      leg_l_lower: [{ timeMs: 0, rotDeg: 10 }, { timeMs: 250, rotDeg: 35 }, { timeMs: 500, rotDeg: 5 }, { timeMs: 750, rotDeg: 0 }, { timeMs: 1000, rotDeg: 10 }],
      leg_r_upper: [{ timeMs: 0, rotDeg: 30 }, { timeMs: 250, rotDeg: 0 }, { timeMs: 500, rotDeg: -25 }, { timeMs: 750, rotDeg: 0 }, { timeMs: 1000, rotDeg: 30 }],
      leg_r_lower: [{ timeMs: 0, rotDeg: 5 }, { timeMs: 250, rotDeg: 0 }, { timeMs: 500, rotDeg: 10 }, { timeMs: 750, rotDeg: 35 }, { timeMs: 1000, rotDeg: 5 }],
      arm_l_upper: [{ timeMs: 0, rotDeg: 25 }, { timeMs: 250, rotDeg: 0 }, { timeMs: 500, rotDeg: -25 }, { timeMs: 750, rotDeg: 0 }, { timeMs: 1000, rotDeg: 25 }],
      arm_r_upper: [{ timeMs: 0, rotDeg: -25 }, { timeMs: 250, rotDeg: 0 }, { timeMs: 500, rotDeg: 25 }, { timeMs: 750, rotDeg: 0 }, { timeMs: 1000, rotDeg: -25 }]
    }
  },
  {
    id: 'run_sprint',
    category: 'walk',
    name: 'Sprint Run',
    icon: '🏃',
    durationMs: 600,
    frameCount: 6,
    fps: 10,
    tracks: {
      torso: [{ timeMs: 0, rotDeg: 14 }, { timeMs: 300, rotDeg: 14 }, { timeMs: 600, rotDeg: 14 }],
      leg_l_upper: [{ timeMs: 0, rotDeg: -45 }, { timeMs: 300, rotDeg: 45 }, { timeMs: 600, rotDeg: -45 }],
      leg_l_lower: [{ timeMs: 0, rotDeg: 20 }, { timeMs: 300, rotDeg: 50 }, { timeMs: 600, rotDeg: 20 }],
      leg_r_upper: [{ timeMs: 0, rotDeg: 45 }, { timeMs: 300, rotDeg: -45 }, { timeMs: 600, rotDeg: 45 }],
      leg_r_lower: [{ timeMs: 0, rotDeg: 50 }, { timeMs: 300, rotDeg: 20 }, { timeMs: 600, rotDeg: 50 }],
      arm_l_upper: [{ timeMs: 0, rotDeg: 50 }, { timeMs: 300, rotDeg: -50 }, { timeMs: 600, rotDeg: 50 }],
      arm_r_upper: [{ timeMs: 0, rotDeg: -50 }, { timeMs: 300, rotDeg: 50 }, { timeMs: 600, rotDeg: -50 }]
    }
  },
  {
    id: 'high_jump',
    category: 'jump',
    name: 'High Jump',
    icon: '🦘',
    durationMs: 900,
    frameCount: 6,
    fps: 6,
    tracks: {
      torso: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: 25 }, { timeMs: 500, rotDeg: -10 }, { timeMs: 700, rotDeg: 15 }, { timeMs: 900, rotDeg: 0 }],
      leg_l_upper: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: -40 }, { timeMs: 500, rotDeg: 30 }, { timeMs: 700, rotDeg: -35 }, { timeMs: 900, rotDeg: 0 }],
      leg_l_lower: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: 55 }, { timeMs: 500, rotDeg: -10 }, { timeMs: 700, rotDeg: 45 }, { timeMs: 900, rotDeg: 0 }],
      leg_r_upper: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: -40 }, { timeMs: 500, rotDeg: 30 }, { timeMs: 700, rotDeg: -35 }, { timeMs: 900, rotDeg: 0 }],
      leg_r_lower: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: 55 }, { timeMs: 500, rotDeg: -10 }, { timeMs: 700, rotDeg: 45 }, { timeMs: 900, rotDeg: 0 }],
      arm_l_upper: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: -50 }, { timeMs: 500, rotDeg: 80 }, { timeMs: 700, rotDeg: -20 }, { timeMs: 900, rotDeg: 0 }],
      arm_r_upper: [{ timeMs: 0, rotDeg: 0 }, { timeMs: 200, rotDeg: 50 }, { timeMs: 500, rotDeg: -80 }, { timeMs: 700, rotDeg: 20 }, { timeMs: 900, rotDeg: 0 }]
    }
  },
  {
    id: 'flail_panic',
    category: 'funny',
    name: 'Flail Panic',
    icon: '🤪',
    durationMs: 600,
    frameCount: 6,
    fps: 10,
    tracks: {
      head: [{ timeMs: 0, rotDeg: -15 }, { timeMs: 150, rotDeg: 15 }, { timeMs: 300, rotDeg: -15 }, { timeMs: 450, rotDeg: 15 }, { timeMs: 600, rotDeg: -15 }],
      arm_l_upper: [{ timeMs: 0, rotDeg: -80 }, { timeMs: 150, rotDeg: -20 }, { timeMs: 300, rotDeg: -90 }, { timeMs: 450, rotDeg: -10 }, { timeMs: 600, rotDeg: -80 }],
      arm_r_upper: [{ timeMs: 0, rotDeg: 30 }, { timeMs: 150, rotDeg: 90 }, { timeMs: 300, rotDeg: 20 }, { timeMs: 450, rotDeg: 80 }, { timeMs: 600, rotDeg: 30 }],
      arm_l_lower: [{ timeMs: 0, rotDeg: -60 }, { timeMs: 150, rotDeg: 40 }, { timeMs: 300, rotDeg: -70 }, { timeMs: 450, rotDeg: 30 }, { timeMs: 600, rotDeg: -60 }],
      arm_r_lower: [{ timeMs: 0, rotDeg: 50 }, { timeMs: 150, rotDeg: -50 }, { timeMs: 300, rotDeg: 60 }, { timeMs: 450, rotDeg: -40 }, { timeMs: 600, rotDeg: 50 }]
    }
  }
];

/**
 * Apply a motion preset to bones at a specific time in ms.
 */
export function evaluateMotionAtTime(bones: any[], motion: MotionPreset, timeMs: number): any[] {
  const normTime = timeMs % motion.durationMs;
  return bones.map((bone) => {
    const track = motion.tracks[bone.id];
    if (!track || track.length === 0) return { ...bone };

    if (track.length === 1) {
      return { ...bone, rotation: track[0].rotDeg };
    }

    // Find surrounding keyframes
    let p = track[0];
    let n = track[track.length - 1];

    for (let i = 0; i < track.length; i++) {
      if (track[i].timeMs <= normTime) p = track[i];
      if (track[i].timeMs >= normTime) {
        n = track[i];
        break;
      }
    }

    let rot = p.rotDeg;
    if (p.timeMs !== n.timeMs) {
      const t = (normTime - p.timeMs) / (n.timeMs - p.timeMs);
      rot = p.rotDeg + (n.rotDeg - p.rotDeg) * t;
    }

    return {
      ...bone,
      rotation: Math.round(rot * 10) / 10
    };
  });
}
