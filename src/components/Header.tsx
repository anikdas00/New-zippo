import React, { useRef, useState } from 'react';
import { Flame, ChevronDown, CheckCircle2, RefreshCw, WifiOff, Cloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { ProfileDropdown } from './ProfileDropdown';
import { ActiveView } from '../types';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
}

export function Header({ activeView, onNavigate }: HeaderProps) {
  const { user } = useAuth();
  const { syncStatus } = useData();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const avatarButtonRef = useRef<HTMLButtonElement>(null);

  const getAnchorRect = () => {
    return avatarButtonRef.current?.getBoundingClientRect() || null;
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 transition-colors">
      <div className="max-w-md mx-auto px-4 h-16 flex items-center justify-between">
        {/* Brand / Logo */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-left group focus:outline-none"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-500 to-red-500 flex items-center justify-center shadow-md shadow-orange-500/20 group-hover:scale-105 transition-transform">
            <Flame className="w-5 h-5 text-white fill-white" />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
              Zippo Refill
            </h1>
            <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-widest mt-0.5">
              Fuel Tracker
            </p>
          </div>
        </button>

        {/* Right Header Section: Sync Status & Profile Avatar */}
        <div className="flex items-center gap-2">
          {/* Sync Status Badge */}
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80"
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
                  Offline (will sync)
                </span>
              </>
            )}
          </div>

          {/* Profile Avatar Button with Chevron */}
          <button
            ref={avatarButtonRef}
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-label="User profile menu"
            aria-expanded={dropdownOpen}
            className="flex items-center gap-1.5 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-colors"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User Profile'}
                className="w-8 h-8 rounded-full object-cover ring-2 ring-amber-500/40"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white font-bold text-xs flex items-center justify-center ring-2 ring-amber-500/40">
                {(user?.displayName || user?.email || 'Z')[0].toUpperCase()}
              </div>
            )}
            <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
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
