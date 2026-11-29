import React, { useRef, useEffect, useState, useMemo } from 'react';
import { FuelBottle } from '../types';
import { AlertTriangle, Compass, Plus, Settings2, Camera } from 'lucide-react';
import { useData } from '../context/DataContext';
import { formatDateTime } from '../utils/formatters';
import { useAiOfflineStatus } from '../utils/api';

interface GlassFuelBottleProps {
  bottle: FuelBottle | null;
  onOpenNewBottle: () => void;
  onOpenBottlesList?: () => void;
  onCheckFuelLevel?: () => void;
  isDialogOpen?: boolean;
}

export function GlassFuelBottle({
  bottle,
  onOpenNewBottle,
  onOpenBottlesList,
  onCheckFuelLevel,
  isDialogOpen = false
}: GlassFuelBottleProps) {
  const { profile } = useData();
  const aiOffline = useAiOfflineStatus();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const motionSetting = profile?.motionEnabled ?? true;

  // Reduced motion preference
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReducedMotion(mq.matches);
      const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, []);

  const motionActive = motionSetting && !prefersReducedMotion && !isDialogOpen;

  // iOS motion sensor permission state
  const [needsMotionPermission, setNeedsMotionPermission] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      typeof (DeviceOrientationEvent as any)?.requestPermission === 'function' &&
      !permissionGranted
    ) {
      setNeedsMotionPermission(true);
    }
  }, [permissionGranted]);

  const requestMotionPermission = async () => {
    if (typeof (DeviceOrientationEvent as any)?.requestPermission === 'function') {
      try {
        const response = await (DeviceOrientationEvent as any).requestPermission();
        if (response === 'granted') {
          setPermissionGranted(true);
          setNeedsMotionPermission(false);
        }
      } catch (err) {
        console.warn('Motion permission request failed:', err);
      }
    }
  };

  // Dimensions & Fuel levels
  const sizeMl = bottle?.sizeMl || 130;
  const remainingMl = bottle ? Math.max(0, bottle.currentLevelMl) : 0;
  const fillRatio = Math.min(1, Math.max(0, remainingMl / sizeMl));
  const fillPercentage = Math.round(fillRatio * 100);

  // Status colors & tags (low-fuel threshold strictly < 20 ML)
  const isZero = remainingMl <= 0;
  const isRed = !isZero && (remainingMl <= 10 || fillRatio <= 0.10);
  const isLowUnder20 = !isZero && !isRed && remainingMl < 20;
  const isOrange = isLowUnder20 || (fillRatio <= 0.25 && !isRed && !isZero);
  const lowWarningThresholdRatio = Math.max(0.25, Math.min(1, 20 / sizeMl));

  const currency = profile?.currencySymbol || '৳';

  // Format start date e.g. "Started 18 Oct 2026, 9:30 PM"
  const formattedSubtitle = useMemo(() => {
    if (!bottle) return 'No active bottle setup yet';
    const num = bottle.bottleNumber || 1;
    let dateStr = 'Recently';
    if (bottle.startDate) {
      dateStr = formatDateTime(bottle.startDate);
    }
    const price = bottle.price ? `${currency}${bottle.price}` : `${currency}450`;
    return `Bottle #${num} · Started ${dateStr} · Price ${price}`;
  }, [bottle, currency]);

  // Motion physics ref state (tilt, slosh, velocity, spring, bubbles)
  const physicsRef = useRef({
    currentFill: fillRatio,
    targetFill: fillRatio,
    tiltAngle: 0, // radians
    targetTilt: 0,
    sloshOffset: 0,
    sloshVelocity: 0,
    wavePhase: 0,
    bubbles: [] as Array<{ x: number; y: number; r: number; speed: number; opacity: number }>,
    lastMotionTime: 0
  });

  // Update target fill when remaining changes
  useEffect(() => {
    physicsRef.current.targetFill = fillRatio;
  }, [fillRatio]);

  // Orientation & Motion Listeners
  useEffect(() => {
    if (!motionActive) return;

    let smoothedGamma = 0;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      // Gamma is left-to-right tilt in degrees [-90, 90]
      const gamma = e.gamma || 0;
      // Low pass filter
      smoothedGamma = smoothedGamma * 0.8 + gamma * 0.2;
      // Clamp to max ~35 degrees tilt
      const clampedDeg = Math.max(-35, Math.min(35, smoothedGamma));
      physicsRef.current.targetTilt = (clampedDeg * Math.PI) / 180;
    };

    let lastAccel = { x: 0, y: 0, z: 0 };
    const handleMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity || e.acceleration;
      if (!acc) return;
      const dx = (acc.x || 0) - lastAccel.x;
      const dy = (acc.y || 0) - lastAccel.y;
      const deltaMag = Math.sqrt(dx * dx + dy * dy);

      if (deltaMag > 3.0) {
        // Strong shake/motion detected: add slosh impulse and spawn bubbles
        physicsRef.current.sloshVelocity += (dx * 0.4);
        // Spawn bubbles
        if (physicsRef.current.bubbles.length < 15) {
          physicsRef.current.bubbles.push({
            x: 50 + Math.random() * 80,
            y: 180 + Math.random() * 50,
            r: 1.5 + Math.random() * 2.5,
            speed: 0.8 + Math.random() * 1.5,
            opacity: 0.8
          });
        }
      }
      lastAccel = { x: acc.x || 0, y: acc.y || 0, z: acc.z || 0 };
    };

    window.addEventListener('deviceorientation', handleOrientation, { passive: true });
    window.addEventListener('devicemotion', handleMotion, { passive: true });

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [motionActive]);

  // Desktop Mouse / Pointer Drag simulation
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    // Only drag on non-touch or when user drags on the glass bottle
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !dragStartRef.current) return;
    const diffX = e.clientX - dragStartRef.current.x;
    const tilt = Math.max(-0.6, Math.min(0.6, diffX * 0.008));
    physicsRef.current.targetTilt = tilt;
    physicsRef.current.sloshVelocity += (diffX * 0.02);
    dragStartRef.current = { x: e.clientX };
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
    physicsRef.current.targetTilt = 0;
  };

  // Canvas 60 FPS Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let lastTime = performance.now();

    const render = (time: number) => {
      const dt = Math.min(0.05, (time - lastTime) / 1000);
      lastTime = time;

      const p = physicsRef.current;

      // Smooth fill transition
      p.currentFill += (p.targetFill - p.currentFill) * 0.08;

      // Smooth tilt lerp
      p.tiltAngle += (p.targetTilt - p.tiltAngle) * 0.12;

      // Spring physics for slosh wave
      const springK = 32.0;
      const damping = 4.5;
      const accel = -springK * p.sloshOffset - damping * p.sloshVelocity;
      p.sloshVelocity += accel * dt;
      p.sloshOffset += p.sloshVelocity * dt;
      p.wavePhase += dt * 3.5;

      // Clear canvas (fully transparent so page background shows through!)
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const W = canvas.width;
      const H = canvas.height;

      // Bottle Geometry in canvas coordinates (e.g. 240 x 340)
      const bottleLeft = 45;
      const bottleRight = W - 45;
      const bottleTop = 80;
      const bottleBottom = H - 28;
      const innerW = bottleRight - bottleLeft;
      const innerH = bottleBottom - bottleTop;
      const cornerR = 24;

      // Calculate liquid level height
      const currentFillH = innerH * p.currentFill;
      const surfaceY = bottleBottom - currentFillH;

      // Draw Glass Bottle Path (Interior Clipping)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bottleLeft + cornerR, bottleTop);
      ctx.lineTo(bottleRight - cornerR, bottleTop);
      ctx.quadraticCurveTo(bottleRight, bottleTop, bottleRight, bottleTop + cornerR);
      ctx.lineTo(bottleRight, bottleBottom - cornerR);
      ctx.quadraticCurveTo(bottleRight, bottleBottom, bottleRight - cornerR, bottleBottom);
      ctx.lineTo(bottleLeft + cornerR, bottleBottom);
      ctx.quadraticCurveTo(bottleLeft, bottleBottom, bottleLeft, bottleBottom - cornerR);
      ctx.lineTo(bottleLeft, bottleTop + cornerR);
      ctx.quadraticCurveTo(bottleLeft, bottleTop, bottleLeft + cornerR, bottleTop);
      ctx.closePath();
      ctx.clip(); // Clip everything inside the glass bottle interior!

      // 1. Draw Liquid (if not empty)
      if (p.currentFill > 0.005) {
        ctx.save();

        // Liquid color gradient: amber/golden normally, orange < 20 ML (or < 25%), red <= 10%
        let liquidGrad = ctx.createLinearGradient(0, surfaceY, 0, bottleBottom);
        if (p.currentFill <= 0.10) {
          // Red
          liquidGrad.addColorStop(0, 'rgba(239, 68, 68, 0.78)');
          liquidGrad.addColorStop(0.7, 'rgba(220, 38, 38, 0.88)');
          liquidGrad.addColorStop(1, 'rgba(185, 28, 28, 0.94)');
        } else if (p.currentFill <= lowWarningThresholdRatio) {
          // Orange
          liquidGrad.addColorStop(0, 'rgba(249, 115, 22, 0.78)');
          liquidGrad.addColorStop(0.7, 'rgba(234, 88, 12, 0.88)');
          liquidGrad.addColorStop(1, 'rgba(194, 65, 12, 0.94)');
        } else {
          // Amber / Golden translucent
          liquidGrad.addColorStop(0, 'rgba(251, 191, 36, 0.78)');
          liquidGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.86)');
          liquidGrad.addColorStop(1, 'rgba(217, 119, 6, 0.94)');
        }

        // Generate fluid wave surface with tilt
        ctx.beginPath();
        const midX = (bottleLeft + bottleRight) / 2;
        const tiltLift = Math.sin(p.tiltAngle) * (innerW / 2);
        const waveAmp = 2.5 + Math.min(10, Math.abs(p.sloshOffset) * 0.8);

        // Start at bottom left
        ctx.moveTo(bottleLeft - 5, bottleBottom + 5);
        // Up left side to liquid surface
        const leftSurfaceY = surfaceY + tiltLift + Math.sin(p.wavePhase) * waveAmp;
        ctx.lineTo(bottleLeft - 5, leftSurfaceY);

        // Curve across liquid surface
        const rightSurfaceY = surfaceY - tiltLift - Math.sin(p.wavePhase + 1.5) * waveAmp;
        const ctrlX1 = midX - 30;
        const ctrlY1 = surfaceY + Math.cos(p.wavePhase) * waveAmp;
        const ctrlX2 = midX + 30;
        const ctrlY2 = surfaceY - Math.cos(p.wavePhase) * waveAmp;

        ctx.bezierCurveTo(ctrlX1, ctrlY1, ctrlX2, ctrlY2, bottleRight + 5, rightSurfaceY);

        // Down right side to bottom right
        ctx.lineTo(bottleRight + 5, bottleBottom + 5);
        ctx.closePath();

        ctx.fillStyle = liquidGrad;
        ctx.fill();

        // Liquid surface meniscus highlight line
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = p.currentFill <= 0.10 ? 'rgba(254, 202, 202, 0.8)' : 'rgba(254, 240, 138, 0.85)';
        ctx.stroke();

        // Liquid Bubbles on motion
        if (p.bubbles.length > 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
          p.bubbles.forEach((b) => {
            b.y -= b.speed;
            b.opacity -= 0.008;
            if (b.y > surfaceY && b.opacity > 0) {
              ctx.beginPath();
              ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
              ctx.fill();
            }
          });
          p.bubbles = p.bubbles.filter((b) => b.y > surfaceY && b.opacity > 0);
        }

        ctx.restore();
      }

      // 2. Soft internal glass highlight strip (left reflection)
      const leftHighlight = ctx.createLinearGradient(bottleLeft, 0, bottleLeft + 18, 0);
      leftHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
      leftHighlight.addColorStop(0.7, 'rgba(255, 255, 255, 0.1)');
      leftHighlight.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = leftHighlight;
      ctx.fillRect(bottleLeft, bottleTop, 18, innerH);

      // 3. Right edge subtle reflection
      const rightHighlight = ctx.createLinearGradient(bottleRight - 12, 0, bottleRight, 0);
      rightHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
      rightHighlight.addColorStop(1, 'rgba(255, 255, 255, 0.25)');
      ctx.fillStyle = rightHighlight;
      ctx.fillRect(bottleRight - 12, bottleTop, 12, innerH);

      ctx.restore(); // Exit interior clip

      // 4. Draw Glass Bottle Outline (Thin crisp glass border)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bottleLeft + cornerR, bottleTop);
      ctx.lineTo(bottleRight - cornerR, bottleTop);
      ctx.quadraticCurveTo(bottleRight, bottleTop, bottleRight, bottleTop + cornerR);
      ctx.lineTo(bottleRight, bottleBottom - cornerR);
      ctx.quadraticCurveTo(bottleRight, bottleBottom, bottleRight - cornerR, bottleBottom);
      ctx.lineTo(bottleLeft + cornerR, bottleBottom);
      ctx.quadraticCurveTo(bottleLeft, bottleBottom, bottleLeft, bottleBottom - cornerR);
      ctx.lineTo(bottleLeft, bottleTop + cornerR);
      ctx.quadraticCurveTo(bottleLeft, bottleTop, bottleLeft + cornerR, bottleTop);
      ctx.closePath();

      ctx.lineWidth = 2.0;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)'; // subtle glass edge
      ctx.stroke();

      // Outer glass refraction ring
      ctx.lineWidth = 1.0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.stroke();

      // 5. Solid Metal Neck & Cap at top
      const neckW = 54;
      const neckLeft = (W - neckW) / 2;
      const neckTop = bottleTop - 24;

      // Solid Neck (silver brushed metal)
      const neckGrad = ctx.createLinearGradient(neckLeft, 0, neckLeft + neckW, 0);
      neckGrad.addColorStop(0, '#64748b');
      neckGrad.addColorStop(0.3, '#cbd5e1');
      neckGrad.addColorStop(0.7, '#f8fafc');
      neckGrad.addColorStop(1, '#475569');

      ctx.fillStyle = neckGrad;
      ctx.beginPath();
      ctx.roundRect(neckLeft, neckTop, neckW, 26, [4, 4, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Solid Metallic Cap with grooved knurls
      const capW = 46;
      const capLeft = (W - capW) / 2;
      const capTop = neckTop - 26;
      const capGrad = ctx.createLinearGradient(capLeft, 0, capLeft + capW, 0);
      capGrad.addColorStop(0, '#334155');
      capGrad.addColorStop(0.2, '#94a3b8');
      capGrad.addColorStop(0.5, '#e2e8f0');
      capGrad.addColorStop(0.8, '#64748b');
      capGrad.addColorStop(1, '#1e293b');

      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.roundRect(capLeft, capTop, capW, 26, [8, 8, 2, 2]);
      ctx.fill();
      ctx.stroke();

      // Cap ridges
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.4)';
      ctx.lineWidth = 1;
      for (let rx = capLeft + 6; rx < capLeft + capW - 4; rx += 5) {
        ctx.beginPath();
        ctx.moveTo(rx, capTop + 4);
        ctx.lineTo(rx, capTop + 22);
        ctx.stroke();
      }

      // Pour nozzle tip
      ctx.fillStyle = '#dc2626'; // signature red fuel spout tip
      ctx.beginPath();
      ctx.roundRect(capLeft + capW / 2 - 4, capTop - 6, 8, 8, 2);
      ctx.fill();

      ctx.restore();

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [fillRatio, motionActive, lowWarningThresholdRatio]);

  // Scale Tick marks along the side (adapts to bottle size, e.g. 0, 30, 60, 90, 130 ML)
  const ticks = useMemo(() => {
    const steps = [0, 0.25, 0.5, 0.75, 1.0];
    return steps.map((s) => ({
      ratio: s,
      ml: Math.round(s * sizeMl)
    }));
  }, [sizeMl]);

  // Surface marker Y percentage for HTML overlay tag
  const surfaceTopPercent = 100 - fillPercentage;

  return (
    <div className="relative w-full rounded-[28px] p-4 sm:p-5 bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/30 shadow-xs transition-all overflow-hidden">
      {/* Top Action Header */}
      <div className="flex items-center justify-between mb-3 z-10 relative">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]">
            Active Canister
          </span>
          {isZero ? (
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
              Empty (0 ML)
            </span>
          ) : isRed ? (
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 animate-pulse">
              <AlertTriangle className="w-3 h-3" /> Low Fuel (&lt; 20 ML)
            </span>
          ) : isLowUnder20 ? (
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-3 h-3" /> Low Fuel (&lt; 20 ML)
            </span>
          ) : isOrange ? (
            <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
              Low Reserve
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {needsMotionPermission && (
            <button
              type="button"
              onClick={requestMotionPermission}
              className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-2xs hover:brightness-105 active:scale-95 transition-all"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Motion</span>
            </button>
          )}

          {onCheckFuelLevel && profile?.aiEnabled !== false && !aiOffline && (
            <button
              type="button"
              onClick={onCheckFuelLevel}
              title="Compare actual canister with photo via Gemini"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] hover:brightness-95 active:scale-95 transition-all cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">AI Check</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenNewBottle}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/30 hover:bg-[var(--md-sys-color-surface-container-high)] active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <span>New Bottle</span>
          </button>
        </div>
      </div>

      {/* Main Glass Bottle Graphic & Overlays */}
      <div
        className="relative flex items-center justify-center py-2 select-none touch-pan-y"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {/* Transparent Canvas Container */}
        <div className="relative w-60 h-80 flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={240}
            height={320}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            style={{ background: 'transparent' }}
          />

          {/* Scale with tick marks and ML numbers along right side */}
          <div className="absolute right-3 top-[80px] bottom-[28px] w-8 flex flex-col justify-between pointer-events-none text-[10px] font-mono text-slate-400 dark:text-slate-500">
            {ticks
              .slice()
              .reverse()
              .map((t, idx) => (
                <div key={idx} className="flex items-center justify-between w-full">
                  <div className="w-2.5 h-[1.5px] bg-slate-300 dark:bg-slate-700" />
                  <span className="text-[9px] font-bold">{t.ml}</span>
                </div>
              ))}
          </div>

          {/* Marker line with tag on the liquid surface */}
          {!isZero && (
            <div
              style={{
                top: `${80 + (320 - 80 - 28) * (1 - fillRatio)}px`
              }}
              className="absolute left-6 right-10 pointer-events-none transition-all duration-300 flex items-center justify-start -translate-y-1/2"
            >
              <div className="flex items-center gap-1">
                <div className="h-0.5 w-6 bg-amber-500 dark:bg-amber-400 shadow-sm" />
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-amber-500 text-white shadow-xs">
                  ◄ {remainingMl.toFixed(1)} ML
                </span>
              </div>
            </div>
          )}

          {/* Big Center Label: Readable over glass and liquid */}
          <div className="absolute inset-x-0 bottom-12 flex flex-col items-center justify-center pointer-events-none">
            <div className="px-3.5 py-1.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/60 dark:border-slate-700/60 shadow-lg text-center">
              <div className="flex items-baseline justify-center gap-1.5">
                <span className="text-2xl font-black font-mono text-slate-900 dark:text-white tracking-tight">
                  {remainingMl.toFixed(1)} ML
                </span>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  left
                </span>
              </div>
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                <span className="text-amber-600 dark:text-amber-400 font-bold font-mono">
                  {fillPercentage}%
                </span>
                <span>of {sizeMl} ML</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Under the bottle: One Line Info */}
      <div className="mt-2 pt-2.5 border-t border-slate-200/60 dark:border-slate-800/80 text-center">
        <p className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate">
          {formattedSubtitle}
        </p>
      </div>
    </div>
  );
}
