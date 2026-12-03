import React from 'react';
import { Flame, Sparkles, Cylinder, Wrench, Shield } from 'lucide-react';
import { ActiveView } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { motion } from 'framer-motion';

interface M3NavigationBarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  launchIntroActive?: boolean;
  onLaunchIntroEnd?: () => void;
}

interface NavItem {
  id: ActiveView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Flame },
  { id: 'insights', label: 'Insights', icon: Sparkles },
  { id: 'bottles', label: 'Bottles', icon: Cylinder },
  { id: 'service', label: 'Service', icon: Wrench },
  { id: 'lighters', label: 'Lighters', icon: Shield }
];

export function M3NavigationBar({
  activeView,
  onNavigate,
  launchIntroActive = false,
  onLaunchIntroEnd
}: M3NavigationBarProps) {
  // Hide bottom navigation in layout editing mode
  if (activeView === 'layout') {
    return null;
  }

  const handleSelect = (view: ActiveView) => {
    triggerHaptic('selection');
    onNavigate(view);
  };

  const handleAnimationEnd = (e: React.AnimationEvent<HTMLElement>) => {
    if (e.target === e.currentTarget && e.animationName === 'zippoLaunchSharpenBar') {
      e.currentTarget.classList.remove('zippo-launch-sharpen-bar');
      onLaunchIntroEnd?.();
    }
  };

  return (
    <nav
      aria-label="Material 3 Navigation Bar"
      onAnimationEnd={handleAnimationEnd}
      className={`fixed bottom-0 left-0 right-0 z-40 bg-[var(--md-sys-color-surface-container)] border-t border-[var(--md-sys-color-outline-variant)]/20 shadow-lg select-none safe-pb ${
        launchIntroActive ? 'zippo-launch-sharpen-bar' : ''
      }`}
    >
      <div className="max-w-md mx-auto h-20 px-2 flex items-center justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className="flex-1 flex flex-col items-center justify-center gap-1 py-1 focus:outline-none group relative cursor-pointer"
            >
              {/* M3 Active Pill Indicator */}
              <div className="relative flex items-center justify-center">
                {isActive && (
                  <motion.div
                    layoutId="m3-nav-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    className="absolute inset-0 -mx-3 -my-1 rounded-full bg-[var(--md-sys-color-secondary-container)]"
                  />
                )}
                <div
                  className={`relative z-10 transition-colors duration-200 ${
                    isActive
                      ? 'text-[var(--md-sys-color-on-secondary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>

              {/* M3 Label */}
              <span
                className={`text-[11px] font-semibold tracking-wider transition-colors duration-200 ${
                  isActive
                    ? 'text-[var(--md-sys-color-on-surface)] font-bold'
                    : 'text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
