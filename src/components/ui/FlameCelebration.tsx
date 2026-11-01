import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Check } from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';

interface FlameCelebrationProps {
  isOpen: boolean;
  onComplete: () => void;
  message?: string;
  subMessage?: string;
}

export const FlameCelebration: React.FC<FlameCelebrationProps> = ({
  isOpen,
  onComplete,
  message = 'Refill Logged!',
  subMessage
}) => {
  useEffect(() => {
    if (isOpen) {
      triggerHaptic('success');
      const timer = setTimeout(() => {
        onComplete();
      }, 1900);
      return () => clearTimeout(timer);
    }
  }, [isOpen, onComplete]);

  // Particle positions for sparks
  const particles = [
    { x: -35, y: -45, scale: 0.8, color: '#f59e0b', delay: 0.1 },
    { x: 38, y: -40, scale: 0.9, color: '#f97316', delay: 0.15 },
    { x: -45, y: 15, scale: 0.7, color: '#ef4444', delay: 0.2 },
    { x: 48, y: 20, scale: 0.75, color: '#fbbf24', delay: 0.18 },
    { x: -20, y: -60, scale: 0.6, color: '#ea580c', delay: 0.22 },
    { x: 22, y: -65, scale: 0.65, color: '#f59e0b', delay: 0.25 },
    { x: 0, y: -70, scale: 0.85, color: '#fb923c', delay: 0.12 }
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4">
          {/* Subtle backdrop pulse */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.35 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]"
          />

          {/* Central Flame + Check Badge */}
          <motion.div
            initial={{ scale: 0.4, opacity: 0, y: 25 }}
            animate={{
              scale: [0.4, 1.12, 1],
              opacity: 1,
              y: 0,
              transition: {
                type: 'spring',
                stiffness: 420,
                damping: 24
              }
            }}
            exit={{
              scale: 0.7,
              opacity: 0,
              y: -20,
              transition: { duration: 0.25 }
            }}
            className="relative flex flex-col items-center bg-slate-900/95 dark:bg-slate-900/95 border border-amber-500/40 rounded-3xl p-6 shadow-2xl shadow-amber-500/20 max-w-xs text-center"
          >
            {/* Soft Ambient Glow */}
            <div className="absolute -inset-4 bg-gradient-to-r from-amber-500/20 to-orange-500/20 blur-xl rounded-full pointer-events-none" />

            {/* Flame Icon Container with Sparks */}
            <div className="relative mb-3 flex items-center justify-center">
              {/* Radiating Spark Particles */}
              {particles.map((p, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                  animate={{
                    opacity: [0, 1, 0],
                    scale: [0, p.scale, 0],
                    x: p.x,
                    y: p.y
                  }}
                  transition={{
                    duration: 0.85,
                    delay: p.delay,
                    ease: 'easeOut'
                  }}
                  className="absolute w-2 h-2 rounded-full"
                  style={{ backgroundColor: p.color, boxShadow: `0 0 8px ${p.color}` }}
                />
              ))}

              {/* Flame Glow Circle */}
              <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-red-600 flex items-center justify-center shadow-lg shadow-orange-500/40">
                <motion.div
                  animate={{
                    scale: [1, 1.15, 1],
                    rotate: [-3, 3, -2, 0]
                  }}
                  transition={{
                    repeat: Infinity,
                    duration: 1.2,
                    ease: 'easeInOut'
                  }}
                >
                  <Flame className="w-9 h-9 text-white drop-shadow-md fill-amber-100" />
                </motion.div>

                {/* Overlaid Animated Checkmark Pill */}
                <motion.div
                  initial={{ scale: 0, rotate: -45 }}
                  animate={{
                    scale: 1,
                    rotate: 0,
                    transition: { delay: 0.22, type: 'spring', stiffness: 500, damping: 20 }
                  }}
                  className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-2 ring-slate-900 shadow-md"
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </motion.div>
              </div>
            </div>

            {/* Success Label */}
            <h3 className="text-lg font-bold text-white tracking-tight">
              {message}
            </h3>
            {subMessage && (
              <p className="text-xs text-amber-300/90 mt-0.5 font-medium">
                {subMessage}
              </p>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
