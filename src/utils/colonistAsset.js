/**
 * G.R.I.D. Studio — Cosmo Colonist Procedural Character Asset
 * Modular 5-layer 2D puppet system designed for skeletal rigging,
 * 60 FPS animation playback, Godot timeline slicing, and 3D Billboard rendering.
 *
 * Layers (Z-order bottom to top):
 * 1. Backpack & Life Support (Survival oxygen canister, pressure gauge, shadow)
 * 2. Legs & Boots (Jumpsuit legs, magnetic slate boots with hazard orange toe caps)
 * 3. Torso & Jumpsuit (Cyan jumpsuit, bio-monitor collar with vital LED, utility belt)
 * 4. Head & Face (Peach chibi head, auburn swept bangs, modular expressive cartoon faces)
 * 5. Arms & Mining Tool (Jumpsuit sleeves, safety gloves, matter laser pickaxe with plasma sparks)
 *
 * 4 Distinct Animation Frames:
 * - Frame 0: Idle_Breathe (Subtle chest bob, calm smile, relaxed tool rest)
 * - Frame 1: Trot_Walk (Dynamic walking stride, alternating boots, forward momentum)
 * - Frame 2: Work_Dig (Excavation stance, laser pick downward strike, plasma sparks & effort sweat)
 * - Frame 3: Stress_Gasp (Comic survival panic, flailing arms, wide gasp mouth, flying sweat droplets)
 */

export const COLONIST_FRAME_NAMES = [
  'Idle_Breathe',
  'Trot_Walk',
  'Work_Dig',
  'Stress_Gasp'
];

/**
 * Renders the 5 separate layer canvases for a specific frame.
 * @param {number} frameIndex - 0: Idle, 1: Trot, 2: Dig, 3: Gasp
 * @param {number} w - Canvas width (default 96)
 * @param {number} h - Canvas height (default 96)
 * @returns {Array<{id: string, name: string, visible: boolean, locked: boolean, opacity: number, canvas: HTMLCanvasElement}>}
 */
