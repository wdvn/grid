import React, { useRef, useEffect } from 'react';
import { TrackToolbar } from './TrackToolbar';
import { FrameCard } from './FrameCard';
import { EmptyFramesState } from './EmptyFramesState';

/**
 * Right panel of Godot SpriteFrames: Header toolbar and horizontal frame cards track.
 */
export function FramesTrack({
  imageElement,
  sheetMap,
  frames = [],
  activeAnimation,
  activeFrames = [],
  selectedFrameId,
  selectedFrameIds = [],
  activeSheetId,
  selectedIndexInAnimation,
  isPreviewPlaying,
  previewFrameIdx,
  onTogglePlay,
  onSelectFrame,
  onUpdateAnimation,
  onApplySelectedFrames,
  onAddSelectedFrames,
  onAddSelectedFrame,
  onAddSheetFrames,
  onRemoveFrameFromAnimation,
  onReorderAnimationFrames,
  onEditInCreator
}) {
  const scrollRef = useRef(null);

  // Sliced frames belonging to the current active sheet
  const currentSheetFrames = activeSheetId ? frames.filter(f => f.sheetId === activeSheetId) : frames;
  const currentSheetName = sheetMap?.get(activeSheetId)?.name || '';

  // Auto-scroll timeline to active/selected frame
  useEffect(() => {
    if (selectedFrameId && scrollRef.current) {
      const activeEl = scrollRef.current.querySelector(`[data-frame-id="${selectedFrameId}"]`);
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [selectedFrameId]);

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-900/40">
      {/* Track Header Toolbar */}
      <TrackToolbar
        activeAnimation={activeAnimation}
        activeFramesCount={activeFrames.length}
        hasSlicedFrames={frames.length > 0}
        selectedFrameId={selectedFrameId}
        selectedFrameIds={selectedFrameIds}
        sheetFramesCount={currentSheetFrames.length}
        activeSheetName={currentSheetName}
        selectedIndexInAnimation={selectedIndexInAnimation}
        isPreviewPlaying={isPreviewPlaying}
        onTogglePlay={onTogglePlay}
        onUpdateFps={(fps) => {
          if (activeAnimation) onUpdateAnimation?.(activeAnimation.id, { fps });
        }}
        onUpdateLoop={(loop) => {
          if (activeAnimation) onUpdateAnimation?.(activeAnimation.id, { loop });
        }}
        onApplySelectedFrames={() => {
          if (activeAnimation) {
            onApplySelectedFrames?.(activeAnimation.id);
          }
        }}
        onAddSelectedFrames={() => {
          if (activeAnimation) {
            onAddSelectedFrames?.(activeAnimation.id);
          }
        }}
        onAddSelectedFrame={() => {
          if (activeAnimation && selectedFrameId) {
            onAddSelectedFrames?.(activeAnimation.id);
          }
        }}
        onAddSheetFrames={() => {
          if (activeAnimation && currentSheetFrames.length > 0) {
            onAddSheetFrames?.(activeAnimation.id, activeSheetId);
          }
        }}
        onAddAllFrames={() => {
          if (activeAnimation && frames.length > 0) {
            const newIds = [...activeAnimation.frameIds, ...frames.map((f) => f.id)];
            onUpdateAnimation?.(activeAnimation.id, { frameIds: newIds });
          }
        }}
        onReorderLeft={() => {
          if (activeAnimation && selectedIndexInAnimation > 0) {
            onReorderAnimationFrames?.(
              activeAnimation.id,
              selectedIndexInAnimation,
              selectedIndexInAnimation - 1
            );
          }
        }}
        onReorderRight={() => {
          if (
            activeAnimation &&
            selectedIndexInAnimation !== -1 &&
            selectedIndexInAnimation < activeAnimation.frameIds.length - 1
          ) {
            onReorderAnimationFrames?.(
              activeAnimation.id,
              selectedIndexInAnimation,
              selectedIndexInAnimation + 1
            );
          }
        }}
        onRemoveSelectedFrame={() => {
          if (activeAnimation && selectedIndexInAnimation !== -1) {
            onRemoveFrameFromAnimation?.(activeAnimation.id, selectedIndexInAnimation);
          }
        }}
        onClearAllFrames={() => {
          if (activeAnimation && activeAnimation.frameIds.length > 0) {
            onUpdateAnimation?.(activeAnimation.id, { frameIds: [] });
          }
        }}
      />

      {/* Horizontal Frames Carousel Strip */}
      <div
        ref={scrollRef}
        className="flex-1 flex flex-row items-center gap-2.5 overflow-x-auto overflow-y-hidden px-2.5 py-1.5"
        style={{ width: '100%', minHeight: 0 }}
      >
        {activeFrames.map((frame, idx) => {
          const isSelected = frame.id === selectedFrameId;
          const isPlaybackActive = isPreviewPlaying && previewFrameIdx === idx;

          return (
            <FrameCard
              key={`${frame.id}_${idx}`}
              frame={frame}
              idx={idx}
              isSelected={isSelected}
              isPlaybackActive={isPlaybackActive}
              totalFrames={activeFrames.length}
              imageElement={imageElement}
              sheetMap={sheetMap}
              onSelectFrame={onSelectFrame}
              onMoveEarlier={() => {
                if (idx > 0 && activeAnimation) {
                  onReorderAnimationFrames?.(activeAnimation.id, idx, idx - 1);
                }
              }}
              onMoveLater={() => {
                if (idx < activeFrames.length - 1 && activeAnimation) {
                  onReorderAnimationFrames?.(activeAnimation.id, idx, idx + 1);
                }
              }}
              onRemove={() => {
                if (activeAnimation) {
                  onRemoveFrameFromAnimation?.(activeAnimation.id, idx);
                }
              }}
              onEditInCreator={onEditInCreator}
            />
          );
        })}

        {/* Empty State when active animation has no frames */}
        {activeFrames.length === 0 && (
          <EmptyFramesState
            animationName={activeAnimation?.name}
            selectedCount={selectedFrameIds.length}
            hasSelectedFrame={Boolean(selectedFrameId)}
            hasSlicedFrames={frames.length > 0}
            sheetFramesCount={currentSheetFrames.length}
            activeSheetName={currentSheetName}
            onApplySelected={() => {
              if (activeAnimation) {
                onApplySelectedFrames?.(activeAnimation.id);
              }
            }}
            onAddSelected={() => {
              if (activeAnimation) {
                onAddSelectedFrames?.(activeAnimation.id);
              }
            }}
            onAddSheetFrames={() => {
              if (activeAnimation && currentSheetFrames.length > 0) {
                onAddSheetFrames?.(activeAnimation.id, activeSheetId);
              }
            }}
            onAddAll={() => {
              if (activeAnimation && frames.length > 0) {
                onUpdateAnimation?.(activeAnimation.id, {
                  frameIds: frames.map((f) => f.id)
                });
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
