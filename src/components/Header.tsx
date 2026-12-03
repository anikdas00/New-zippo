import React, { useRef, useState } from 'react';
import { Flame, ChevronDown, CheckCircle2, RefreshCw, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { ProfileDropdown } from './ProfileDropdown';
import { ActiveView } from '../types';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  launchIntroActive?: boolean;
  onLaunchIntroEnd?: () => void;
}

export function Header({
  activeView,
  onNavigate,
  launchIntroActive = false,
  onLaunchIntroEnd
}: HeaderProps) {
  const { user } = useAuth();
  const { syncStatus } = useData();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const avatarButtonRef = useRef<HTMLButtonElement>(null);

  const getAnchorRect = () => {
    return avatarButtonRef.current?.getBoundingClientRect() || null;
  };

  const handleAnimationEnd = (e: React.AnimationEvent<HTMLElement>) => {
    if (e.target === e.currentTarget && e.animationName === 'zippoLaunchSharpenBar') {
      e.currentTarget.classList.remove('zippo-launch-sharpen-bar');
      onLaunchIntroEnd?.();
    }
  };

  return (
    <header
      onAnimationEnd={handleAnimationEnd}
      className={`sticky top-0 z-40 w-full safe-pt bg-[var(--md-sys-color-surface)]/95 backdrop-blur-md border-b border-[var(--md-sys-color-outline-variant)]/30 transition-colors ${
        launchIntroActive ? 'zippo-launch-sharpen-bar' : ''
      }`}
    >
      <div className="max-w-md mx-auto px-4 h-16 flex items-center justify-between">
        {/* Brand / Logo (Material 3 Top App Bar Style) */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-left group focus:outline-none cursor-pointer"
        >
          <div className="w-10 h-10 rounded-[14px] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <Flame className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-[var(--md-sys-color-on-surface)] leading-tight">
              Zippo Refill
            </h1>
            <p className="text-[10px] font-bold text-[var(--md-sys-color-primary)] uppercase tracking-wider">
              Fuel Tracker
            </p>
          </div>
        </button>

        {/* Right Header Section: Sync Status & Profile Avatar */}
        <div className="flex items-center gap-2">
          {/* Sync Status Badge (M3 Assist Pill) */}
          <div
            className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)]/30"
            title={
              syncStatus === 'synced'
                ? 'All fuel data synced to Cloud Firestore'
                : syncStatus === 'syncing'
                ? 'Syncing changes to cloud...'
                : 'Offline mode — will sync automatically when back online'
            }
          >
            {syncStatus === 'synced' && (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium hidden sm:inline">
                  Synced
                </span>
              </>
            )}
            {syncStatus === 'syncing' && (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-amber-500 animate-spin" />
                <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium hidden sm:inline">
                  Syncing
                </span>
              </>
            )}
            {syncStatus === 'offline' && (
              <>
                <WifiOff className="w-3.5 h-3.5 text-rose-500" />
                <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium hidden sm:inline">
                  Offline
                </span>
              </>
            )}
          </div>

          {/* Profile Avatar Button with M3 State Layer */}
          <button
            ref={avatarButtonRef}
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-label="User profile menu"
            aria-expanded={dropdownOpen}
            className="flex items-center gap-1.5 p-1 rounded-full hover:bg-[var(--md-sys-color-surface-container-highest)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/50 transition-colors cursor-pointer"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User Profile'}
                className="w-8 h-8 rounded-full object-cover ring-2 ring-[var(--md-sys-color-primary)]/40"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center ring-2 ring-[var(--md-sys-color-primary)]/40">
                {(user?.displayName || user?.email || 'Z')[0].toUpperCase()}
              </div>
            )}
            <ChevronDown className={`w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Portal-rendered Dropdown */}
      <ProfileDropdown
        isOpen={dropdownOpen}
        onClose={() => setDropdownOpen(false)}
        anchorRect={getAnchorRect()}
        activeView={activeView}
        onNavigate={onNavigate}
      />
    </header>
  );
}
