import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Upload } from 'lucide-react';
import { Header } from './components/Header';
import { CreatorModule } from './components/creator/CreatorModule';
import { AnimatorModule } from './components/animator/AnimatorModule';
import { SceneModule } from './components/scene/SceneModule';
import { QuickGridModal } from './components/QuickGridModal';
import { ExportModal } from './components/ExportModal';
import { ImportAtlasModal } from './components/ImportAtlasModal';

import { createSampleSpriteSheet, createFoxSpritePreset, createFullFoxCharacterSuite } from './utils/sampleSprites';
import { autoDetectSprites } from './utils/autoDetectSprites';
import { detectBestSheetGrid } from './utils/sheetSlicer';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { generateDefaultAnimations, createNewAnimation, groupFramesByRows } from './utils/animationClips';
import {
  serializeGridProject,
  downloadGridProjectFile,
  parseGridProjectFile,
  saveAutoSave,
  loadAutoSave,
  clearAutoSave,
  hydrateProjectElements
} from './utils/projectFile';

export default function App() {
  // 3-Module Architecture: 'creator' | 'animator' | 'scene'
  const [activeModule, setActiveModule] = useState('animator');

  // Multi-Sheet Workspace State: Array of { id, name, imageSrc, imageDimensions, imageElement }
  const [sheets, setSheets] = useState([]);
  const [activeSheetId, setActiveSheetId] = useState(null);

  // Creator Module Unified State Snapshot
  const [creatorSnapshot, setCreatorSnapshot] = useState(null);
  const [loadedCreatorData, setLoadedCreatorData] = useState(null);
  const [creatorImportFile, setCreatorImportFile] = useState(null);

  // Global Drag & Drop state
  const [isDragOverWindow, setIsDragOverWindow] = useState(false);

  // Auto-Save & .grid Project State
  const [autoSaveStatus, setAutoSaveStatus] = useState('saved'); // 'saved' | 'saving' | 'idle'
  const [autoSavePrompt, setAutoSavePrompt] = useState(null); // Previous session prompt if found

  // Round-Trip Editing: Source frame being edited in Creator
  const [editingSourceFrame, setEditingSourceFrame] = useState(null); // { id, name, sheetId, sheetName, x, y, w, h, canvas }

  // Active Sheet & Sheet Lookup Map
  const activeSheet = useMemo(() => {
    return sheets.find((s) => s.id === activeSheetId) || sheets[0] || null;
  }, [sheets, activeSheetId]);

  const sheetMap = useMemo(() => {
    return new Map(sheets.map((s) => [s.id, s]));
  }, [sheets]);

  // Derived properties of the active sheet for backwards-compatibility
  const imageSrc = activeSheet?.imageSrc || null;
  const imageDimensions = activeSheet?.imageDimensions || { width: 0, height: 0 };
  const imageElement = activeSheet?.imageElement || null;

  // Frames & Selection across all sheets (each frame has sheetId)
  const [frames, setFrames] = useState([]);
  const [selectedFrameId, setSelectedFrameId] = useState(null);
  const [selectedFrameIds, setSelectedFrameIds] = useState([]);

  // Godot SpriteFrames Animations State
  const [animations, setAnimations] = useState([]);
  const [selectedAnimationId, setSelectedAnimationId] = useState(null);

  // Synchronized Preview Mode & Playback State between Dock and AnimationPreview
  const [previewMode, setPreviewMode] = useState('character');
  const [isAnimationPlaying, setIsAnimationPlaying] = useState(true);
  const [playbackFrameIndex, setPlaybackFrameIndex] = useState(0);

  // Modals
  const [isGridModalOpen, setIsGridModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportAtlasModalOpen, setIsImportAtlasModalOpen] = useState(false);

  // Multi-Sheet Character Suite Loader: Loads Run, Idle, Hurt, Walk into one unified workspace
  const handleLoadCharacterSuite = useCallback(() => {
    const suite = createFullFoxCharacterSuite();

    Promise.all(
      suite.sheets.map((s) => {
        return new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            resolve({
              id: s.id,
              name: s.name,
              imageSrc: s.dataUrl,
              imageDimensions: { width: s.width, height: s.height },
              imageElement: img
            });
          };
          img.src = s.dataUrl;
        });
      })
    ).then((loadedSheets) => {
      setSheets(loadedSheets);
      setActiveSheetId(suite.defaultSheetId);
      setFrames(suite.allFrames);
      setSelectedFrameId(suite.allFrames[0]?.id || null);
      setAnimations(suite.animations);
      setSelectedAnimationId(suite.animations[0]?.id || null);
    });
  }, []);

  // Load Full 4-Sheet Character Suite (Run, Idle, Hurt, Walk) on first render
  useEffect(() => {
    handleLoadCharacterSuite();
  }, [handleLoadCharacterSuite]);

  // Check auto-save on initial mount
  useEffect(() => {
    loadAutoSave().then((savedData) => {
      if (savedData && savedData.savedAt && (savedData.sheets?.length > 0 || savedData.frames?.length > 0)) {
        setAutoSavePrompt(savedData);
      }
    });
  }, []);

  // Debounced auto-save effect whenever sheets/frames/animations or creator update
  useEffect(() => {
    if (sheets.length === 0 && frames.length === 0 && (!creatorSnapshot || creatorSnapshot.frames?.length === 0)) return;
    setAutoSaveStatus('saving');
    const timer = setTimeout(async () => {
      const projectData = serializeGridProject({
        projectName: 'AutoSave_Workspace',
        sheets,
        frames,
        animations,
        creatorData: creatorSnapshot
      });
      await saveAutoSave(projectData);
      setAutoSaveStatus('saved');
    }, 2500);

    return () => clearTimeout(timer);
  }, [sheets, frames, animations, creatorSnapshot]);

  const handleCreatorChange = useCallback((snapshot) => {
    setCreatorSnapshot(snapshot);
  }, []);

  const handleRestoreAutoSave = useCallback(async () => {
    if (!autoSavePrompt) return;
    try {
      const project = await hydrateProjectElements(autoSavePrompt);
      if (project.sheets && project.sheets.length > 0) {
        setSheets(project.sheets);
        setActiveSheetId(project.sheets[0]?.id || null);
      }
      if (project.frames) {
        setFrames(project.frames);
        setSelectedFrameId(project.frames[0]?.id || null);
      }
      if (project.animations && project.animations.length > 0) {
        setAnimations(project.animations);
        setSelectedAnimationId(project.animations[0]?.id || null);
      }
      if (project.creator) {
        setLoadedCreatorData(project.creator);
      }
      setAutoSavePrompt(null);
    } catch (err) {
      console.error('Failed to restore autosave', err);
    }
  }, [autoSavePrompt]);

  const handleDismissAutoSave = useCallback(() => {
    setAutoSavePrompt(null);
  }, []);

  // Save .grid Project File (All 3 Modules)
  const handleSaveGridProject = useCallback(() => {
    const projectData = serializeGridProject({
      projectName: 'G.R.I.D._Workspace',
      sheets,
      frames,
      animations,
      creatorData: creatorSnapshot
    });
    downloadGridProjectFile(projectData, 'G.R.I.D._Workspace.grid.json');
  }, [sheets, frames, animations, creatorSnapshot]);

  // Open .grid Project File
  const handleOpenGridProject = useCallback(async (file) => {
    try {
      const project = await parseGridProjectFile(file);
      if (project.sheets && project.sheets.length > 0) {
        setSheets(project.sheets);
        setActiveSheetId(project.sheets[0]?.id || null);
      }
      if (project.frames) {
        setFrames(project.frames);
        setSelectedFrameId(project.frames[0]?.id || null);
      }
      if (project.animations && project.animations.length > 0) {
        setAnimations(project.animations);
        setSelectedAnimationId(project.animations[0]?.id || null);
      }
      if (project.creator) {
        setLoadedCreatorData(project.creator);
      }
      setEditingSourceFrame(null);
      if ((!project.sheets || project.sheets.length === 0) && project.creator) {
        setActiveModule('creator');
      } else {
        setActiveModule('animator');
      }
    } catch (err) {
      console.error('Failed to open project file:', err);
      alert(err.message || 'Lỗi khi mở file dự án!');
    }
  }, []);

  // Round-Trip Editing: Start editing frame from Animator in Creator
  const handleStartEditFrameInCreator = useCallback((frame) => {
    if (!frame) return;
    const targetSheet = sheetMap.get(frame.sheetId) || activeSheet;
    if (!targetSheet || !targetSheet.imageElement) return;

    // Cut the frame rect onto a canvas
    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = Math.max(1, frame.w);
    frameCanvas.height = Math.max(1, frame.h);
    const ctx = frameCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      targetSheet.imageElement,
      frame.x, frame.y, frame.w, frame.h,
      0, 0, frame.w, frame.h
    );

    setEditingSourceFrame({
      id: frame.id,
      name: frame.name || `frame_${frame.id}`,
      sheetId: frame.sheetId || targetSheet.id,
      sheetName: targetSheet.name,
      x: frame.x,
      y: frame.y,
      w: frame.w,
      h: frame.h,
      canvas: frameCanvas
    });

    setActiveModule('creator');
  }, [sheetMap, activeSheet]);

  // Round-Trip Editing: Commit edited frame canvas back to target sheet
  const handleCommitFrameToSheet = useCallback((updatedCanvas, sourceFrame) => {
    if (!updatedCanvas || !sourceFrame) return;

    setSheets((prevSheets) => {
      return prevSheets.map((s) => {
        if (s.id !== sourceFrame.sheetId) return s;

        const sheetCanvas = document.createElement('canvas');
        sheetCanvas.width = s.imageDimensions.width;
        sheetCanvas.height = s.imageDimensions.height;
        const ctx = sheetCanvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;

        if (s.imageElement) {
          ctx.drawImage(s.imageElement, 0, 0);
        }

        ctx.clearRect(sourceFrame.x, sourceFrame.y, sourceFrame.w, sourceFrame.h);
        ctx.drawImage(updatedCanvas, sourceFrame.x, sourceFrame.y, sourceFrame.w, sourceFrame.h);

        const newSrc = sheetCanvas.toDataURL('image/png');
        const newImg = new Image();
        newImg.crossOrigin = 'anonymous';
        newImg.src = newSrc;

        return {
          ...s,
          imageSrc: newSrc,
          imageElement: newImg
        };
      });
    });

    setEditingSourceFrame(null);
    setActiveModule('animator');
  }, []);

  const handleCancelEditFrame = useCallback(() => {
    setEditingSourceFrame(null);
    setActiveModule('animator');
  }, []);

  // Helper to load single image & replace sheets (e.g. from Samples dropdown)
  const loadSpriteImage = useCallback((src, initialFrames = null, sheetName = 'Sheet 1') => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const newSheetId = `sheet_${Date.now()}`;
      const newSheet = {
        id: newSheetId,
        name: sheetName,
        imageSrc: src,
        imageDimensions: { width: img.naturalWidth, height: img.naturalHeight },
        imageElement: img
      };

      setSheets([newSheet]);
      setActiveSheetId(newSheetId);

      if (initialFrames && initialFrames.length > 0) {
        const tagged = initialFrames.map((f) => ({ ...f, sheetId: newSheetId }));
        setFrames(tagged);
        setSelectedFrameId(tagged[0]?.id || null);
        const anims = generateDefaultAnimations(tagged);
        setAnimations(anims);
        setSelectedAnimationId(anims[0]?.id || null);
      } else {
        const detected = autoDetectSprites(img, 10, 1);
        if (detected.length > 0) {
          const newFrames = detected.map((box, i) => ({
            id: `auto_${Date.now()}_${i}`,
            sheetId: newSheetId,
            name: `frame_${i + 1}`,
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
            pivotX: 0.5,
            pivotY: 0.5
          }));
          setFrames(newFrames);
          setSelectedFrameId(newFrames[0]?.id || null);
          const anims = generateDefaultAnimations(newFrames);
          setAnimations(anims);
          setSelectedAnimationId(anims[0]?.id || null);
        } else {
          const defaultW = Math.min(64, Math.floor(img.naturalWidth / 4) || 32);
          const defaultH = Math.min(64, img.naturalHeight);
          const defaultFrames = [];
          const count = Math.min(4, Math.floor(img.naturalWidth / defaultW));

          for (let i = 0; i < count; i++) {
            defaultFrames.push({
              id: `frame_${Date.now()}_${i}`,
              sheetId: newSheetId,
              name: `frame_${i + 1}`,
              x: i * defaultW,
              y: 0,
              w: defaultW,
              h: defaultH,
              pivotX: 0.5,
              pivotY: 0.5
            });
          }
          setFrames(defaultFrames);
          setSelectedFrameId(defaultFrames[0]?.id || null);
          const anims = generateDefaultAnimations(defaultFrames);
          setAnimations(anims);
          setSelectedAnimationId(anims[0]?.id || null);
        }
      }
    };
    img.src = src;
  }, []);

  // Add new Sheet from uploaded image file
  const handleAddSheetFile = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target.result;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const sheetName = file.name.replace(/\.[^/.]+$/, "");
        const newSheetId = `sheet_${Date.now()}`;
        const newSheet = {
          id: newSheetId,
          name: sheetName,
          imageSrc: src,
          imageDimensions: { width: img.naturalWidth, height: img.naturalHeight },
          imageElement: img
        };

        const detected = autoDetectSprites(img, 10, 1);
        let newFrames = [];
        if (detected.length > 0) {
          newFrames = detected.map((box, i) => ({
            id: `auto_${Date.now()}_${i}`,
            sheetId: newSheetId,
            name: `${sheetName}_${i + 1}`,
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
            pivotX: 0.5,
            pivotY: 0.5
          }));
        } else {
          const defaultW = Math.min(64, Math.floor(img.naturalWidth / 4) || 32);
          const defaultH = Math.min(64, img.naturalHeight);
          const count = Math.min(4, Math.floor(img.naturalWidth / defaultW));
          for (let i = 0; i < count; i++) {
            newFrames.push({
              id: `frame_${Date.now()}_${i}`,
              sheetId: newSheetId,
              name: `${sheetName}_${i + 1}`,
              x: i * defaultW,
              y: 0,
              w: defaultW,
              h: defaultH,
              pivotX: 0.5,
              pivotY: 0.5
            });
          }
        }

        setSheets((prev) => [...prev, newSheet]);
        setActiveSheetId(newSheetId);
        setFrames((prev) => [...prev, ...newFrames]);
        setSelectedFrameId(newFrames[0]?.id || null);

        if (newFrames.length > 0) {
          const newAnim = {
            id: `anim_${Date.now()}`,
            name: sheetName.toLowerCase(),
            fps: 10,
            loop: true,
            frameIds: newFrames.map(f => f.id)
          };
          setAnimations((prev) => [...prev, newAnim]);
          setSelectedAnimationId(newAnim.id);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  // Add new Sheet from built-in character preset
  const handleAddSheetPreset = (presetType) => {
    const preset = createFoxSpritePreset(presetType);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const typeClean = presetType.replace('fox_', '');
      const sheetName = typeClean.charAt(0).toUpperCase() + typeClean.slice(1);
      const newSheetId = `sheet_${typeClean}_${Date.now()}`;
      const newSheet = {
        id: newSheetId,
        name: sheetName,
        imageSrc: preset.dataUrl,
        imageDimensions: { width: img.naturalWidth, height: img.naturalHeight },
        imageElement: img
      };

      const taggedFrames = preset.initialFrames.map(f => ({
        ...f,
        id: `${newSheetId}_${f.id}`,
        sheetId: newSheetId
      }));

      setSheets((prev) => [...prev, newSheet]);
      setActiveSheetId(newSheetId);
      setFrames((prev) => [...prev, ...taggedFrames]);
      setSelectedFrameId(taggedFrames[0]?.id || null);

      const newAnims = generateDefaultAnimations(taggedFrames).map(a => ({
        ...a,
        id: `${newSheetId}_${a.id}`,
        name: `${sheetName.toLowerCase()}_${a.name}`
      }));
      setAnimations((prev) => [...prev, ...newAnims]);
      if (newAnims[0]) setSelectedAnimationId(newAnims[0].id);
    };
    img.src = preset.dataUrl;
  };

  // Delete a Sheet
  const handleDeleteSheet = (sheetId) => {
    if (sheets.length <= 1) return;
    setSheets((prev) => prev.filter((s) => s.id !== sheetId));
    setFrames((prev) => prev.filter((f) => f.sheetId !== sheetId));
    if (activeSheetId === sheetId) {
      const remaining = sheets.filter((s) => s.id !== sheetId);
      setActiveSheetId(remaining[0]?.id || null);
    }
  };

  // Rename a Sheet
  const handleRenameSheet = (sheetId, newName) => {
    setSheets((prev) =>
      prev.map((s) => (s.id === sheetId ? { ...s, name: newName } : s))
    );
  };

  // Select active Sheet
  const handleSelectSheet = (sheetId) => {
    setActiveSheetId(sheetId);
    const sheetFrames = frames.filter((f) => f.sheetId === sheetId);
    if (sheetFrames.length > 0) {
      setSelectedFrameId(sheetFrames[0].id);
    }
  };

  // File Upload handler (from Header, Canvas, or Drag & Drop)
  const handleFileUpload = useCallback(async (file) => {
    if (!file) return;

    // 1. Check if .grid or .grid.json project file
    if (file.name.endsWith('.grid') || file.name.endsWith('.grid.json')) {
      handleOpenGridProject(file);
      return;
    }

    // 2. Check if JSON (detect if .grid project vs atlas)
    if (file.name.endsWith('.json') || file.type.includes('json')) {
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        if (json.format === 'GRID_STUDIO_PROJECT' || json.sheets) {
          handleOpenGridProject(file);
          return;
        }
      } catch (e) {
        console.warn('Could not pre-parse JSON as project file:', e);
      }
      setIsImportAtlasModalOpen(true);
      return;
    }

    // 3. Image file: Route to current active module
    if (activeModule === 'creator') {
      setCreatorImportFile(file);
    } else {
      handleAddSheetFile(file);
    }
  }, [activeModule, handleOpenGridProject, handleAddSheetFile]);

  // Import Atlas JSON & Frames handler
  const handleImportAtlas = ({ frames: newFrames, animations: newAnims, imageFile, imageName, importMode }) => {
    if (imageFile) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const src = e.target.result;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const sheetName = imageName || imageFile.name.replace(/\.[^/.]+$/, "");
          const newSheetId = `sheet_${Date.now()}`;
          const newSheet = {
            id: newSheetId,
            name: sheetName,
            imageSrc: src,
            imageDimensions: { width: img.naturalWidth, height: img.naturalHeight },
            imageElement: img
          };

          const tagged = newFrames.map(f => ({ ...f, sheetId: newSheetId }));
          setSheets(prev => [...prev, newSheet]);
          setActiveSheetId(newSheetId);
          setFrames(prev => [...prev, ...tagged]);
          setSelectedFrameId(tagged[0]?.id || null);

          if (newAnims && newAnims.length > 0) {
            setAnimations(prev => [...prev, ...newAnims]);
            setSelectedAnimationId(newAnims[0]?.id || null);
          }
        };
        img.src = src;
      };
      reader.readAsDataURL(imageFile);
      return;
    }

    // Applying to active sheet
    const targetSheetId = activeSheetId || sheets[0]?.id || 'sheet_main';
    const tagged = newFrames.map(f => ({ ...f, sheetId: targetSheetId }));

    if (imageSrc) {
      if (importMode === 'append') {
        const combined = [...frames, ...tagged];
        setFrames(combined);
        setSelectedFrameId(tagged[0]?.id || combined[0]?.id || null);
        if (newAnims && newAnims.length > 0) {
          setAnimations((prev) => [...prev, ...newAnims]);
        }
      } else {
        setFrames(prev => [
          ...prev.filter(f => f.sheetId && f.sheetId !== targetSheetId),
          ...tagged
        ]);
        setSelectedFrameId(tagged[0]?.id || null);
        if (newAnims && newAnims.length > 0) {
          setAnimations(prev => [...prev, ...newAnims]);
          setSelectedAnimationId(newAnims[0]?.id || null);
        } else {
          const anims = generateDefaultAnimations(tagged);
          setAnimations((prev) => [...prev, ...anims]);
          setSelectedAnimationId(anims[0]?.id || null);
        }
      }
    } else {
      setFrames(tagged);
      setSelectedFrameId(tagged[0]?.id || null);
      if (newAnims && newAnims.length > 0) {
        setAnimations(newAnims);
        setSelectedAnimationId(newAnims[0]?.id || null);
      }
    }
  };

  // Add a new frame manually
  const handleAddFrame = (frameData) => {
    const newFrame = {
      id: `frame_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      sheetId: activeSheetId || sheets[0]?.id,
      name: `frame_${frames.length + 1}`,
      pivotX: 0.5,
      pivotY: 0.5,
      ...frameData
    };
    setFrames((prev) => [...prev, newFrame]);
    setSelectedFrameId(newFrame.id);
  };

  // Update existing frame
  const handleUpdateFrame = (id, updates) => {
    setFrames((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...updates } : f))
    );
  };

  // Duplicate Frame adjacent right (Ctrl+D logic)
  const handleDuplicateFrame = useCallback((targetId) => {
    const frameToDup = frames.find((f) => f.id === targetId) || frames.find((f) => f.id === selectedFrameId);
    if (!frameToDup) return;

    let newX = frameToDup.x + frameToDup.w;
    let newY = frameToDup.y;

    if (imageDimensions.width && newX + frameToDup.w > imageDimensions.width) {
      newX = 0;
      newY = frameToDup.y + frameToDup.h;
    }

    const newFrame = {
      ...frameToDup,
      id: `frame_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name: `${frameToDup.name}_copy`,
      x: newX,
      y: newY,
      sheetId: frameToDup.sheetId || activeSheetId
    };

    setFrames((prev) => {
      const idx = prev.findIndex((f) => f.id === (targetId || selectedFrameId));
      if (idx === -1) return [...prev, newFrame];
      const next = [...prev];
      next.splice(idx + 1, 0, newFrame);
      return next;
    });

    setSelectedFrameId(newFrame.id);
  }, [frames, selectedFrameId, imageDimensions, activeSheetId]);

  // Delete Frame (Delete key logic)
  const handleDeleteFrame = useCallback((targetId) => {
    const id = targetId || selectedFrameId;
    if (!id) return;

    setFrames((prev) => {
      const idx = prev.findIndex((f) => f.id === id);
      const filtered = prev.filter((f) => f.id !== id);
      if (selectedFrameId === id) {
        const nextSelected = filtered[idx] || filtered[idx - 1] || null;
        setSelectedFrameId(nextSelected ? nextSelected.id : null);
      }
      return filtered;
    });
    setAnimations((prev) =>
      prev.map((a) => ({
        ...a,
        frameIds: a.frameIds.filter((fId) => fId !== id)
      }))
    );
  }, [selectedFrameId]);

  // Nudge Frame by pixel delta
  const handleNudgeFrame = useCallback((id, dx, dy) => {
    setFrames((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        const newX = Math.max(0, Math.min(imageDimensions.width - f.w, f.x + dx));
        const newY = Math.max(0, Math.min(imageDimensions.height - f.h, f.y + dy));
        return { ...f, x: newX, y: newY };
      })
    );
  }, [imageDimensions]);

  // Move frame order index
  const handleMoveFrameOrder = (id, direction) => {
    setFrames((prev) => {
      const idx = prev.findIndex((f) => f.id === id);
      if (idx === -1) return prev;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;

      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  // Auto detect non-transparent sprites (always grouped strictly by rows)
  const handleAutoDetect = () => {
    if (!imageElement) return;
    const detected = autoDetectSprites(imageElement, 10, 1);
    if (detected.length > 0) {
      const rows = groupFramesByRows(detected);
      const is4Way = rows.length === 4;
      const dirLabels = ['down', 'up', 'right', 'left'];

      const targetSheetId = activeSheetId || sheets[0]?.id;
      const currentSheetName = activeSheet?.name || 'sprite';
      const newFrames = [];
      let globalIdx = 0;

      rows.forEach((row, rowIdx) => {
        row.forEach((box, colIdx) => {
          globalIdx++;
          const name = is4Way
            ? `${currentSheetName.toLowerCase()}_${dirLabels[rowIdx]}_${colIdx + 1}`
            : `${currentSheetName.toLowerCase()}_r${rowIdx + 1}_${colIdx + 1}`;

          newFrames.push({
            id: `auto_${Date.now()}_${globalIdx}`,
            sheetId: targetSheetId,
            name,
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
            pivotX: 0.5,
            pivotY: 0.85,
            row: rowIdx
          });
        });
      });

      setFrames(prev => [
        ...prev.filter(f => f.sheetId && f.sheetId !== targetSheetId),
        ...newFrames
      ]);
      setSelectedFrameId(newFrames[0]?.id || null);
      const anims = generateDefaultAnimations(newFrames);
      setAnimations(prev => [...prev, ...anims]);
      setSelectedAnimationId(anims[0]?.id || null);
    }
  };

  // Quick Grid application
  const handleApplyGrid = (newFrames, clearExisting) => {
    const targetSheetId = activeSheetId || sheets[0]?.id;
    const tagged = newFrames.map(f => ({ ...f, sheetId: targetSheetId }));

    if (clearExisting) {
      setFrames(prev => [
        ...prev.filter(f => f.sheetId && f.sheetId !== targetSheetId),
        ...tagged
      ]);
      const anims = generateDefaultAnimations(tagged);
      setAnimations((prev) => [...prev, ...anims]);
      setSelectedAnimationId(anims[0]?.id || null);
    } else {
      setFrames((prev) => [...prev, ...tagged]);
    }
    if (tagged.length > 0) {
      setSelectedFrameId(tagged[0].id);
    }
  };

  // Clear all workspace sprites and animations
  const handleClearAll = useCallback(() => {
    setSheets([]);
    setActiveSheetId(null);
    setFrames([]);
    setSelectedFrameId(null);
    setAnimations([]);
    setSelectedAnimationId(null);
    setEditingSourceFrame(null);
    clearAutoSave();
  }, []);

  // Godot SpriteFrames Animation Handlers
  const handleAddAnimation = useCallback((customName) => {
    const name = customName || `anim_${animations.length + 1}`;
    const initialFrameIds = selectedFrameIds.length > 0
      ? [...selectedFrameIds]
      : (selectedFrameId ? [selectedFrameId] : []);
    const newAnim = createNewAnimation(name, initialFrameIds, 10, true);
    setAnimations((prev) => [...prev, newAnim]);
    setSelectedAnimationId(newAnim.id);
    setPlaybackFrameIndex(0);
    return newAnim;
  }, [animations.length, selectedFrameIds, selectedFrameId]);

  const handleDuplicateAnimation = useCallback((animId) => {
    const target = animations.find((a) => a.id === animId);
    if (!target) return;
    const newAnim = {
      ...target,
      id: `anim_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name: `${target.name}_copy`,
      frameIds: [...target.frameIds]
    };
    setAnimations((prev) => {
      const idx = prev.findIndex((a) => a.id === animId);
      const next = [...prev];
      next.splice(idx + 1, 0, newAnim);
      return next;
    });
    setSelectedAnimationId(newAnim.id);
  }, [animations]);

  const handleDeleteAnimation = useCallback((animId) => {
    setAnimations((prev) => {
      const filtered = prev.filter((a) => a.id !== animId);
      if (selectedAnimationId === animId) {
        setSelectedAnimationId(filtered[0]?.id || null);
      }
      return filtered;
    });
  }, [selectedAnimationId]);

  const handleUpdateAnimation = useCallback((animId, updates) => {
    setAnimations((prev) =>
      prev.map((a) => (a.id === animId ? { ...a, ...updates } : a))
    );
  }, []);

  const handleAddFrameToAnimation = useCallback((animId, frameId) => {
    setAnimations((prev) =>
      prev.map((a) =>
        a.id === animId ? { ...a, frameIds: [...a.frameIds, frameId] } : a
      )
    );
  }, []);

  const handleRemoveFrameFromAnimation = useCallback((animId, frameIndex) => {
    setAnimations((prev) =>
      prev.map((a) => {
        if (a.id !== animId) return a;
        const newIds = [...a.frameIds];
        newIds.splice(frameIndex, 1);
        return { ...a, frameIds: newIds };
      })
    );
  }, []);

  const handleReorderAnimationFrames = useCallback((animId, fromIdx, toIdx) => {
    setAnimations((prev) =>
      prev.map((a) => {
        if (a.id !== animId) return a;
        const newIds = [...a.frameIds];
        const [moved] = newIds.splice(fromIdx, 1);
        newIds.splice(toIdx, 0, moved);
        return { ...a, frameIds: newIds };
      })
    );
  }, []);

  // Select frame with support for multi-select (Ctrl/Cmd) and range-select (Shift)
  const handleSelectFrame = useCallback((id, options = {}) => {
    if (!id) {
      setSelectedFrameId(null);
      setSelectedFrameIds([]);
      return;
    }

    const { isMulti = false, isRange = false } = options;

    if (isMulti) {
      setSelectedFrameIds((prev) => {
        const next = prev.includes(id)
          ? prev.filter((item) => item !== id)
          : [...prev, id];
        setSelectedFrameId(next[next.length - 1] || null);
        return next;
      });
    } else if (isRange && selectedFrameId) {
      const activeList = activeSheetId
        ? frames.filter((f) => f.sheetId === activeSheetId)
        : frames;
      const idxA = activeList.findIndex((f) => f.id === selectedFrameId);
      const idxB = activeList.findIndex((f) => f.id === id);
      if (idxA !== -1 && idxB !== -1) {
        const start = Math.min(idxA, idxB);
        const end = Math.max(idxA, idxB);
        const rangeIds = activeList.slice(start, end + 1).map((f) => f.id);
        setSelectedFrameIds(rangeIds);
        setSelectedFrameId(id);
      } else {
        setSelectedFrameId(id);
        setSelectedFrameIds([id]);
      }
    } else {
      setSelectedFrameId(id);
      setSelectedFrameIds([id]);
    }
  }, [selectedFrameId, activeSheetId, frames]);

  const handleSelectAllFrames = useCallback(() => {
    const activeList = activeSheetId
      ? frames.filter((f) => f.sheetId === activeSheetId)
      : frames;
    const ids = activeList.map((f) => f.id);
    setSelectedFrameIds(ids);
    setSelectedFrameId(ids[0] || null);
  }, [activeSheetId, frames]);

  const handleDeselectAllFrames = useCallback(() => {
    setSelectedFrameId(null);
    setSelectedFrameIds([]);
  }, []);

  // Apply selected frames to active animation (replaces all existing frames in anim)
  const handleApplySelectedFrames = useCallback((animId) => {
    const targetAnimId = animId || selectedAnimationId;
    if (!targetAnimId) return;
    const targetIds = selectedFrameIds.length > 0 ? selectedFrameIds : (selectedFrameId ? [selectedFrameId] : []);
    if (targetIds.length === 0) return;

    setAnimations((prev) =>
      prev.map((a) =>
        a.id === targetAnimId ? { ...a, frameIds: [...targetIds] } : a
      )
    );
    setPlaybackFrameIndex(0);
  }, [selectedAnimationId, selectedFrameIds, selectedFrameId]);

  // Append selected frames to active animation
  const handleAddSelectedFrames = useCallback((animId) => {
    const targetAnimId = animId || selectedAnimationId;
    if (!targetAnimId) return;
    const targetIds = selectedFrameIds.length > 0 ? selectedFrameIds : (selectedFrameId ? [selectedFrameId] : []);
    if (targetIds.length === 0) return;

    setAnimations((prev) =>
      prev.map((a) =>
        a.id === targetAnimId ? { ...a, frameIds: [...a.frameIds, ...targetIds] } : a
      )
    );
  }, [selectedAnimationId, selectedFrameIds, selectedFrameId]);

  // Add all frames of a specific sheet to animation
  const handleAddSheetFrames = useCallback((animId, sheetId) => {
    const targetAnimId = animId || selectedAnimationId;
    const targetSheetId = sheetId || activeSheetId;
    if (!targetAnimId || !targetSheetId) return;
    const sheetFrames = frames.filter((f) => f.sheetId === targetSheetId);
    if (sheetFrames.length === 0) return;

    setAnimations((prev) =>
      prev.map((a) =>
        a.id === targetAnimId
          ? { ...a, frameIds: [...a.frameIds, ...sheetFrames.map((f) => f.id)] }
          : a
      )
    );
  }, [selectedAnimationId, activeSheetId, frames]);

  const handleSelectAnimation = (animId) => {
    setSelectedAnimationId(animId);
    setPlaybackFrameIndex(0);
  };

  const handleTogglePlay = () => {
    setIsAnimationPlaying((prev) => !prev);
  };

  // Switch Module via Keyboard Shortcuts: Alt+1 / F1 -> Creator, Alt+2 / F2 -> Animator, Alt+3 / F3 -> Scene 3D
  useEffect(() => {
    const handleModuleShortcut = (e) => {
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') return;

      if ((e.altKey && e.key === '1') || e.key === 'F1') {
        e.preventDefault();
        setActiveModule('creator');
      } else if ((e.altKey && e.key === '2') || e.key === 'F2') {
        e.preventDefault();
        setActiveModule('animator');
      } else if ((e.altKey && e.key === '3') || e.key === 'F3') {
        e.preventDefault();
        setActiveModule('scene');
      }
    };

    window.addEventListener('keydown', handleModuleShortcut);
    return () => window.removeEventListener('keydown', handleModuleShortcut);
  }, []);

  // Bridge: Import newly created pixel sprite sheet from Creator into Animator
  const handleImportFromCreator = useCallback((sheetData, initialFrames, initialAnimations) => {
    setSheets((prev) => [sheetData, ...prev]);
    setActiveSheetId(sheetData.id);
    setFrames((prev) => [...initialFrames, ...prev]);
    setSelectedFrameId(initialFrames[0]?.id || null);
    setAnimations((prev) => [...initialAnimations, ...prev]);
    setSelectedAnimationId(initialAnimations[0]?.id || null);
    setActiveModule('animator');
  }, []);

  // Keyboard Shortcuts Hook (Enabled specifically for Animator Module)
  useKeyboardShortcuts({
    enabled: activeModule === 'animator',
    selectedFrameId,
    frames,
    onDuplicateFrame: handleDuplicateFrame,
    onDeleteFrame: handleDeleteFrame,
    onNudgeFrame: handleNudgeFrame,
    onSelectAll: handleSelectAllFrames,
    onDeselectAll: handleDeselectAllFrames,
    onPasteImage: (pastedSrc) => loadSpriteImage(pastedSrc)
  });

  // Module-aware sample sprite loader
  const handleLoadSampleFromHeader = useCallback((sample) => {
    if (activeModule === 'creator') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const detected = detectBestSheetGrid(img);
        setCreatorImportFile({
          file: null,
          img,
          fileName: sample.name || 'Sample_Sprite',
          naturalW: img.naturalWidth,
          naturalH: img.naturalHeight,
          detected
        });
      };
      img.src = sample.dataUrl;
    } else {
      loadSpriteImage(sample.dataUrl, sample.initialFrames, sample.name);
    }
  }, [activeModule, loadSpriteImage]);

  // Window drag & drop listeners for files
  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverWindow(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.relatedTarget === null || e.clientX === 0 || e.clientY === 0) {
      setIsDragOverWindow(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverWindow(false);

    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  }, [handleFileUpload]);

  return (
    <div
      className="app-container relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Global Drag & Drop Overlay */}
      {isDragOverWindow && (
        <div className="absolute inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center border-2 border-dashed border-blue-500/60 p-8 text-center animate-in fade-in duration-150 pointer-events-none select-none">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400 mb-3 shadow-xl shadow-blue-500/20 animate-bounce">
            <Upload size={32} />
          </div>
          <h3 className="text-lg font-bold text-white mb-1">Thả File Vào Đây Để Import</h3>
          <p className="text-xs text-slate-300 max-w-sm">
            Tự động nhận diện Sprite Sheet (PNG, JPG), Dự án G.R.I.D. (.grid, .grid.json), hoặc Atlas (JSON).
          </p>
        </div>
      )}

      {/* Auto-Save Session Recovery Banner */}
      {autoSavePrompt && (
        <div className="bg-gradient-to-r from-blue-900/95 via-indigo-900/95 to-slate-900/95 border-b border-blue-500/40 px-4 py-2 text-xs flex items-center justify-between text-blue-100 z-50 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="text-base">💾</span>
            <span>
              Phát hiện phiên làm việc chưa lưu trước đó (<strong>{new Date(autoSavePrompt.savedAt).toLocaleTimeString()}</strong>). Bạn có muốn khôi phục lại không?
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRestoreAutoSave}
              className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-bold transition-all shadow-sm shadow-blue-500/30"
            >
              Khôi phục (Restore)
            </button>
            <button
              onClick={handleDismissAutoSave}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-slate-300 transition-colors"
            >
              Bỏ qua (Dismiss)
            </button>
          </div>
        </div>
      )}

      {/* Top Header Navbar with 3-Module Switcher */}
      <Header
        imageSrc={imageSrc}
        sheets={sheets}
        onFileUpload={handleFileUpload}
        onLoadSample={handleLoadSampleFromHeader}
        onLoadCharacterSuite={handleLoadCharacterSuite}
        onClear={handleClearAll}
        onOpenExportModal={() => setIsExportModalOpen(true)}
        onOpenImportAtlasModal={() => setIsImportAtlasModalOpen(true)}
        frameCount={activeModule === 'creator' ? (creatorSnapshot?.frames?.length || 0) : frames.length}
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        onSaveProject={handleSaveGridProject}
        onOpenProject={handleOpenGridProject}
        autoSaveStatus={autoSaveStatus}
      />

      {/* Module 1: Creator (Kept mounted to preserve layers, bones, frames and undo stack) */}
      <div
        className="flex-1 flex flex-col h-full overflow-hidden"
        style={{ display: activeModule === 'creator' ? 'flex' : 'none' }}
      >
        <CreatorModule
          onSendToAnimator={handleImportFromCreator}
          editingSourceFrame={editingSourceFrame}
          onCommitFrameToSheet={handleCommitFrameToSheet}
          onCancelEditFrame={handleCancelEditFrame}
          onCreatorChange={handleCreatorChange}
          initialCreatorData={loadedCreatorData}
          externalImportFile={creatorImportFile}
          onClearExternalImportFile={() => setCreatorImportFile(null)}
        />
      </div>

      {/* Module 2: Animator (Kept mounted to preserve slicing canvas and playback) */}
      <div
        className="flex-1 flex flex-col h-full overflow-hidden"
        style={{ display: activeModule === 'animator' ? 'flex' : 'none' }}
      >
        <AnimatorModule
          imageSrc={imageSrc}
          imageDimensions={imageDimensions}
          imageElement={imageElement}
          sheets={sheets}
          sheetMap={sheetMap}
          activeSheetId={activeSheetId}
          onSelectSheet={handleSelectSheet}
          onAddSheetFile={handleAddSheetFile}
          onAddSheetPreset={handleAddSheetPreset}
          onDeleteSheet={handleDeleteSheet}
          onRenameSheet={handleRenameSheet}
          frames={frames}
          selectedFrameId={selectedFrameId}
          selectedFrameIds={selectedFrameIds}
          onSelectFrame={handleSelectFrame}
          onAddFrame={handleAddFrame}
          onUpdateFrame={handleUpdateFrame}
          onDuplicateFrame={handleDuplicateFrame}
          onDeleteFrame={handleDeleteFrame}
          onMoveFrameOrder={handleMoveFrameOrder}
          onSelectAllFrames={handleSelectAllFrames}
          onDeselectAllFrames={handleDeselectAllFrames}
          onAutoDetect={handleAutoDetect}
          onOpenQuickGrid={() => setIsGridModalOpen(true)}
          onFileUpload={handleFileUpload}
          onOpenImportAtlasModal={() => setIsImportAtlasModalOpen(true)}
          animations={animations}
          selectedAnimationId={selectedAnimationId}
          onSelectAnimation={handleSelectAnimation}
          onAddAnimation={handleAddAnimation}
          onDuplicateAnimation={handleDuplicateAnimation}
          onDeleteAnimation={handleDeleteAnimation}
          onUpdateAnimation={handleUpdateAnimation}
          onApplySelectedFrames={handleApplySelectedFrames}
          handleAddSelectedFrames={handleAddSelectedFrames}
          handleAddSheetFrames={handleAddSheetFrames}
          onAddFrameToAnimation={handleAddFrameToAnimation}
          onRemoveFrameFromAnimation={handleRemoveFrameFromAnimation}
          onReorderAnimationFrames={handleReorderAnimationFrames}
          previewMode={previewMode}
          onPreviewModeChange={setPreviewMode}
          isAnimationPlaying={isAnimationPlaying}
          onTogglePlay={handleTogglePlay}
          playbackFrameIndex={playbackFrameIndex}
          onFrameIndexChange={setPlaybackFrameIndex}
          onEditInCreator={handleStartEditFrameInCreator}
        />
      </div>

      {/* Module 3: Scene 3D (Interactive WebGL Playground with Billboard Character) */}
      {activeModule === 'scene' && (
        <SceneModule
          sheets={sheets}
          sheetMap={sheetMap}
          frames={frames}
          animations={animations}
          activeAnimationId={selectedAnimationId}
        />
      )}

      {/* Modals */}
      <QuickGridModal
        isOpen={isGridModalOpen}
        onClose={() => setIsGridModalOpen(false)}
        imageDimensions={imageDimensions}
        onApplyGrid={handleApplyGrid}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        imageElement={imageElement}
        imageDimensions={imageDimensions}
        imageSrc={imageSrc}
        frames={frames}
        sheets={sheets}
        animations={animations}
        onSaveGridProject={handleSaveGridProject}
      />

      <ImportAtlasModal
        isOpen={isImportAtlasModalOpen}
        onClose={() => setIsImportAtlasModalOpen(false)}
        hasExistingImage={Boolean(imageSrc)}
        onImportAtlas={handleImportAtlas}
      />
    </div>
  );
}