export function createColonistLayersForFrame(frameIndex = 0, w = 96, h = 96) {
  const s = w / 96; // Normalize scale relative to 96x96 base
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);

  // Frame-dependent motion parameters
  const bob = frameIndex === 1 ? -Math.round(3 * s) : frameIndex === 2 ? Math.round(2 * s) : 0;
  const isAlert = frameIndex === 3;

  // -------------------------------------------------------------
  // LAYER 1: BACKPACK & LIFE SUPPORT (Z: -2)
  // -------------------------------------------------------------
  const cBackpack = document.createElement('canvas');
  cBackpack.width = w;
  cBackpack.height = h;
  const ctxB = cBackpack.getContext('2d');
  ctxB.imageSmoothingEnabled = false;

  // 1a. Ground Contact Shadow
  ctxB.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctxB.beginPath();
  const shadowRx = frameIndex === 1 ? 20 * s : frameIndex === 2 ? 26 * s : 22 * s;
  const shadowRy = frameIndex === 1 ? 5 * s : 6.5 * s;
  ctxB.ellipse(cx, h - Math.round(8 * s), shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctxB.fill();

  // 1b. Back Hair Volume (Auburn silhouette)
  ctxB.fillStyle = '#7c2d12';
  ctxB.fillRect(Math.floor(cx - 18 * s), Math.floor(cy - 34 * s + bob), Math.floor(36 * s), Math.floor(28 * s));
  ctxB.fillStyle = '#9a3412';
  ctxB.fillRect(Math.floor(cx - 20 * s), Math.floor(cy - 28 * s + bob), Math.floor(40 * s), Math.floor(22 * s));
  ctxB.fillRect(Math.floor(cx - 16 * s), Math.floor(cy - 12 * s + bob), Math.floor(32 * s), Math.floor(10 * s));

  // 1c. Survival Oxygen Canister (Mounted on left-back)
  const tankX = Math.floor(cx - 28 * s);
  const tankY = Math.floor(cy - 12 * s + bob);
  const tankW = Math.floor(14 * s);
  const tankH = Math.floor(26 * s);

  // Canister Shadow / Dark rim
  ctxB.fillStyle = '#1e293b';
  ctxB.fillRect(tankX - Math.floor(1 * s), tankY - Math.floor(1 * s), tankW + Math.floor(2 * s), tankH + Math.floor(2 * s));
  // Canister Alloy Body
  ctxB.fillStyle = '#475569';
  ctxB.fillRect(tankX, tankY, tankW, tankH);
  ctxB.fillStyle = '#64748b';
  ctxB.fillRect(tankX + Math.floor(2 * s), tankY + Math.floor(2 * s), tankW - Math.floor(5 * s), tankH - Math.floor(4 * s));
  // Brass Regulator Valves on top
  ctxB.fillStyle = '#d97706';
  ctxB.fillRect(tankX + Math.floor(3 * s), tankY - Math.floor(4 * s), Math.floor(8 * s), Math.floor(4 * s));
  ctxB.fillStyle = '#f59e0b';
  ctxB.fillRect(tankX + Math.floor(5 * s), tankY - Math.floor(6 * s), Math.floor(4 * s), Math.floor(3 * s));
  // Circular Pressure Gauge
  ctxB.fillStyle = '#0f172a';
  ctxB.fillRect(tankX + Math.floor(3 * s), tankY + Math.floor(6 * s), Math.floor(8 * s), Math.floor(8 * s));
  ctxB.fillStyle = '#06b6d4';
  ctxB.fillRect(tankX + Math.floor(4 * s), tankY + Math.floor(7 * s), Math.floor(6 * s), Math.floor(6 * s));
  // Gauge Needle (Cyan safe or Red critical alert in frame 3)
  ctxB.fillStyle = isAlert ? '#ef4444' : '#ffffff';
  ctxB.fillRect(tankX + Math.floor(6 * s), tankY + Math.floor(8 * s), Math.floor(3 * s), Math.floor(2 * s));
  // Corrugated Oxygen Hose looping to collar
  ctxB.fillStyle = '#0284c7';
  ctxB.fillRect(tankX + tankW, tankY + Math.floor(2 * s), Math.floor(7 * s), Math.floor(3 * s));
  ctxB.fillRect(tankX + tankW + Math.floor(4 * s), tankY + Math.floor(4 * s), Math.floor(4 * s), Math.floor(6 * s));

  // -------------------------------------------------------------
  // LAYER 2: LEGS & BOOTS (Z: -1)
  // -------------------------------------------------------------
  const cLegs = document.createElement('canvas');
  cLegs.width = w;
  cLegs.height = h;
  const ctxL = cLegs.getContext('2d');
  ctxL.imageSmoothingEnabled = false;

  // Frame-dependent leg offsets
  let lLegX = cx - Math.floor(13 * s);
  let lLegY = cy + Math.floor(14 * s);
  let rLegX = cx + Math.floor(3 * s);
  let rLegY = cy + Math.floor(14 * s);
  let lFootLift = 0;
  let rFootLift = 0;

  if (frameIndex === 1) {
    // Trot walk cycle: alternating leg strides
    lLegX -= Math.floor(4 * s);
    rLegX += Math.floor(5 * s);
    lFootLift = -Math.floor(4 * s);
    rLegY += Math.floor(2 * s);
  } else if (frameIndex === 2) {
    // Digging stance: braced wide legs
    lLegX -= Math.floor(7 * s);
    rLegX += Math.floor(8 * s);
    lLegY += Math.floor(2 * s);
    rLegY += Math.floor(2 * s);
  } else if (frameIndex === 3) {
    // Stress alert: comic trembling knock-knees
    lLegX += Math.floor(1 * s);
    rLegX -= Math.floor(1 * s);
  }

  const legW = Math.floor(10 * s);
  const legH = Math.floor(14 * s);
  const bootH = Math.floor(10 * s);

  // Left Leg & Boot
  ctxL.fillStyle = '#0369a1';
  ctxL.fillRect(lLegX, lLegY + lFootLift, legW, legH);
  ctxL.fillStyle = '#0284c7';
  ctxL.fillRect(lLegX + Math.floor(2 * s), lLegY + lFootLift, legW - Math.floor(4 * s), legH - Math.floor(3 * s));
  // Knee Protection Pad
  ctxL.fillStyle = '#0c4a6e';
  ctxL.fillRect(lLegX + Math.floor(1 * s), lLegY + Math.floor(3 * s) + lFootLift, legW - Math.floor(2 * s), Math.floor(4 * s));
  // Left Boot (Industrial Slate + Safety Orange Toe Cap)
  ctxL.fillStyle = '#1e293b';
  ctxL.fillRect(lLegX - Math.floor(2 * s), lLegY + legH - Math.floor(2 * s) + lFootLift, legW + Math.floor(3 * s), bootH);
  ctxL.fillStyle = '#ea580c'; // Hazard Orange cap
  ctxL.fillRect(lLegX - Math.floor(3 * s), lLegY + legH + Math.floor(2 * s) + lFootLift, Math.floor(6 * s), bootH - Math.floor(4 * s));
  ctxL.fillStyle = '#090d16'; // Heavy tread
  ctxL.fillRect(lLegX - Math.floor(3 * s), lLegY + legH + bootH - Math.floor(3 * s) + lFootLift, legW + Math.floor(5 * s), Math.floor(3 * s));

  // Right Leg & Boot
  ctxL.fillStyle = '#0369a1';
  ctxL.fillRect(rLegX, rLegY + rFootLift, legW, legH);
  ctxL.fillStyle = '#0284c7';
  ctxL.fillRect(rLegX + Math.floor(2 * s), rLegY + rFootLift, legW - Math.floor(4 * s), legH - Math.floor(3 * s));
  // Knee Protection Pad
  ctxL.fillStyle = '#0c4a6e';
  ctxL.fillRect(rLegX + Math.floor(1 * s), rLegY + Math.floor(3 * s) + rFootLift, legW - Math.floor(2 * s), Math.floor(4 * s));
  // Right Boot
  ctxL.fillStyle = '#1e293b';
  ctxL.fillRect(rLegX - Math.floor(1 * s), rLegY + legH - Math.floor(2 * s) + rFootLift, legW + Math.floor(4 * s), bootH);
  ctxL.fillStyle = '#ea580c';
  ctxL.fillRect(rLegX + legW - Math.floor(3 * s), rLegY + legH + Math.floor(2 * s) + rFootLift, Math.floor(6 * s), bootH - Math.floor(4 * s));
  ctxL.fillStyle = '#090d16';
  ctxL.fillRect(rLegX - Math.floor(2 * s), rLegY + legH + bootH - Math.floor(3 * s) + rFootLift, legW + Math.floor(6 * s), Math.floor(3 * s));

  // -------------------------------------------------------------
  // LAYER 3: TORSO & JUMPSUIT (Z: 0)
  // -------------------------------------------------------------
  const cTorso = document.createElement('canvas');
  cTorso.width = w;
  cTorso.height = h;
  const ctxT = cTorso.getContext('2d');
  ctxT.imageSmoothingEnabled = false;

  const torsoX = cx - Math.floor(14 * s);
  const torsoY = cy - Math.floor(8 * s) + bob;
  const torsoW = Math.floor(28 * s);
  const torsoH = Math.floor(24 * s);

  // Suit Outer Contour
  ctxT.fillStyle = '#075985';
  ctxT.fillRect(torsoX - Math.floor(1 * s), torsoY - Math.floor(1 * s), torsoW + Math.floor(2 * s), torsoH + Math.floor(2 * s));
  // Primary Cyan Jumpsuit Fabric
  ctxT.fillStyle = '#0284c7';
  ctxT.fillRect(torsoX, torsoY, torsoW, torsoH);
  // Chest Plate / Fabric Highlight
  ctxT.fillStyle = '#0ea5e9';
  ctxT.fillRect(torsoX + Math.floor(3 * s), torsoY + Math.floor(3 * s), torsoW - Math.floor(6 * s), torsoH - Math.floor(8 * s));

  // Padded White Bio-Monitor Collar
  ctxT.fillStyle = '#e2e8f0';
  ctxT.fillRect(cx - Math.floor(12 * s), torsoY - Math.floor(3 * s), Math.floor(24 * s), Math.floor(6 * s));
  ctxT.fillStyle = '#ffffff';
  ctxT.fillRect(cx - Math.floor(9 * s), torsoY - Math.floor(2 * s), Math.floor(18 * s), Math.floor(3 * s));

  // Chest Bio-Monitor Badge
  ctxT.fillStyle = '#334155';
  ctxT.fillRect(cx - Math.floor(8 * s), torsoY + Math.floor(5 * s), Math.floor(16 * s), Math.floor(6 * s));
  // Vital Status LED (Green = nominal, Flashing Amber/Red = Stress Panic)
  ctxT.fillStyle = isAlert ? '#f43f5e' : '#10b981';
  ctxT.fillRect(cx - Math.floor(5 * s), torsoY + Math.floor(6.5 * s), Math.floor(4 * s), Math.floor(3 * s));
  ctxT.fillStyle = '#38bdf8'; // Comms telemetry strip
  ctxT.fillRect(cx + Math.floor(1 * s), torsoY + Math.floor(7 * s), Math.floor(6 * s), Math.floor(2 * s));

  // Heavy Industrial Utility Belt
  const beltY = torsoY + torsoH - Math.floor(6 * s);
  ctxT.fillStyle = '#78350f';
  ctxT.fillRect(torsoX - Math.floor(1 * s), beltY, torsoW + Math.floor(2 * s), Math.floor(6 * s));
  ctxT.fillStyle = '#d97706';
  ctxT.fillRect(torsoX, beltY + Math.floor(1 * s), torsoW, Math.floor(4 * s));
  // Golden Belt Buckle
  ctxT.fillStyle = '#f59e0b';
  ctxT.fillRect(cx - Math.floor(4 * s), beltY, Math.floor(8 * s), Math.floor(6 * s));
  ctxT.fillStyle = '#fef08a';
  ctxT.fillRect(cx - Math.floor(2 * s), beltY + Math.floor(1.5 * s), Math.floor(4 * s), Math.floor(3 * s));

  // -------------------------------------------------------------
  // LAYER 4: HEAD & EXPRESSIVE FACE (Z: 1)
  // -------------------------------------------------------------
  const cHead = document.createElement('canvas');
  cHead.width = w;
  cHead.height = h;
  const ctxH = cHead.getContext('2d');
  ctxH.imageSmoothingEnabled = false;

  const headX = cx - Math.floor(17 * s);
  const headY = cy - Math.floor(34 * s) + bob;
  const headW = Math.floor(34 * s);
  const headH = Math.floor(28 * s);

  // Chibi Head Base (Warm Peach Skin)
  ctxH.fillStyle = '#fdba74'; // Shadow perimeter
  ctxH.fillRect(headX - Math.floor(1 * s), headY - Math.floor(1 * s), headW + Math.floor(2 * s), headH + Math.floor(2 * s));
  ctxH.fillStyle = '#fed7aa'; // Radiant peach skin
  ctxH.fillRect(headX, headY, headW, headH);
  // Chin softening
  ctxH.clearRect(headX - Math.floor(1 * s), headY + headH - Math.floor(3 * s), Math.floor(3 * s), Math.floor(4 * s));
  ctxH.clearRect(headX + headW - Math.floor(2 * s), headY + headH - Math.floor(3 * s), Math.floor(4 * s), Math.floor(4 * s));

  // Cute Rosy Cheek Blush
  ctxH.fillStyle = '#f472b6';
  ctxH.fillRect(headX + Math.floor(3 * s), headY + Math.floor(16 * s), Math.floor(6 * s), Math.floor(3 * s));
  ctxH.fillRect(headX + headW - Math.floor(9 * s), headY + Math.floor(16 * s), Math.floor(6 * s), Math.floor(3 * s));

  // Swept Auburn Front Hair Tufts & Bangs
  ctxH.fillStyle = '#9a3412';
  ctxH.fillRect(headX, headY, headW, Math.floor(9 * s));
  ctxH.fillStyle = '#c2410c';
  ctxH.fillRect(headX + Math.floor(2 * s), headY + Math.floor(1 * s), headW - Math.floor(4 * s), Math.floor(8 * s));
  // Playful hair tuft spiking up
  ctxH.fillStyle = '#ea580c';
  ctxH.fillRect(cx - Math.floor(5 * s), headY - Math.floor(5 * s), Math.floor(10 * s), Math.floor(6 * s));
  ctxH.fillRect(cx - Math.floor(2 * s), headY - Math.floor(8 * s), Math.floor(5 * s), Math.floor(4 * s));

  // Modular Expressive Eyes & Mouth
  const eyeL_X = cx - Math.floor(9 * s);
  const eyeR_X = cx + Math.floor(3 * s);
  const eyeY = headY + Math.floor(11 * s);
  const eyeW = Math.floor(6 * s);
  const eyeH = Math.floor(8 * s);

  if (frameIndex === 0) {
    // --- FRAME 0: IDLE_BREATHE ---
    // Calm glossy eyes
    ctxH.fillStyle = '#0f172a';
    ctxH.fillRect(eyeL_X, eyeY, eyeW, eyeH);
    ctxH.fillRect(eyeR_X, eyeY, eyeW, eyeH);
    // Double white specular highlights
    ctxH.fillStyle = '#ffffff';
    ctxH.fillRect(eyeL_X + Math.floor(1 * s), eyeY + Math.floor(1 * s), Math.floor(2 * s), Math.floor(2 * s));
    ctxH.fillRect(eyeL_X + Math.floor(3 * s), eyeY + Math.floor(4 * s), Math.floor(1.5 * s), Math.floor(1.5 * s));
    ctxH.fillRect(eyeR_X + Math.floor(1 * s), eyeY + Math.floor(1 * s), Math.floor(2 * s), Math.floor(2 * s));
    ctxH.fillRect(eyeR_X + Math.floor(3 * s), eyeY + Math.floor(4 * s), Math.floor(1.5 * s), Math.floor(1.5 * s));
    // Relaxed eyebrows
    ctxH.fillStyle = '#7c2d12';
    ctxH.fillRect(eyeL_X, eyeY - Math.floor(3 * s), eyeW, Math.floor(1.5 * s));
    ctxH.fillRect(eyeR_X, eyeY - Math.floor(3 * s), eyeW, Math.floor(1.5 * s));
    // Sweet neutral smile
    ctxH.fillStyle = '#9a3412';
    ctxH.fillRect(cx - Math.floor(3 * s), headY + Math.floor(21 * s), Math.floor(6 * s), Math.floor(1.5 * s));
    ctxH.fillRect(cx - Math.floor(4 * s), headY + Math.floor(20 * s), Math.floor(1.5 * s), Math.floor(1.5 * s));
    ctxH.fillRect(cx + Math.floor(2.5 * s), headY + Math.floor(20 * s), Math.floor(1.5 * s), Math.floor(1.5 * s));

  } else if (frameIndex === 1) {
    // --- FRAME 1: TROT_WALK ---
    // Bright upbeat eyes looking slightly forward
    ctxH.fillStyle = '#0f172a';
    ctxH.fillRect(eyeL_X + Math.floor(1 * s), eyeY, eyeW, eyeH);
    ctxH.fillRect(eyeR_X + Math.floor(1 * s), eyeY, eyeW, eyeH);
    ctxH.fillStyle = '#ffffff';
    ctxH.fillRect(eyeL_X + Math.floor(2 * s), eyeY + Math.floor(1 * s), Math.floor(2.5 * s), Math.floor(2.5 * s));
    ctxH.fillRect(eyeR_X + Math.floor(2 * s), eyeY + Math.floor(1 * s), Math.floor(2.5 * s), Math.floor(2.5 * s));
    // Cheerful eyebrows
    ctxH.fillStyle = '#7c2d12';
    ctxH.fillRect(eyeL_X, eyeY - Math.floor(4 * s), eyeW, Math.floor(1.5 * s));
    ctxH.fillRect(eyeR_X, eyeY - Math.floor(4 * s), eyeW, Math.floor(1.5 * s));
    // Happy open grin with tooth
    ctxH.fillStyle = '#9a3412';
    ctxH.fillRect(cx - Math.floor(4 * s), headY + Math.floor(20 * s), Math.floor(8 * s), Math.floor(4 * s));
    ctxH.fillStyle = '#ffffff'; // Tooth
    ctxH.fillRect(cx - Math.floor(3 * s), headY + Math.floor(20 * s), Math.floor(4 * s), Math.floor(1.5 * s));
    ctxH.fillStyle = '#ef4444'; // Tongue
    ctxH.fillRect(cx - Math.floor(1 * s), headY + Math.floor(22 * s), Math.floor(4 * s), Math.floor(1.5 * s));

  } else if (frameIndex === 2) {
    // --- FRAME 2: WORK_DIG ---
    // Squinting determined eyes (> < concentration)
    ctxH.fillStyle = '#0f172a';
    ctxH.fillRect(eyeL_X, eyeY + Math.floor(2 * s), eyeW, Math.floor(3 * s));
    ctxH.fillRect(eyeR_X, eyeY + Math.floor(2 * s), eyeW, Math.floor(3 * s));
    // Angled determined eyebrows
    ctxH.fillStyle = '#7c2d12';
    ctxH.fillRect(eyeL_X, eyeY - Math.floor(2 * s), eyeW, Math.floor(2 * s));
    ctxH.fillRect(eyeR_X, eyeY - Math.floor(2 * s), eyeW, Math.floor(2 * s));
    // Gritted effort teeth
    ctxH.fillStyle = '#334155';
    ctxH.fillRect(cx - Math.floor(5 * s), headY + Math.floor(20 * s), Math.floor(10 * s), Math.floor(3 * s));
    ctxH.fillStyle = '#ffffff';
    ctxH.fillRect(cx - Math.floor(4 * s), headY + Math.floor(20.5 * s), Math.floor(8 * s), Math.floor(2 * s));
    // Effort sweat droplet
    ctxH.fillStyle = '#38bdf8';
    ctxH.fillRect(headX + headW - Math.floor(3 * s), headY + Math.floor(8 * s), Math.floor(3 * s), Math.floor(5 * s));
    ctxH.fillStyle = '#ffffff';
    ctxH.fillRect(headX + headW - Math.floor(2.5 * s), headY + Math.floor(9 * s), Math.floor(1 * s), Math.floor(2 * s));

  } else if (frameIndex === 3) {
    // --- FRAME 3: STRESS_GASP ---
    // Huge dilated shocked white sclera circles
    ctxH.fillStyle = '#ffffff';
    ctxH.fillRect(eyeL_X - Math.floor(1 * s), eyeY - Math.floor(1 * s), eyeW + Math.floor(2 * s), eyeH + Math.floor(2 * s));
    ctxH.fillRect(eyeR_X - Math.floor(1 * s), eyeY - Math.floor(1 * s), eyeW + Math.floor(2 * s), eyeH + Math.floor(2 * s));
    // Tiny pinpoint shock pupils
    ctxH.fillStyle = '#0f172a';
    ctxH.fillRect(eyeL_X + Math.floor(2 * s), eyeY + Math.floor(2 * s), Math.floor(2 * s), Math.floor(2 * s));
    ctxH.fillRect(eyeR_X + Math.floor(2 * s), eyeY + Math.floor(2 * s), Math.floor(2 * s), Math.floor(2 * s));
    // High arched panic eyebrows
    ctxH.fillStyle = '#7c2d12';
    ctxH.fillRect(eyeL_X - Math.floor(1 * s), eyeY - Math.floor(5 * s), eyeW + Math.floor(1 * s), Math.floor(2 * s));
    ctxH.fillRect(eyeR_X, eyeY - Math.floor(5 * s), eyeW + Math.floor(1 * s), Math.floor(2 * s));
    // Wide open gasping "O" mouth
    ctxH.fillStyle = '#0f172a';
    ctxH.fillRect(cx - Math.floor(4 * s), headY + Math.floor(19 * s), Math.floor(8 * s), Math.floor(7 * s));
    ctxH.fillStyle = '#ef4444';
    ctxH.fillRect(cx - Math.floor(2.5 * s), headY + Math.floor(22 * s), Math.floor(5 * s), Math.floor(3 * s));
    // Flying panic sweat drops
    ctxH.fillStyle = '#38bdf8';
    ctxH.fillRect(headX - Math.floor(5 * s), headY + Math.floor(4 * s), Math.floor(4 * s), Math.floor(4 * s));
    ctxH.fillRect(headX + headW + Math.floor(3 * s), headY + Math.floor(2 * s), Math.floor(4 * s), Math.floor(4 * s));
  }

  // -------------------------------------------------------------
  // LAYER 5: ARMS & MINING TOOL (Z: 2)
  // -------------------------------------------------------------
  const cArms = document.createElement('canvas');
  cArms.width = w;
  cArms.height = h;
  const ctxA = cArms.getContext('2d');
  ctxA.imageSmoothingEnabled = false;

  if (frameIndex === 0) {
    // --- FRAME 0: IDLE REST ---
    // Left Arm resting at side
    ctxA.fillStyle = '#0284c7';
    ctxA.fillRect(cx - Math.floor(19 * s), cy - Math.floor(6 * s), Math.floor(6 * s), Math.floor(12 * s));
    ctxA.fillStyle = '#f8fafc'; // White safety glove
    ctxA.fillRect(cx - Math.floor(19 * s), cy + Math.floor(6 * s), Math.floor(6 * s), Math.floor(5 * s));

    // Right Arm holding tool at waist
    ctxA.fillStyle = '#0284c7';
    ctxA.fillRect(cx + Math.floor(13 * s), cy - Math.floor(6 * s), Math.floor(6 * s), Math.floor(10 * s));
    ctxA.fillStyle = '#f8fafc';
    ctxA.fillRect(cx + Math.floor(12 * s), cy + Math.floor(4 * s), Math.floor(7 * s), Math.floor(6 * s));

    // Matter Pick / Laser Excavation Tool (Vertical resting posture)
    const toolX = cx + Math.floor(16 * s);
    const toolY = cy - Math.floor(4 * s);
    // Dark alloy handle
    ctxA.fillStyle = '#1e293b';
    ctxA.fillRect(toolX, toolY, Math.floor(4 * s), Math.floor(24 * s));
    // Caution hazard stripes
    ctxA.fillStyle = '#eab308';
    ctxA.fillRect(toolX, toolY + Math.floor(8 * s), Math.floor(4 * s), Math.floor(3 * s));
    ctxA.fillRect(toolX, toolY + Math.floor(14 * s), Math.floor(4 * s), Math.floor(3 * s));
    // Laser Pick Head & Emitter Tip
    ctxA.fillStyle = '#475569';
    ctxA.fillRect(toolX - Math.floor(4 * s), toolY - Math.floor(3 * s), Math.floor(12 * s), Math.floor(5 * s));
    ctxA.fillStyle = '#06b6d4'; // Cyan plasma core
    ctxA.fillRect(toolX + Math.floor(7 * s), toolY - Math.floor(2 * s), Math.floor(5 * s), Math.floor(3 * s));
    ctxA.fillStyle = '#67e8f9';
    ctxA.fillRect(toolX + Math.floor(11 * s), toolY - Math.floor(1 * s), Math.floor(3 * s), Math.floor(2 * s));

  } else if (frameIndex === 1) {
    // --- FRAME 1: TROT WALK SWING ---
    // Left arm swung backward
    ctxA.fillStyle = '#0284c7';
    ctxA.fillRect(cx - Math.floor(21 * s), cy - Math.floor(8 * s) + bob, Math.floor(6 * s), Math.floor(11 * s));
    ctxA.fillStyle = '#f8fafc';
    ctxA.fillRect(cx - Math.floor(22 * s), cy + Math.floor(3 * s) + bob, Math.floor(6 * s), Math.floor(5 * s));

    // Right arm swung forward holding tool
    ctxA.fillStyle = '#0284c7';
    ctxA.fillRect(cx + Math.floor(14 * s), cy - Math.floor(6 * s) + bob, Math.floor(8 * s), Math.floor(9 * s));
    ctxA.fillStyle = '#f8fafc';
    ctxA.fillRect(cx + Math.floor(18 * s), cy + Math.floor(2 * s) + bob, Math.floor(6 * s), Math.floor(6 * s));

    // Tool swinging forward
    const toolX = cx + Math.floor(21 * s);
    const toolY = cy - Math.floor(2 * s) + bob;
    ctxA.fillStyle = '#1e293b';
    ctxA.fillRect(toolX, toolY, Math.floor(4 * s), Math.floor(22 * s));
    ctxA.fillStyle = '#eab308';
    ctxA.fillRect(toolX, toolY + Math.floor(6 * s), Math.floor(4 * s), Math.floor(3 * s));
    ctxA.fillStyle = '#475569';
    ctxA.fillRect(toolX - Math.floor(2 * s), toolY - Math.floor(3 * s), Math.floor(11 * s), Math.floor(5 * s));
    ctxA.fillStyle = '#06b6d4';
    ctxA.fillRect(toolX + Math.floor(8 * s), toolY - Math.floor(2 * s), Math.floor(5 * s), Math.floor(3 * s));

  } else if (frameIndex === 2) {
    // --- FRAME 2: WORK DIG STRIKE ---
    // Both arms swung forward-downward gripping the tool in full strike!
    ctxA.fillStyle = '#0284c7';
    ctxA.fillRect(cx + Math.floor(4 * s), cy - Math.floor(4 * s), Math.floor(12 * s), Math.floor(8 * s));
    ctxA.fillRect(cx + Math.floor(12 * s), cy + Math.floor(4 * s), Math.floor(10 * s), Math.floor(8 * s));
    ctxA.fillStyle = '#f8fafc'; // Both gloves gripped together
    ctxA.fillRect(cx + Math.floor(18 * s), cy + Math.floor(10 * s), Math.floor(8 * s), Math.floor(7 * s));

    // Tool striking angled into ground!
    const strikeX = cx + Math.floor(20 * s);
    const strikeY = cy + Math.floor(12 * s);
    ctxA.fillStyle = '#1e293b';
    ctxA.fillRect(strikeX, strikeY, Math.floor(5 * s), Math.floor(18 * s));
    ctxA.fillStyle = '#eab308';
    ctxA.fillRect(strikeX, strikeY + Math.floor(4 * s), Math.floor(5 * s), Math.floor(3 * s));
    // Excavation Laser Head smashing ground
    ctxA.fillStyle = '#475569';
    ctxA.fillRect(strikeX - Math.floor(6 * s), strikeY + Math.floor(15 * s), Math.floor(18 * s), Math.floor(6 * s));

    // Radiant Plasma Strike Sparks & Mining Burst
    ctxA.fillStyle = '#06b6d4';
    ctxA.fillRect(strikeX - Math.floor(4 * s), strikeY + Math.floor(20 * s), Math.floor(14 * s), Math.floor(4 * s));
    ctxA.fillStyle = '#67e8f9';
    ctxA.fillRect(strikeX - Math.floor(2 * s), strikeY + Math.floor(22 * s), Math.floor(10 * s), Math.floor(3 * s));
    ctxA.fillStyle = '#fef08a'; // Golden plasma sparks flying
    ctxA.fillRect(strikeX - Math.floor(8 * s), strikeY + Math.floor(18 * s), Math.floor(3 * s), Math.floor(3 * s));
    ctxA.fillRect(strikeX + Math.floor(13 * s), strikeY + Math.floor(17 * s), Math.floor(3 * s), Math.floor(3 * s));
    ctxA.fillRect(strikeX + Math.floor(4 * s), strikeY + Math.floor(25 * s), Math.floor(3 * s), Math.floor(3 * s));

  } else if (frameIndex === 3) {
    // --- FRAME 3: STRESS GASP PANIC ---
    // Arms raised high overhead flailing in classic cartoon distress!
    ctxA.fillStyle = '#0284c7';
    ctxA.fillRect(cx - Math.floor(24 * s), cy - Math.floor(26 * s), Math.floor(7 * s), Math.floor(18 * s));
    ctxA.fillRect(cx + Math.floor(17 * s), cy - Math.floor(28 * s), Math.floor(7 * s), Math.floor(18 * s));
    ctxA.fillStyle = '#f8fafc'; // White gloves raised
    ctxA.fillRect(cx - Math.floor(25 * s), cy - Math.floor(32 * s), Math.floor(8 * s), Math.floor(7 * s));
    ctxA.fillRect(cx + Math.floor(17 * s), cy - Math.floor(34 * s), Math.floor(8 * s), Math.floor(7 * s));

    // Tool held high wobbling overhead
    const toolX = cx + Math.floor(19 * s);
    const toolY = cy - Math.floor(48 * s);
    ctxA.fillStyle = '#1e293b';
    ctxA.fillRect(toolX, toolY, Math.floor(4 * s), Math.floor(18 * s));
    ctxA.fillStyle = '#eab308';
    ctxA.fillRect(toolX, toolY + Math.floor(4 * s), Math.floor(4 * s), Math.floor(3 * s));
    ctxA.fillStyle = '#475569';
    ctxA.fillRect(toolX - Math.floor(3 * s), toolY, Math.floor(10 * s), Math.floor(5 * s));
    ctxA.fillStyle = '#06b6d4';
    ctxA.fillRect(toolX + Math.floor(5 * s), toolY + Math.floor(1 * s), Math.floor(4 * s), Math.floor(3 * s));
  }

  return [
    {
      id: `layer_backpack_${frameIndex}`,
      name: 'Backpack & Life Support',
      visible: true,
      locked: false,
      opacity: 1,
      canvas: cBackpack
    },
    {
      id: `layer_legs_${frameIndex}`,
      name: 'Legs & Boots',
      visible: true,
      locked: false,
      opacity: 1,
      canvas: cLegs
    },
    {
      id: `layer_torso_${frameIndex}`,
      name: 'Torso & Jumpsuit',
      visible: true,
      locked: false,
      opacity: 1,
      canvas: cTorso
    },
    {
      id: `layer_head_${frameIndex}`,
      name: 'Head & Face',
      visible: true,
      locked: false,
      opacity: 1,
      canvas: cHead
    },
    {
      id: `layer_arms_${frameIndex}`,
      name: 'Arms & Mining Tool',
      visible: true,
      locked: false,
      opacity: 1,
      canvas: cArms
    }
  ];
}

