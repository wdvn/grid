import React, { useState, useEffect, useRef } from 'react';
import {
  Grid,
  X,
  Check,
  Sparkles,
  Eye,
  Crop,
  Target,
  PlusCircle,
  FolderPlus,
  Info
} from 'lucide-react';
import {
  sliceImageIntoFrames,
  autoCropAlphaBox,
  sliceSingleFrame
} from '../../utils/sheetSlicer';

export function ImportSheetModal({
  isOpen,
  onClose,
  fileData, // { file, img, fileName, naturalW, naturalH, detected }
  currentStudioResolution = { w: 96, h: 96 },
  existingFramesCount = 0,
  onConfirmImport
}) {
  const img = fileData?.img;
  const fileName = fileData?.fileName;
  const naturalW = fileData?.naturalW || 96;
  const naturalH = fileData?.naturalH || 96;
  const detected = fileData?.detected;

  // Import Scope: 'grid' (Cắt toàn bộ lưới đa frame) | 'single' (Kéo chọn 1 frame duy nhất)
  const [importScope, setImportScope] = useState('grid');

  // Slicing Mode for Grid: 'count' (cols & rows) | 'size' (cellW & cellH)
  const [mode, setMode] = useState('count');

  // Grid parameters
  const [cols, setCols] = useState(detected?.cols || 1);
  const [rows, setRows] = useState(detected?.rows || 1);
  const [cellW, setCellW] = useState(detected?.cellW || naturalW);
  const [cellH, setCellH] = useState(detected?.cellH || naturalH);

  // Offset & spacing
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  // Skip empty transparent frames in grid mode
  const [skipEmpty, setSkipEmpty] = useState(true);

  // Target Resolution option: 'native' | 'studio'
  const [resolutionMode, setResolutionMode] = useState('native');

  // Asset name
  const [assetName, setAssetName] = useState(fileName || 'Sprite_Asset');

  // Selected cell when clicking in grid mode
  const [selectedGridCell, setSelectedGridCell] = useState(null);

  // Single Frame Drag & Crop state
  const initialSingleW = Math.min(naturalW, detected?.cellW || 32);
  const initialSingleH = Math.min(naturalH, detected?.cellH || 32);
  const [singleFrameBox, setSingleFrameBox] = useState({
    x: 0,
    y: 0,
    w: initialSingleW,
    h: initialSingleH
  });

  // Drag interaction state
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState(null);

  // Single Frame Import Destination: 'append' (Thêm vào Timeline +1) | 'replace' (Project Mới)
  const [singleFrameDest, setSingleFrameDest] = useState(existingFramesCount > 0 ? 'append' : 'replace');
  // Single Frame Resolution Mode: 'native' | 'studio'
  const [singleFrameResolution, setSingleFrameResolution] = useState('native');

  const canvasRef = useRef(null);
  const thumbnailCanvasRef = useRef(null);

  // Initialize parameters when detected or fileData changes
  useEffect(() => {
    if (detected) {
      setCols(detected.cols || 1);
      setRows(detected.rows || 1);
      setCellW(detected.cellW || naturalW);
      setCellH(detected.cellH || naturalH);
      setAssetName(fileName || 'Sprite_Asset');
      const defW = Math.min(naturalW, detected.cellW || 32);
      const defH = Math.min(naturalH, detected.cellH || 32);
      setSingleFrameBox({ x: 0, y: 0, w: defW, h: defH });
    }
    setSingleFrameDest(existingFramesCount > 0 ? 'append' : 'replace');
    setSelectedGridCell(null);
  }, [detected, fileName, naturalW, naturalH, existingFramesCount]);

  // Sync grid mode changes
  const handleColsChange = (newCols) => {
    const c = Math.max(1, Math.min(64, newCols));
    setCols(c);
    setCellW(Math.max(1, Math.floor((naturalW - offsetX * 2) / c)));
  };

  const handleRowsChange = (newRows) => {
    const r = Math.max(1, Math.min(64, newRows));
    setRows(r);
    setCellH(Math.max(1, Math.floor((naturalH - offsetY * 2) / r)));
  };

  const handleCellWChange = (newW) => {
    const w = Math.max(1, Math.min(naturalW, newW));
    setCellW(w);
    setCols(Math.max(1, Math.floor((naturalW - offsetX) / w)));
  };

  const handleCellHChange = (newH) => {
    const h = Math.max(1, Math.min(naturalH, newH));
    setCellH(h);
    setRows(Math.max(1, Math.floor((naturalH - offsetY) / h)));
  };

  // Select a preset candidate from auto-detector
  const handleSelectCandidate = (cand) => {
    setCols(cand.cols);
    setRows(cand.rows);
    setCellW(cand.cellW);
    setCellH(cand.cellH);
    if (importScope === 'single') {
      setSingleFrameBox(prev => ({
        ...prev,
        w: Math.min(naturalW, cand.cellW),
        h: Math.min(naturalH, cand.cellH)
      }));
    }
  };

  const totalGridCells = cols * rows;

  // Coordinate conversion helper from client mouse to image pixel space
  const getCanvasImageCoords = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = naturalW / rect.width;
    const scaleY = naturalH / rect.height;
    const x = Math.max(0, Math.min(naturalW, Math.floor((e.clientX - rect.left) * scaleX)));
    const y = Math.max(0, Math.min(naturalH, Math.floor((e.clientY - rect.top) * scaleY)));
    return { x, y };
  };

  // Pointer Drag Handlers on Canvas
  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // fallback if capture unsupported
    }
    const { x, y } = getCanvasImageCoords(e);

    if (importScope === 'single') {
      setIsDragging(true);
      setDragStart({ x, y });
      setSingleFrameBox({ x, y, w: 1, h: 1 });
    } else {
      // In grid mode: select clicked cell
      const curCellW = mode === 'count' ? Math.floor(naturalW / cols) : cellW;
      const curCellH = mode === 'count' ? Math.floor(naturalH / rows) : cellH;
      const c = Math.floor((x - offsetX) / curCellW);
      const r = Math.floor((y - offsetY) / curCellH);
      if (c >= 0 && c < cols && r >= 0 && r < rows) {
        const cellX = offsetX + c * curCellW;
        const cellY = offsetY + r * curCellH;
        setSelectedGridCell({
          col: c,
          row: r,
          idx: r * cols + c + 1,
          x: cellX,
          y: cellY,
          w: curCellW,
          h: curCellH
        });
      }
    }
  };

  const handlePointerMove = (e) => {
    if (!isDragging || !dragStart || importScope !== 'single') return;
    const { x, y } = getCanvasImageCoords(e);
    const minX = Math.min(dragStart.x, x);
    const minY = Math.min(dragStart.y, y);
    const boxW = Math.max(1, Math.abs(x - dragStart.x));
    const boxH = Math.max(1, Math.abs(y - dragStart.y));
    setSingleFrameBox({
      x: minX,
      y: minY,
      w: Math.min(naturalW - minX, boxW),
      h: Math.min(naturalH - minY, boxH)
    });
  };

  const handlePointerUp = (e) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // fallback
    }
    if (!isDragging) return;
    setIsDragging(false);
    setDragStart(null);

    // If drag was a tiny click (< 4px), auto-crop or snap to a reasonable frame around click
    if (singleFrameBox.w < 4 && singleFrameBox.h < 4) {
      const curW = Math.min(naturalW, detected?.cellW || 32);
      const curH = Math.min(naturalH, detected?.cellH || 32);
      const centeredX = Math.max(0, Math.min(naturalW - curW, Math.floor(singleFrameBox.x - curW / 2)));
      const centeredY = Math.max(0, Math.min(naturalH - curH, Math.floor(singleFrameBox.y - curH / 2)));
      const candidateBox = { x: centeredX, y: centeredY, w: curW, h: curH };
      if (img) {
        const autoBox = autoCropAlphaBox(img, candidateBox);
        setSingleFrameBox(autoBox.w > 0 && autoBox.h > 0 ? autoBox : candidateBox);
      } else {
        setSingleFrameBox(candidateBox);
      }
    }
  };

  // Auto-crop action for single frame
  const handleAutoCrop = () => {
    if (!img) return;
    const cropped = autoCropAlphaBox(img, singleFrameBox);
    if (cropped && cropped.w > 0 && cropped.h > 0) {
      setSingleFrameBox(cropped);
    }
  };

  // Quick preset size for single frame
  const handleSetPresetSize = (size) => {
    const w = Math.min(naturalW, size);
    const h = Math.min(naturalH, size);
    const x = Math.max(0, Math.min(naturalW - w, singleFrameBox.x));
    const y = Math.max(0, Math.min(naturalH - h, singleFrameBox.y));
    setSingleFrameBox({ x, y, w, h });
  };

  // Render main canvas with image and interactive overlay (Grid or Drag Box)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext('2d');
    canvas.width = naturalW;
    canvas.height = naturalH;
    ctx.imageSmoothingEnabled = false;

    // 1. Draw source image
    ctx.clearRect(0, 0, naturalW, naturalH);
    ctx.drawImage(img, 0, 0);

    if (importScope === 'single') {
      // Single Frame Drag Mode:
      // Dim exterior area outside the selection box
      const { x, y, w, h } = singleFrameBox;

      ctx.fillStyle = 'rgba(7, 10, 19, 0.65)';
      // Top dim
      if (y > 0) ctx.fillRect(0, 0, naturalW, y);
      // Bottom dim
      if (y + h < naturalH) ctx.fillRect(0, y + h, naturalW, naturalH - (y + h));
      // Left dim
      if (x > 0) ctx.fillRect(0, y, x, h);
      // Right dim
      if (x + w < naturalW) ctx.fillRect(x + w, y, naturalW - (x + w), h);

      // Neon Crop Bounding Box Outline (Cyan-400 / Emerald-400)
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = Math.max(1, Math.floor(naturalW / 500));
      ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1));

      // Subtle dashed inner accent
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.strokeRect(x + 1.5, y + 1.5, Math.max(0, w - 3), Math.max(0, h - 3));
      ctx.setLineDash([]);

      // 4 Corner brackets / handles
      ctx.fillStyle = '#38bdf8';
      const cLen = Math.max(3, Math.min(10, Math.floor(Math.min(w, h) * 0.25)));
      const cThick = Math.max(2, Math.floor(naturalW / 400));
      // Top-Left
      ctx.fillRect(x, y, cLen, cThick);
      ctx.fillRect(x, y, cThick, cLen);
      // Top-Right
      ctx.fillRect(x + w - cLen, y, cLen, cThick);
      ctx.fillRect(x + w - cThick, y, cThick, cLen);
      // Bottom-Left
      ctx.fillRect(x, y + h - cThick, cLen, cThick);
      ctx.fillRect(x, y + h - cLen, cThick, cLen);
      // Bottom-Right
      ctx.fillRect(x + w - cLen, y + h - cThick, cLen, cThick);
      ctx.fillRect(x + w - cThick, y + h - cLen, cThick, cLen);

      // Floating Dimensions Tag
      const fontSize = Math.max(10, Math.min(16, Math.floor(naturalH * 0.04)));
      ctx.font = `bold ${fontSize}px "JetBrains Mono", monospace`;
      const badgeText = `${w} × ${h} px`;
      const textMetrics = ctx.measureText(badgeText);
      const tagY = y > fontSize + 8 ? y - fontSize - 6 : y + 6;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(x, tagY, textMetrics.width + 10, fontSize + 6);
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, tagY, textMetrics.width + 10, fontSize + 6);

      ctx.fillStyle = '#38bdf8';
      ctx.fillText(badgeText, x + 5, tagY + fontSize);
    } else {
      // Grid Mode: render grid lines, corner accents and frame indices
      const curW = mode === 'count' ? Math.floor(naturalW / cols) : cellW;
      const curH = mode === 'count' ? Math.floor(naturalH / rows) : cellH;

      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = offsetX + c * curW;
          const y = offsetY + r * curH;

          if (x + curW <= naturalW && y + curH <= naturalH) {
            idx++;
            const isCellSelected = selectedGridCell && selectedGridCell.col === c && selectedGridCell.row === r;

            // Grid slice border
            ctx.strokeStyle = isCellSelected ? '#f59e0b' : 'rgba(59, 130, 246, 0.75)';
            ctx.lineWidth = isCellSelected ? Math.max(2, Math.floor(naturalW / 400)) : Math.max(1, Math.floor(naturalW / 600));
            ctx.strokeRect(x + 0.5, y + 0.5, curW - 1, curH - 1);

            if (isCellSelected) {
              ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
              ctx.fillRect(x, y, curW, curH);
            }

            // Corner accents
            ctx.fillStyle = isCellSelected ? '#fbbf24' : '#38bdf8';
            const corner = Math.max(2, Math.min(6, curW * 0.05));
            ctx.fillRect(x, y, corner, 2);
            ctx.fillRect(x, y, 2, corner);

            // Cell index tag background & text
            const fontSize = Math.max(9, Math.min(18, Math.floor(curH * 0.12)));
            ctx.font = `bold ${fontSize}px "JetBrains Mono", monospace`;
            const text = `#${idx}`;
            const textMetrics = ctx.measureText(text);

            ctx.fillStyle = isCellSelected ? 'rgba(245, 158, 11, 0.95)' : 'rgba(15, 23, 42, 0.8)';
            ctx.fillRect(x + 2, y + 2, textMetrics.width + 6, fontSize + 4);

            ctx.fillStyle = isCellSelected ? '#04060a' : '#38bdf8';
            ctx.fillText(text, x + 5, y + fontSize + 2);
          }
        }
      }
    }
  }, [
    img,
    naturalW,
    naturalH,
    cols,
    rows,
    cellW,
    cellH,
    offsetX,
    offsetY,
    mode,
    importScope,
    singleFrameBox,
    selectedGridCell
  ]);

  // Render live thumbnail preview for single frame crop
  useEffect(() => {
    const thumb = thumbnailCanvasRef.current;
    if (!thumb || !img || importScope !== 'single') return;

    const ctx = thumb.getContext('2d');
    const cropW = Math.max(1, Math.round(singleFrameBox.w));
    const cropH = Math.max(1, Math.round(singleFrameBox.h));
    const cropX = Math.max(0, Math.min(naturalW - 1, Math.round(singleFrameBox.x)));
    const cropY = Math.max(0, Math.min(naturalH - 1, Math.round(singleFrameBox.y)));

    thumb.width = cropW;
    thumb.height = cropH;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cropW, cropH);
    ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  }, [img, singleFrameBox, naturalW, naturalH, importScope]);

  // Switch to single frame mode with the selected grid cell
  const handleApplyGridCellToSingle = (cell) => {
    setSingleFrameBox({
      x: cell.x,
      y: cell.y,
      w: cell.w,
      h: cell.h
    });
    setImportScope('single');
  };

  // Import single frame execution
  const handleExecuteSingleImport = () => {
    const isAppend = singleFrameDest === 'append';
    const targetW = singleFrameResolution === 'studio' ? currentStudioResolution.w : singleFrameBox.w;
    const targetH = singleFrameResolution === 'studio' ? currentStudioResolution.h : singleFrameBox.h;

    const single = sliceSingleFrame(img, singleFrameBox, {
      targetW,
      targetH
    });

    onConfirmImport({
      frames: [single],
      resolutionW: targetW,
      resolutionH: targetH,
      assetName: `${assetName.trim() || fileName}_frame`,
      append: isAppend
    });

    onClose();
  };

  // Import grid frames execution
  const handleExecuteGridImport = () => {
    const curCellW = mode === 'count' ? Math.floor(naturalW / cols) : cellW;
    const curCellH = mode === 'count' ? Math.floor(naturalH / rows) : cellH;

    const targetW = resolutionMode === 'native' ? curCellW : currentStudioResolution.w;
    const targetH = resolutionMode === 'native' ? curCellH : currentStudioResolution.h;

    const slicedFrames = sliceImageIntoFrames(img, {
      cols,
      rows,
      cellW: curCellW,
      cellH: curCellH,
      offsetX,
      offsetY,
      skipEmpty,
      targetW,
      targetH
    });

    onConfirmImport({
      frames: slicedFrames,
      resolutionW: targetW,
      resolutionH: targetH,
      assetName: assetName.trim() || fileName,
      append: false
    });

    onClose();
  };

  // Import directly a specific grid cell
  const handleImportSpecificGridCell = (cell) => {
    const isAppend = existingFramesCount > 0;
    const targetW = resolutionMode === 'native' ? cell.w : currentStudioResolution.w;
    const targetH = resolutionMode === 'native' ? cell.h : currentStudioResolution.h;

    const single = sliceSingleFrame(img, cell, {
      targetW,
      targetH
    });

    onConfirmImport({
      frames: [single],
      resolutionW: targetW,
      resolutionH: targetH,
      assetName: `${assetName.trim() || fileName}_cell_${cell.col}_${cell.row}`,
      append: isAppend
    });

    onClose();
  };

  // Final submit dispatcher based on active scope
  const handleExecuteImport = () => {
    if (importScope === 'single') {
      handleExecuteSingleImport();
    } else {
      handleExecuteGridImport();
    }
  };

  // Support Enter key for quick import
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleExecuteImport();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen || !fileData) return null;

  return (
    <div
      className="modal-overlay z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      <div className="modal-card w-full max-w-4xl max-h-[94vh] flex flex-col bg-[#0b1120] border border-white/10 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* 1. Header */}
        <div className="modal-header h-12 px-4 border-b border-white/10 flex items-center justify-between bg-slate-900/60 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors ${
              importScope === 'single'
                ? 'bg-cyan-600/20 border-cyan-500/40 text-cyan-400'
                : 'bg-blue-600/20 border-blue-500/30 text-blue-400'
            }`}>
              {importScope === 'single' ? <Crop size={16} /> : <Grid size={16} />}
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                Import Sprite Sheet
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/15 border border-blue-500/30 text-blue-300">
                  {naturalW} × {naturalH} px
                </span>
                {importScope === 'single' && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-bold">
                    1 Frame Crop
                  </span>
                )}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Top Scope Segmented Control */}
            <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setImportScope('grid')}
                className={`h-7 px-3 rounded flex items-center gap-1.5 font-bold transition-all whitespace-nowrap ${
                  importScope === 'grid'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Grid size={13} />
                <span>Toàn Bộ Lưới</span>
              </button>
              <button
                type="button"
                onClick={() => setImportScope('single')}
                className={`h-7 px-3 rounded flex items-center gap-1.5 font-bold transition-all whitespace-nowrap ${
                  importScope === 'single'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Crop size={13} />
                <span>Kéo Chọn 1 Frame</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 2. Body: Two columns (Left: Canvas Viewport, Right: Settings Panel) */}
        <div className="modal-body flex-1 grid grid-cols-1 md:grid-cols-12 gap-4 p-4 overflow-y-auto">
          {/* Left Column: Interactive Viewport (7 cols) */}
          <div className="md:col-span-7 flex flex-col gap-2 min-h-[280px]">
            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                <Eye size={13} className={importScope === 'single' ? 'text-cyan-400' : 'text-blue-400'} />
                {importScope === 'single' ? 'Kéo chuột trên ảnh để chọn vùng frame' : 'Live Slice Preview'}
              </span>
              <span className="text-[11px] font-mono text-cyan-400">
                {importScope === 'single'
                  ? `Vùng chọn: ${singleFrameBox.w} × ${singleFrameBox.h} px`
                  : `${cols} cols × ${rows} rows • ${totalGridCells} cells`}
              </span>
            </div>

            {/* Checkerboard Viewport */}
            <div className="flex-1 bg-slate-950/80 border border-white/10 rounded-lg p-2 flex items-center justify-center overflow-auto max-h-[380px] relative select-none">
              <div
                className="relative rounded shadow-inner"
                style={{
                  backgroundImage: `
                    linear-gradient(45deg, #182234 25%, transparent 25%),
                    linear-gradient(-45deg, #182234 25%, transparent 25%),
                    linear-gradient(45deg, transparent 75%, #182234 75%),
                    linear-gradient(-45deg, transparent 75%, #182234 75%)
                  `,
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  backgroundColor: '#0c1322'
                }}
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className={`max-w-full max-h-[340px] block object-contain shadow-lg ${
                    importScope === 'single' ? 'cursor-crosshair' : 'cursor-pointer'
                  }`}
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>

              {/* Floating watermark info */}
              <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded bg-slate-900/90 border border-white/15 text-[10px] font-mono text-slate-300 shadow">
                {importScope === 'single'
                  ? `Crop: X=${singleFrameBox.x}, Y=${singleFrameBox.y} (${singleFrameBox.w}×${singleFrameBox.h} px)`
                  : `Cell: ${mode === 'count' ? Math.floor(naturalW / cols) : cellW} × ${mode === 'count' ? Math.floor(naturalH / rows) : cellH} px`}
              </div>
            </div>

            {/* Candidates Quick Chips */}
            {detected?.candidates && detected.candidates.length > 0 && (
              <div className="flex flex-col gap-1 mt-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
                  <Sparkles size={11} className="text-amber-400" />
                  Auto-Detected Grid Candidates:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {detected.candidates.slice(0, 4).map((cand, i) => {
                    const isSelected = cols === cand.cols && rows === cand.rows;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSelectCandidate(cand)}
                        className={`text-[11px] font-mono px-2 py-1 rounded border transition-all ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-400 shadow-sm shadow-blue-500/30 font-bold'
                            : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border-white/10 hover:border-white/20'
                        }`}
                      >
                        {cand.cols}×{cand.rows} ({cand.cellW}×{cand.cellH})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Dynamic Settings Panel (5 cols) */}
          <div className="md:col-span-5 flex flex-col gap-3.5 bg-slate-900/40 p-3.5 rounded-lg border border-white/5">
            {importScope === 'single' ? (
              /* =================== SINGLE FRAME CONTROLS =================== */
              <div className="flex flex-col gap-3.5">
                {/* Instruction Header */}
                <div className="flex items-center gap-2 p-2 rounded-lg bg-cyan-950/40 border border-cyan-500/20 text-xs text-cyan-200">
                  <Info size={15} className="text-cyan-400 flex-shrink-0" />
                  <span>Kéo chuột trên ảnh để đóng khung frame bạn muốn trích xuất.</span>
                </div>

                {/* Live Cropped Thumbnail & Auto-Crop */}
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-950/80 border border-white/10">
                  <div
                    className="w-20 h-20 rounded border border-cyan-500/30 flex items-center justify-center p-1 flex-shrink-0 overflow-hidden"
                    style={{
                      backgroundImage: `
                        linear-gradient(45deg, #182234 25%, transparent 25%),
                        linear-gradient(-45deg, #182234 25%, transparent 25%),
                        linear-gradient(45deg, transparent 75%, #182234 75%),
                        linear-gradient(-45deg, transparent 75%, #182234 75%)
                      `,
                      backgroundSize: '10px 10px',
                      backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
                      backgroundColor: '#0c1322'
                    }}
                  >
                    <canvas
                      ref={thumbnailCanvasRef}
                      className="max-w-full max-h-full block object-contain shadow"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  </div>

                  <div className="flex-1 flex flex-col gap-1 min-w-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Frame Đã Chọn
                    </span>
                    <span className="text-sm font-mono font-bold text-cyan-300">
                      {singleFrameBox.w} × {singleFrameBox.h} px
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      Tọa độ: X={singleFrameBox.x}, Y={singleFrameBox.y}
                    </span>
                    <button
                      type="button"
                      onClick={handleAutoCrop}
                      className="mt-1 h-6 px-2 rounded bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-[11px] font-bold flex items-center gap-1.5 transition-colors w-fit"
                      title="Tự động thu nhỏ khung bám sát các pixel không trong suốt của sprite"
                    >
                      <Target size={12} />
                      <span>Auto-Crop (Bám Viền)</span>
                    </button>
                  </div>
                </div>

                {/* Manual Box Coordinate Inputs */}
                <div>
                  <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                    Tọa Độ & Kích Thước Khung (px)
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    <div>
                      <span className="text-[10px] text-slate-400 font-mono block">X</span>
                      <input
                        type="number"
                        min="0"
                        max={naturalW - 1}
                        value={singleFrameBox.x}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(naturalW - 1, parseInt(e.target.value) || 0));
                          setSingleFrameBox(prev => ({ ...prev, x: val }));
                        }}
                        className="w-full h-7 px-1.5 bg-slate-950 border border-white/10 rounded font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-mono block">Y</span>
                      <input
                        type="number"
                        min="0"
                        max={naturalH - 1}
                        value={singleFrameBox.y}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(naturalH - 1, parseInt(e.target.value) || 0));
                          setSingleFrameBox(prev => ({ ...prev, y: val }));
                        }}
                        className="w-full h-7 px-1.5 bg-slate-950 border border-white/10 rounded font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-mono block">W</span>
                      <input
                        type="number"
                        min="1"
                        max={naturalW}
                        value={singleFrameBox.w}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(naturalW, parseInt(e.target.value) || 1));
                          setSingleFrameBox(prev => ({ ...prev, w: val }));
                        }}
                        className="w-full h-7 px-1.5 bg-slate-950 border border-white/10 rounded font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-mono block">H</span>
                      <input
                        type="number"
                        min="1"
                        max={naturalH}
                        value={singleFrameBox.h}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(naturalH, parseInt(e.target.value) || 1));
                          setSingleFrameBox(prev => ({ ...prev, h: val }));
                        }}
                        className="w-full h-7 px-1.5 bg-slate-950 border border-white/10 rounded font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick Presets for Single Box */}
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 block mb-1">
                    Cỡ nhanh phổ biến:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {[16, 24, 32, 48, 64, 96].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => handleSetPresetSize(sz)}
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-colors ${
                          singleFrameBox.w === sz && singleFrameBox.h === sz
                            ? 'bg-cyan-600 text-white border-cyan-400 font-bold'
                            : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-white/10'
                        }`}
                      >
                        {sz}×{sz}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Import Destination Target (Append vs New Project) */}
                <div className="border-t border-white/10 pt-2.5 flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                    Đích Đến Của Frame
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSingleFrameDest('append')}
                      className={`p-2 rounded-lg border text-left flex flex-col gap-0.5 transition-all ${
                        singleFrameDest === 'append'
                          ? 'bg-emerald-600/20 border-emerald-500/50 text-slate-100'
                          : 'bg-slate-950 border-white/10 text-slate-400 hover:border-white/20'
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-200 flex items-center gap-1">
                        <PlusCircle size={13} className="text-emerald-400" />
                        +1 Timeline
                      </span>
                      <span className="text-[9px] text-slate-400">
                        Thêm vào dự án hiện có ({existingFramesCount} frames)
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSingleFrameDest('replace')}
                      className={`p-2 rounded-lg border text-left flex flex-col gap-0.5 transition-all ${
                        singleFrameDest === 'replace'
                          ? 'bg-blue-600/20 border-blue-500/50 text-slate-100'
                          : 'bg-slate-950 border-white/10 text-slate-400 hover:border-white/20'
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-200 flex items-center gap-1">
                        <FolderPlus size={13} className="text-blue-400" />
                        Project Mới
                      </span>
                      <span className="text-[9px] text-slate-400">
                        Đặt làm frame duy nhất & kích thước mới
                      </span>
                    </button>
                  </div>
                </div>

                {/* Single Frame Target Resolution */}
                <div className="border-t border-white/10 pt-2 flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                    Kích Thước Khung Canvas
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setSingleFrameResolution('native')}
                      className={`h-7 px-2 rounded font-semibold border text-left transition-all ${
                        singleFrameResolution === 'native'
                          ? 'bg-cyan-600/25 border-cyan-500/50 text-cyan-200'
                          : 'bg-slate-950 border-white/10 text-slate-400'
                      }`}
                    >
                      Gốc: {singleFrameBox.w}×{singleFrameBox.h} px
                    </button>
                    <button
                      type="button"
                      onClick={() => setSingleFrameResolution('studio')}
                      className={`h-7 px-2 rounded font-semibold border text-left transition-all ${
                        singleFrameResolution === 'studio'
                          ? 'bg-cyan-600/25 border-cyan-500/50 text-cyan-200'
                          : 'bg-slate-950 border-white/10 text-slate-400'
                      }`}
                    >
                      Studio: {currentStudioResolution.w}×{currentStudioResolution.h} px
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* =================== GRID SLICING CONTROLS =================== */
              <div className="flex flex-col gap-3.5">
                {/* Selected Cell Banner in Grid mode */}
                {selectedGridCell && (
                  <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-500/40 flex items-center justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                        <Sparkles size={13} />
                        Đã chọn Frame #{selectedGridCell.idx}
                      </span>
                      <span className="text-[10px] font-mono text-slate-300">
                        {selectedGridCell.w} × {selectedGridCell.h} px (Cột {selectedGridCell.col + 1}, Dòng {selectedGridCell.row + 1})
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleImportSpecificGridCell(selectedGridCell)}
                        className="h-6 px-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] transition-colors whitespace-nowrap"
                      >
                        ⚡ Import Frame Này
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyGridCellToSingle(selectedGridCell)}
                        className="h-6 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] transition-colors whitespace-nowrap"
                        title="Chuyển sang chế độ kéo chỉnh tự do cho frame này"
                      >
                        <Crop size={11} />
                      </button>
                    </div>
                  </div>
                )}

                {/* Slicing Mode Switcher */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                    Slicing Mode
                  </label>
                  <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded-lg border border-white/10 text-xs">
                    <button
                      type="button"
                      onClick={() => setMode('count')}
                      className={`h-7 rounded font-semibold transition-all ${
                        mode === 'count'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      By Cols & Rows
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('size')}
                      className={`h-7 rounded font-semibold transition-all ${
                        mode === 'size'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      By Cell Size (px)
                    </button>
                  </div>
                </div>

                {/* Inputs based on Mode */}
                {mode === 'count' ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Columns
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="64"
                        value={cols}
                        onChange={(e) => handleColsChange(parseInt(e.target.value) || 1)}
                        className="w-full h-8 px-2.5 bg-slate-950 border border-white/10 rounded font-mono text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Rows
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="64"
                        value={rows}
                        onChange={(e) => handleRowsChange(parseInt(e.target.value) || 1)}
                        className="w-full h-8 px-2.5 bg-slate-950 border border-white/10 rounded font-mono text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Cell Width W (px)
                      </label>
                      <input
                        type="number"
                        min="4"
                        max={naturalW}
                        value={cellW}
                        onChange={(e) => handleCellWChange(parseInt(e.target.value) || 16)}
                        className="w-full h-8 px-2.5 bg-slate-950 border border-white/10 rounded font-mono text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Cell Height H (px)
                      </label>
                      <input
                        type="number"
                        min="4"
                        max={naturalH}
                        value={cellH}
                        onChange={(e) => handleCellHChange(parseInt(e.target.value) || 16)}
                        className="w-full h-8 px-2.5 bg-slate-950 border border-white/10 rounded font-mono text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Target Resolution Options */}
                <div className="flex flex-col gap-1.5 border-t border-white/10 pt-2.5">
                  <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                    Target Studio Resolution
                  </label>
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setResolutionMode('native')}
                      className={`px-2.5 py-2 rounded-lg border text-left flex items-center justify-between transition-all ${
                        resolutionMode === 'native'
                          ? 'bg-blue-600/20 border-blue-500/50 text-slate-100'
                          : 'bg-slate-950 border-white/10 text-slate-400 hover:border-white/20'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-slate-200">
                          Keep Native Resolution
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Canvas adjusts to frame size ({mode === 'count' ? Math.floor(naturalW / cols) : cellW}×{mode === 'count' ? Math.floor(naturalH / rows) : cellH} px)
                        </span>
                      </div>
                      {resolutionMode === 'native' && <Check size={14} className="text-blue-400" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setResolutionMode('studio')}
                      className={`px-2.5 py-2 rounded-lg border text-left flex items-center justify-between transition-all ${
                        resolutionMode === 'studio'
                          ? 'bg-blue-600/20 border-blue-500/50 text-slate-100'
                          : 'bg-slate-950 border-white/10 text-slate-400 hover:border-white/20'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-slate-200">
                          Fit to Current Studio Canvas
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Resample cleanly into {currentStudioResolution.w}×{currentStudioResolution.h} px
                        </span>
                      </div>
                      {resolutionMode === 'studio' && <Check size={14} className="text-blue-400" />}
                    </button>
                  </div>
                </div>

                {/* Slicing Checkboxes */}
                <div className="flex flex-col gap-2 border-t border-white/10 pt-2.5">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={skipEmpty}
                      onChange={(e) => setSkipEmpty(e.target.checked)}
                      className="rounded border-white/20 text-blue-600 focus:ring-0 bg-slate-950"
                    />
                    <span>Skip empty transparent cells</span>
                  </label>
                </div>
              </div>
            )}

            {/* Asset Name (Shared) */}
            <div className="border-t border-white/10 pt-2.5 mt-auto">
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Asset Name
              </label>
              <input
                type="text"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Asset name..."
                className="w-full h-8 px-2.5 bg-slate-950 border border-white/10 rounded text-xs text-slate-100 focus:border-blue-500 focus:outline-none font-mono"
              />
            </div>
          </div>
        </div>

        {/* 3. Footer */}
        <div className="modal-footer h-14 px-4 border-t border-white/10 flex items-center justify-between bg-slate-900/80 flex-shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Ready:</span>
            {importScope === 'single' ? (
              <span className="font-mono font-bold text-cyan-400 bg-cyan-950/60 border border-cyan-500/30 px-2 py-0.5 rounded">
                1 Frame ({singleFrameBox.w} × {singleFrameBox.h} px) → {singleFrameDest === 'append' ? '+1 Timeline' : 'Project Mới'}
              </span>
            ) : (
              <span className="font-mono font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded">
                {totalGridCells} potential frames
              </span>
            )}
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              (Press Enter to import)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary btn-sm px-3"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExecuteImport}
              className={`btn btn-sm px-4 font-bold shadow-lg flex items-center gap-1.5 transition-all ${
                importScope === 'single'
                  ? 'btn-primary bg-cyan-600 hover:bg-cyan-500 border-cyan-400 shadow-cyan-500/25 text-white'
                  : 'btn-primary shadow-blue-500/25'
              }`}
            >
              {importScope === 'single' ? <Crop size={14} /> : <Check size={14} />}
              <span>{importScope === 'single' ? 'Import 1 Frame Này' : 'Import All Frames'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
