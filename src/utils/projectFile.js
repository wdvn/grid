/**
 * G.R.I.D. Unified Project File (.grid / .grid.json) & Auto-Save System
 * Supports full 3-module serialization, IndexedDB storage, and file import/export.
 */

const DB_NAME = 'GRID_STUDIO_DB';
const STORE_NAME = 'autosave_store';
const AUTOSAVE_KEY = 'latest_session';
const DB_VERSION = 1;

/**
 * Open or initialize the IndexedDB instance.
 */
function openDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      resolve(null); // Fallback to localStorage if IndexedDB is not supported
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Save project snapshot to IndexedDB (with localStorage fallback).
 */
export async function saveAutoSave(projectData) {
  try {
    const payload = {
      ...projectData,
      savedAt: Date.now()
    };

    const db = await openDB();
    if (db) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(payload, AUTOSAVE_KEY);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    } else {
      // Fallback: localStorage without large image strings if possible
      const lightweight = { ...payload };
      try {
        localStorage.setItem('grid_studio_autosave', JSON.stringify(lightweight));
        return true;
      } catch (err) {
        console.warn('LocalStorage quota exceeded for autosave', err);
        return false;
      }
    }
  } catch (err) {
    console.error('Error saving auto-save snapshot:', err);
    return false;
  }
}

/**
 * Load the latest auto-save snapshot.
 */
export async function loadAutoSave() {
  try {
    const db = await openDB();
    if (db) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(AUTOSAVE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } else {
      const saved = localStorage.getItem('grid_studio_autosave');
      return saved ? JSON.parse(saved) : null;
    }
  } catch (err) {
    console.error('Error loading auto-save snapshot:', err);
    return null;
  }
}

/**
 * Clear the auto-save snapshot (e.g. on workspace clear).
 */
export async function clearAutoSave() {
  try {
    const db = await openDB();
    if (db) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(AUTOSAVE_KEY);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    } else {
      localStorage.removeItem('grid_studio_autosave');
      return true;
    }
  } catch (err) {
    console.error('Error clearing auto-save snapshot:', err);
    return false;
  }
}

/**
 * Serialize complete studio workspace into a .grid file structure.
 */
export function serializeGridProject({
  projectName = 'G.R.I.D._Project',
  sheets = [],
  frames = [],
  animations = [],
  graphConfig = null,
  creatorData = null,
  sceneData = null
}) {
  const cleanSheets = sheets.map((s) => ({
    id: s.id,
    name: s.name,
    imageSrc: s.imageSrc,
    imageDimensions: s.imageDimensions
  }));

  const cleanFrames = frames.map((f) => ({
    id: f.id,
    sheetId: f.sheetId,
    name: f.name,
    x: f.x,
    y: f.y,
    w: f.w,
    h: f.h,
    pivotX: f.pivotX ?? 0.5,
    pivotY: f.pivotY ?? 0.5
  }));

  // Clean and serialize Creator Module state
  let cleanCreator = null;
  if (creatorData) {
    cleanCreator = {
      resolutionW: creatorData.resolutionW || 96,
      resolutionH: creatorData.resolutionH || 96,
      assetName: creatorData.assetName || 'Sprite_Asset',
      activePaletteId: creatorData.activePaletteId || 'pico8',
      activeFrameIndex: creatorData.activeFrameIndex || 0,
      frames: (creatorData.frames || []).map((f) => ({
        id: f.id,
        activeLayerId: f.activeLayerId,
        rig: f.rig || null,
        layers: (f.layers || []).map((l) => ({
          id: l.id,
          name: l.name,
          visible: l.visible !== false,
          locked: Boolean(l.locked),
          opacity: l.opacity ?? 1,
          blendMode: l.blendMode || 'normal',
          isClippingMask: Boolean(l.isClippingMask),
          alphaLocked: Boolean(l.alphaLocked),
          imageSrc: l.canvas ? l.canvas.toDataURL('image/png') : (l.imageSrc || null)
        }))
      }))
    };
  }

  return {
    app: 'G.R.I.D. (Graphics Rendering for Independent Developers)',
    format: 'GRID_STUDIO_PROJECT',
    version: 2,
    projectName,
    exportedAt: new Date().toISOString(),
    sheets: cleanSheets,
    frames: cleanFrames,
    animations: animations || [],
    graphConfig: graphConfig || null,
    creator: cleanCreator,
    scene: sceneData || null
  };
}

