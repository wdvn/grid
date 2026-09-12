import React, { useState } from 'react';
import { Layers, Upload, Download, Trash2, Sparkles, ChevronDown, FolderInput, Save, FolderOpen } from 'lucide-react';
import { createSampleSpriteSheet, createFoxSpritePreset } from '../utils/sampleSprites';

export function Header({
  imageSrc,
  sheets = [],
  onFileUpload,
  onLoadSample,
  onLoadCharacterSuite,
  onClear,
  onOpenExportModal,
  onOpenImportAtlasModal,
  frameCount,
  activeModule = 'animator',
  onSelectModule,
  onSaveProject,
  onOpenProject,
  autoSaveStatus = 'saved'
}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const handleSelectSample = (sample) => {
    setIsDropdownOpen(false);
    onLoadSample(sample);
  };

  return (
    <header className="app-header flex items-center justify-between">
      {/* Brand Logo & Name */}
      <div className="brand-logo">
        <div className="flex items-center justify-center w-7 h-7 rounded-md bg-blue-500/20 text-blue-400 border border-blue-500/30 shadow-sm flex-shrink-0">
          <Layers size={16} />
        </div>
        <div className="flex flex-col justify-center leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="brand-text text-sm font-bold tracking-tight">G.R.I.D.</span>
            <span className="brand-badge">PRO</span>
          </div>
          <span className="text-[9px] text-slate-400 font-normal tracking-wide hidden sm:inline">
            Graphics Rendering for Independent Developers
          </span>
        </div>
      </div>

      {/* Center: 3-Module Navigation Switcher */}
      <nav className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-white/10 shadow-inner">
        <button
          onClick={() => onSelectModule?.('creator')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            activeModule === 'creator'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
          title="Creator Module (Asset Generation & Pixel Filters) [Key 1]"
        >
          <span className="text-sm">🎨</span>
          <span>Creator</span>
          <kbd className="text-[9px] py-0 px-1 ml-0.5 text-slate-300">1</kbd>
        </button>

        <button
          onClick={() => onSelectModule?.('animator')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            activeModule === 'animator'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
          title="Animator Module (Multi-Sheet Slicing, Godot Timeline & Mecanim Graph) [Key 2]"
        >
          <span className="text-sm">🎬</span>
          <span>Animator</span>
          <kbd className="text-[9px] py-0 px-1 ml-0.5 text-slate-300">2</kbd>
        </button>

        <button
          onClick={() => onSelectModule?.('scene')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            activeModule === 'scene'
              ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-md shadow-purple-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
          title="Scene 3D Module (3D Demo Sandbox with WASD & Follow Camera) [Key 3]"
        >
          <span className="text-sm">🎮</span>
          <span>Scene 3D</span>
          <kbd className="text-[9px] py-0 px-1 ml-0.5 text-slate-300">3</kbd>
        </button>
      </nav>

      {/* Action Buttons Toolbar */}
      <div className="flex items-center gap-1.5">
        {/* Sample Sprites Dropdown */}
        <div className="dropdown" onMouseLeave={() => setIsDropdownOpen(false)}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="btn btn-secondary text-xs flex items-center gap-1.5"
            title="Choose from demo sprite sheets"
          >
            <Sparkles size={14} className="text-amber-400" />
            <span>Sample Sprites</span>
            <ChevronDown size={13} className="text-slate-400 ml-0.5" />
          </button>

          <div
            className={`dropdown-menu ${isDropdownOpen ? 'block' : ''}`}
            style={{ minWidth: '280px', display: isDropdownOpen ? 'block' : undefined }}
          >
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1 mb-1 border-b border-white/5">
              Character Suites & Sprites:
            </div>

            {/* Full Fox Character Suite (4 Sheets: Run, Idle, Hurt, Walk) */}
            <button
              onClick={() => {
                setIsDropdownOpen(false);
                onLoadCharacterSuite?.();
              }}
              className="dropdown-item bg-amber-500/10 border-b border-white/10"
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">✨</span>
                <div className="flex flex-col">
                  <span className="text-amber-300 font-bold flex items-center gap-1.5">
                    Full Character Suite <span className="text-[9px] bg-amber-500/30 text-amber-200 px-1 py-0.5 rounded">4 Sheets</span>
                  </span>
                  <span className="text-[10px] text-slate-400">Run + Idle + Hurt + Walk (Complete Flow)</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold bg-slate-800 px-1.5 py-0.5 rounded">
                72f
              </span>
            </button>

            {/* Fox Run - Primary requested asset */}
            <button
              onClick={() => handleSelectSample(createFoxSpritePreset('fox_run'))}
              className="dropdown-item"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">🦊</span>
                <div className="flex flex-col">
                  <span className="text-amber-300 font-bold">Fox Run</span>
                  <span className="text-[10px] text-slate-400">assets/Fox_Run.png (4 directions)</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                192×128 (24f)
              </span>
            </button>

            {/* Fox Walk */}
            <button
              onClick={() => handleSelectSample(createFoxSpritePreset('fox_walk'))}
              className="dropdown-item"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">🦊</span>
                <div className="flex flex-col">
                  <span className="text-slate-200 font-medium">Fox Walk</span>
                  <span className="text-[10px] text-slate-400">assets/Fox_walk.png (4 directions)</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                192×128 (24f)
              </span>
            </button>

            {/* Fox Idle */}
            <button
              onClick={() => handleSelectSample(createFoxSpritePreset('fox_idle'))}
              className="dropdown-item"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">🦊</span>
                <div className="flex flex-col">
                  <span className="text-slate-200 font-medium">Fox Idle</span>
                  <span className="text-[10px] text-slate-400">assets/Fox_Idle.png (4 directions)</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                128×128 (16f)
              </span>
            </button>

            <div className="h-px bg-white/10 my-1" />

            {/* Cosmo Colonist (Modular 5-Layer HD Character) */}
            <button
              onClick={() => handleSelectSample(createSampleSpriteSheet('cosmo_colonist'))}
              className="dropdown-item"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">🧑‍🚀</span>
                <div className="flex flex-col">
                  <span className="text-slate-200 font-medium">Cosmo Colonist</span>
                  <span className="text-[10px] text-emerald-400 font-semibold">Modular HD Puppet (4 Actions)</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                384×96 (4f)
              </span>
            </button>

            {/* Pixel Hero */}
            <button
              onClick={() => handleSelectSample(createSampleSpriteSheet('pixel_hero'))}
              className="dropdown-item"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">⚔️</span>
                <div className="flex flex-col">
                  <span className="text-slate-200 font-medium">Pixel Hero Run</span>
                  <span className="text-[10px] text-slate-400">Procedural Canvas Hero</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                192×32 (6f)
              </span>
            </button>

            {/* Spinning Coin */}
            <button
              onClick={() => handleSelectSample(createSampleSpriteSheet('coin_spin'))}
              className="dropdown-item"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">🪙</span>
                <div className="flex flex-col">
                  <span className="text-slate-200 font-medium">Spinning Coin</span>
                  <span className="text-[10px] text-slate-400">Gold Coin 360 Spin</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                256×32 (8f)
              </span>
            </button>

            {/* Duck Sheet from Downloads */}
            <button
              onClick={() => handleSelectSample({
                dataUrl: '/download_test_1.png',
                name: 'Duck Sprite Sheet',
                defaultWidth: 344,
                defaultHeight: 1536,
                count: 8
              })}
              className="dropdown-item"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">🦆</span>
                <div className="flex flex-col">
                  <span className="text-slate-200 font-medium">Duck Sprite</span>
                  <span className="text-[10px] text-slate-400">Large Vertical Sheet</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                Downloads #1
              </span>
            </button>
          </div>
        </div>

        {/* Upload File Input - Custom styled button hiding native input */}
        <label className="btn btn-secondary text-xs cursor-pointer">
          <Upload size={14} className="text-blue-400" />
          <span>Upload Image</span>
          <input
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.[0]) {
                onFileUpload(e.target.files[0]);
                e.target.value = ''; // Reset to allow re-uploading same file
              }
            }}
          />
        </label>

        {/* Open .grid Project */}
        <label
          className="btn btn-secondary text-xs cursor-pointer border-purple-500/30 text-purple-300 hover:border-purple-500/60 hover:text-purple-200"
          title="Open .grid or .grid.json project file"
        >
          <FolderOpen size={14} className="text-purple-400" />
          <span>Open .grid</span>
          <input
            type="file"
            accept=".grid,.json,.grid.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.[0]) {
                onOpenProject?.(e.target.files[0]);
                e.target.value = '';
              }
            }}
          />
        </label>

        {/* Save .grid Project */}
        <button
          onClick={onSaveProject}
          className="btn btn-secondary text-xs flex items-center gap-1.5 border-purple-500/30 text-purple-300 hover:border-purple-500/60 hover:text-purple-200"
          title="Save entire 3-module studio workspace as a unified .grid.json file"
        >
          <Save size={14} className="text-purple-400" />
          <span>Save .grid</span>
          {autoSaveStatus === 'saved' && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse ml-0.5" title="Auto-saved to browser storage" />
          )}
          {autoSaveStatus === 'saving' && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping ml-0.5" title="Saving auto-save snapshot..." />
          )}
        </button>

        {/* Import Atlas Button */}
        <button
          onClick={onOpenImportAtlasModal}
          className="btn btn-secondary text-xs flex items-center gap-1.5 border-emerald-500/30 text-emerald-300 hover:text-emerald-200 hover:border-emerald-500/60"
          title="Import Sprite Sheet Atlas (JSON, TexturePacker, Phaser, Aseprite)"
        >
          <FolderInput size={14} className="text-emerald-400" />
          <span>Import Atlas</span>
        </button>

        {imageSrc && (
          <>
            {/* Clear All Frames / Image */}
            <button
              onClick={onClear}
              className="btn btn-danger text-xs"
              title="Clear entire workspace"
            >
              <Trash2 size={13} />
              <span>Clear</span>
            </button>

            <div className="h-4 w-px bg-white/10 mx-0.5" />

            {/* Export Modal Trigger */}
            <button
              onClick={onOpenExportModal}
              className="btn btn-accent text-xs"
              title="Export frames or JSON atlas"
            >
              <Download size={14} />
              <span>Export Atlas ({sheets.length > 1 ? `${sheets.length} Sheets, ` : ''}{frameCount})</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
