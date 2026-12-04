import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { AiOrbCanvas, type OrbState } from './AiOrbCanvas';

interface FloatingAssistantBubbleProps {
  visible: boolean;
  orbState: OrbState;
  audioLevel: number;
  lowPowerMode: boolean;
  idleDimness?: number;
  onActivate: () => void;
}

const STORAGE_KEY = 'hidayat_floating_bubble_pos_v1';

export function FloatingAssistantBubble({
  visible,
  orbState,
  audioLevel,
  lowPowerMode,
  idleDimness = 0.55,
  onActivate,
}: FloatingAssistantBubbleProps) {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return { x: typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 88) : 24, y: 120 };
  });

  const lastTapRef = useRef(0);
  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Clamp bubble position safely within viewport bounds on resize / orientation change
  useEffect(() => {
    const clampToViewport = () => {
      setPos((prev) => {
        const maxX = Math.max(12, window.innerWidth - 76);
        const maxY = Math.max(76, window.innerHeight - 136);
        return {
          x: Math.min(maxX, Math.max(12, prev.x)),
          y: Math.min(maxY, Math.max(76, prev.y)),
        };
      });
    };
    clampToViewport();
    window.addEventListener('resize', clampToViewport);
    return () => window.removeEventListener('resize', clampToViewport);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
    } catch {
      // Ignore storage errors
    }
  }, [pos]);

  if (!visible) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 6) {
      dragRef.current.moved = true;
    }
    const maxX = Math.max(12, window.innerWidth - 76);
    const maxY = Math.max(76, window.innerHeight - 136);
    setPos({
      x: Math.min(maxX, Math.max(12, dragRef.current.origX + dx)),
      y: Math.min(maxY, Math.max(76, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.dragging) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (!wasMoved) {
      if (orbState === 'listening') {
        onActivate();
        return;
      }
      const now = performance.now();
      if (now - lastTapRef.current <= 550) {
        lastTapRef.current = 0;
        onActivate();
      } else {
        lastTapRef.current = now;
      }
    }
  };

  const isListening = orbState === 'listening';

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{ transform: `translate3d(${pos.x}px, ${pos.y}px, 0)` }}
      aria-label={
        isListening
          ? 'Stop Hidayat AI listening'
          : 'Double-tap Hidayat AI floating orb bubble to wake (drag to move)'
      }
      title="Double-tap to wake · Drag to move"
      className="fixed top-0 left-0 z-50 w-16 h-16 rounded-full touch-none cursor-grab active:cursor-grabbing flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
    >
      <div className="relative w-16 h-16 rounded-full bg-[#070912]/70 backdrop-blur-md border border-indigo-400/30 shadow-[0_0_28px_rgba(79,70,229,0.45)] flex items-center justify-center overflow-hidden">
        <AiOrbCanvas
          variant="bubble"
          orbState={orbState}
          audioLevel={audioLevel}
          lowPowerMode={lowPowerMode}
          idleDimness={idleDimness}
          className="absolute inset-0 w-full h-full"
        />
        <span className="relative z-10 text-blue-100 drop-shadow">
          {isListening ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
        </span>
      </div>
    </button>
  );
}