/**
 * Export and trigger file download of the .grid.json file.
 */
export function downloadGridProjectFile(projectData, filename = null) {
  const jsonString = JSON.stringify(projectData, null, 2);
  const safeName = (filename || projectData.projectName || 'my_project')
    .replace(/\s+/g, '_')
    .replace(/[^\w.-]/g, '');
  const finalFilename = safeName.endsWith('.grid.json')
    ? safeName
    : safeName.endsWith('.grid')
    ? `${safeName}.json`
    : `${safeName}.grid.json`;

  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = finalFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Parse and rebuild ImageElements from a loaded .grid project file.
 */
export async function parseGridProjectFile(fileOrString) {
  let rawJson;
  if (typeof fileOrString === 'string') {
    rawJson = JSON.parse(fileOrString);
  } else {
    const text = await fileOrString.text();
    rawJson = JSON.parse(text);
  }

  // Handle version 1 backwards-compatibility (legacy spritesheet.json)
  if (rawJson.version === 1 && !rawJson.sheets && rawJson.imageSrc) {
    const sheetId = `sheet_${Date.now()}`;
    const sheets = [
      {
        id: sheetId,
        name: 'Main Sheet',
        imageSrc: rawJson.imageSrc,
        imageDimensions: rawJson.imageDimensions || { width: 0, height: 0 }
      }
    ];
    const frames = (rawJson.frames || []).map((f) => ({ ...f, sheetId }));
    return await hydrateProjectElements({
      ...rawJson,
      format: 'GRID_STUDIO_PROJECT',
      version: 2,
      sheets,
      frames
    });
  }

  if (rawJson.format !== 'GRID_STUDIO_PROJECT' && !rawJson.sheets) {
    throw new Error('Định dạng file không hợp lệ! Vui lòng chọn file .grid hoặc .grid.json hợp lệ của G.R.I.D. Studio.');
  }

  return await hydrateProjectElements(rawJson);
}

/**
 * Hydrates sheet dataUrls into HTMLImageElement instances and Creator layers into Canvas instances.
 */
export async function hydrateProjectElements(project) {
  const loadedSheets = await Promise.all(
    (project.sheets || []).map((sheet) => {
      return new Promise((resolve) => {
        if (!sheet.imageSrc) {
          resolve({ ...sheet, imageElement: null });
          return;
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          resolve({
            ...sheet,
            imageDimensions: {
              width: img.naturalWidth || sheet.imageDimensions?.width || 0,
              height: img.naturalHeight || sheet.imageDimensions?.height || 0
            },
            imageElement: img
          });
        };
        img.onerror = () => {
          console.warn(`Could not load sheet image: ${sheet.name}`);
          resolve({ ...sheet, imageElement: null });
        };
        img.src = sheet.imageSrc;
      });
    })
  );

  // Hydrate Creator Module frames & layer canvases
  let hydratedCreator = null;
  if (project.creator && project.creator.frames) {
    const creator = project.creator;
    const resW = creator.resolutionW || 96;
    const resH = creator.resolutionH || 96;

    const hydratedFrames = await Promise.all(
      (creator.frames || []).map(async (frame) => {
        const layers = await Promise.all(
          (frame.layers || []).map(async (layer) => {
            const canvas = document.createElement('canvas');
            canvas.width = resW;
            canvas.height = resH;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;

            if (layer.imageSrc) {
              await new Promise((resolve) => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => {
                  ctx.drawImage(img, 0, 0);
                  resolve();
                };
                img.onerror = () => resolve();
                img.src = layer.imageSrc;
              });
            }
            return {
              ...layer,
              canvas
            };
          })
        );

        // Build composite canvas
        const composite = document.createElement('canvas');
        composite.width = resW;
        composite.height = resH;
        const compCtx = composite.getContext('2d');
        compCtx.imageSmoothingEnabled = false;
        layers.forEach((l) => {
          if (l.visible !== false && l.canvas) {
            compCtx.globalAlpha = l.opacity ?? 1;
            compCtx.drawImage(l.canvas, 0, 0);
          }
        });

        return {
          ...frame,
          layers,
          compositeCanvas: composite,
          canvas: composite
        };
      })
    );

    hydratedCreator = {
      ...creator,
      frames: hydratedFrames
    };
  }

  return {
    ...project,
    sheets: loadedSheets,
    creator: hydratedCreator
  };
}
