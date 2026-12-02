import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Play, Pause, RefreshCw, ZoomIn, ZoomOut } from 'lucide-react';

const TOTAL_FRAMES = 122;
const DEFAULT_FPS = 24;

const getFrameSrc = (index: number): string => {
  const padded = String(index + 1).padStart(3, '0');
  return `/bike-frames/ezgif-frame-${padded}.jpg`;
};

interface BikeShowroomProps {
  bikeName?: string;
  className?: string;
}

export const BikeShowroom: React.FC<BikeShowroomProps> = ({
  bikeName = 'Motorcycle',
  className = '',
}) => {
  const [frameIndex, setFrameIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [loadedCount, setLoadedCount] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<(HTMLImageElement | null)[]>(new Array(TOTAL_FRAMES).fill(null));
  const dragStartXRef = useRef(0);
  const dragStartFrameRef = useRef(0);
  const wasPlayingBeforeDragRef = useRef(false);

  const drawFrame = useCallback((idx: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = imagesRef.current[idx];
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const targetW = Math.max(1, Math.floor(rect.width * dpr));
    const targetH = Math.max(1, Math.floor(rect.height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Cover-fit for 2022x1080 widescreen frames so there are no letterbox bars
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canvasAspect = canvas.width / canvas.height;

    let drawW: number;
    let drawH: number;
    if (imgAspect > canvasAspect) {
      drawH = canvas.height;
      drawW = canvas.height * imgAspect;
    } else {
      drawW = canvas.width;
      drawH = canvas.width / imgAspect;
    }

    const x = (canvas.width - drawW) / 2;
    const y = (canvas.height - drawH) / 2;
    ctx.drawImage(img, x, y, drawW, drawH);
  }, []);

  // Preload all 122 frames into memory for zero-flicker playback & scrubbing
  useEffect(() => {
    let cancelled = false;
    let count = 0;

    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image();
      img.src = getFrameSrc(i);
      img.onload = () => {
        if (cancelled) return;
        imagesRef.current[i] = img;
        count += 1;
        setLoadedCount(count);
        if (i === 0 && canvasRef.current) {
          drawFrame(0);
        }
      };
    }

    return () => {
      cancelled = true;
    };
  }, [drawFrame]);

  useEffect(() => {
    drawFrame(frameIndex);
  }, [frameIndex, drawFrame]);

  useEffect(() => {
    const onResize = () => drawFrame(frameIndex);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [frameIndex, drawFrame]);

  // Animated video loop
  useEffect(() => {
    if (!isPlaying || isDragging) return;

    let rafId: number;
    let lastTime = performance.now();
    const frameInterval = 1000 / DEFAULT_FPS;

    const tick = (now: number) => {
      if (now - lastTime >= frameInterval) {
        lastTime = now - ((now - lastTime) % frameInterval);
        setFrameIndex((prev) => (prev + 1) % TOTAL_FRAMES);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isDragging]);

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    dragStartXRef.current = e.clientX;
    dragStartFrameRef.current = frameIndex;
    wasPlayingBeforeDragRef.current = isPlaying;
    setIsPlaying(false);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const deltaX = e.clientX - dragStartXRef.current;
    const frameDelta = Math.round(deltaX / 4);
    const next = ((dragStartFrameRef.current + frameDelta) % TOTAL_FRAMES + TOTAL_FRAMES) % TOTAL_FRAMES;
    setFrameIndex(next);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (wasPlayingBeforeDragRef.current) {
      setIsPlaying(true);
    }
  };

  const resetView = () => {
    setZoom(1);
    setFrameIndex(0);
    setIsPlaying(true);
  };

  const loadPercent = Math.round((loadedCount / TOTAL_FRAMES) * 100);
  const progressPercent = Math.round(((frameIndex + 1) / TOTAL_FRAMES) * 100);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl bg-[#0B0D11] border border-border select-none group ${className}`}>
      {/* Top-left studio status pill */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 z-20 flex items-center gap-2 px-2.5 py-1 rounded-full bg-bg-primary/75 backdrop-blur-md border border-border/70">
        <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-accent-primary animate-pulse' : 'bg-text-secondary'}`} />
        <span className="text-[11px] font-medium tracking-wider uppercase text-text-primary">
          360° Studio
        </span>
      </div>

      {/* Interactive Frame Canvas (matches 2022x1080 widescreen ratio cleanly) */}
      <div
        className={`relative w-full aspect-[16/9] overflow-hidden flex items-center justify-center touch-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <canvas
          ref={canvasRef}
          aria-label={`${bikeName} animated showcase`}
          className="w-full h-full transition-transform duration-200 ease-out"
          style={{ transform: `scale(${zoom})` }}
        />

        {/* Subtle radial & bottom vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at center, transparent 58%, rgba(11,13,17,0.55) 100%), linear-gradient(to top, rgba(11,13,17,0.8) 0%, transparent 28%)',
          }}
        />

        {/* Preload progress pill while buffering */}
        {loadedCount < TOTAL_FRAMES && (
          <div className="pointer-events-none absolute top-3.5 right-3.5 z-20 bg-bg-panel/85 backdrop-blur-md border border-border px-3 py-1 rounded-full text-[11px] text-text-secondary flex items-center gap-2">
            <span className="w-3 h-3 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
            Buffering {loadPercent}%
          </div>
        )}
      </div>

      {/* Bottom floating control dock */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-3">
        {/* Scrubbar + Hint */}
        <div className="flex items-center gap-2.5 flex-1 max-w-xs bg-bg-primary/75 backdrop-blur-md border border-border/70 rounded-xl px-3 py-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((v) => !v)}
            className="text-accent-primary hover:text-text-primary transition-colors flex-shrink-0"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <input
            type="range"
            min={0}
            max={TOTAL_FRAMES - 1}
            value={frameIndex}
            onChange={(e) => {
              setIsPlaying(false);
              setFrameIndex(Number(e.target.value));
            }}
            aria-label="Scrub motorcycle rotation"
            className="w-full h-1 bg-bg-elevated rounded-lg appearance-none cursor-pointer accent-accent-primary p-0 border-0"
          />
          <span className="text-[10px] font-mono text-text-secondary tabular-nums flex-shrink-0">
            {progressPercent}%
          </span>
        </div>

        {/* Zoom & Reset */}
        <div className="flex items-center gap-1 bg-bg-primary/75 backdrop-blur-md border border-border/70 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.2).toFixed(1)))}
            className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors"
            title="Zoom in"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, +(z - 0.2).toFixed(1)))}
            className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors"
            title="Zoom out"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="p-1.5 rounded-lg text-text-secondary hover:text-accent-primary hover:bg-bg-elevated transition-colors"
            title="Reset view"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