/**
 * Creates a merged composite canvas of all 5 layers for a single frame.
 */
export function renderColonistComposite(frameIndex = 0, w = 96, h = 96) {
  const layers = createColonistLayersForFrame(frameIndex, w, h);
  const composite = document.createElement('canvas');
  composite.width = w;
  composite.height = h;
  const ctx = composite.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (const layer of layers) {
    if (layer.visible && layer.canvas) {
      ctx.drawImage(layer.canvas, 0, 0);
    }
  }
  return composite;
}

/**
 * Generates a full 4-frame sprite sheet strip (w * 4) x h.
 * Useful for Header sample sprite loading and Animator multi-frame slicing!
 */
export function createColonistSpriteSheetStrip(w = 96, h = 96) {
  const totalFrames = 4;
  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = w * totalFrames;
  sheetCanvas.height = h;
  const ctx = sheetCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const initialFrames = [];

  for (let i = 0; i < totalFrames; i++) {
    const frameCanvas = renderColonistComposite(i, w, h);
    ctx.drawImage(frameCanvas, i * w, 0);

    initialFrames.push({
      id: `colonist_f${i + 1}`,
      name: `colonist_${COLONIST_FRAME_NAMES[i]}`,
      x: i * w,
      y: 0,
      w,
      h,
      pivotX: 0.5,
      pivotY: 0.88,
      duration: i === 2 ? 0.2 : 0.16
    });
  }

  return {
    dataUrl: sheetCanvas.toDataURL('image/png'),
    name: `Cosmo Colonist (${sheetCanvas.width}×${sheetCanvas.height})`,
    defaultWidth: w,
    defaultHeight: h,
    count: totalFrames,
    initialFrames,
    animations: [
      { name: 'All Actions (4f Loop)', startIndex: 0, endIndex: 3 },
      { name: 'Idle Breathe (F1)', startIndex: 0, endIndex: 0 },
      { name: 'Trot Walk (F2)', startIndex: 1, endIndex: 1 },
      { name: 'Work Dig (F3)', startIndex: 2, endIndex: 2 },
      { name: 'Stress Gasp (F4)', startIndex: 3, endIndex: 3 }
    ]
  };
}
