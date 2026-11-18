import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Home,
  Sparkles,
  Cylinder,
  Wrench,
  SlidersHorizontal,
  Settings,
  LogOut,
  Sun,
  Moon,
  Laptop,
  Check,
  Flame,
  Database,
  Activity
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ActiveView, ThemeMode } from '../types';

interface ProfileDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  anchorRect: DOMRect | null;
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
}

export function ProfileDropdown({
  isOpen,
  onClose,
  anchorRect,
  activeView,
  onNavigate
}: ProfileDropdownProps) {
  const { user, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !anchorRect) return null;

  // Calculate position: right-aligned with avatar, beneath header
  const top = anchorRect.bottom + 8;
  const right = Math.max(12, window.innerWidth - anchorRect.right);

  const menuItems: { id: ActiveView; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'insights', label: 'Smart Fuel Insights', icon: <Sparkles className="w-5 h-5 text-amber-500" /> },
    { id: 'lighters', label: 'Lighters', icon: <Flame className="w-5 h-5 text-amber-500" /> },
    { id: 'bottles', label: 'Bottles', icon: <Cylinder className="w-5 h-5" /> },
    { id: 'service', label: 'Service & parts', icon: <Wrench className="w-5 h-5" /> },
    { id: 'layout', label: 'Customize layout', icon: <SlidersHorizontal className="w-5 h-5" /> },
    { id: 'backup', label: 'Backup & Restore', icon: <Database className="w-5 h-5 text-amber-500" /> },
    { id: 'diagnostics', label: 'Diagnostics', icon: <Activity className="w-5 h-5 text-indigo-500" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
  ];

  return createPortal(
    <div className="fixed inset-0 z-50 pointer-events-none">
      {/* Invisible backdrop for capture */}
      <div className="absolute inset-0 pointer-events-auto bg-black/10 dark:bg-black/20" onClick={onClose} />

      <div
        ref={menuRef}
        style={{
          top: `${top}px`,
          right: `${right}px`,
          maxHeight: 'calc(100vh - 80px - var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))'
        }}
        className="pointer-events-auto fixed w-72 rounded-[24px] bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/30 shadow-2xl py-2 overflow-y-auto animate-in fade-in zoom-in-95 duration-150 origin-top-right z-50"
      >
        {/* User Identity Header */}
        <div className="px-4 py-3 border-b border-[var(--md-sys-color-outline-variant)]/20 flex items-center gap-3">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'User'}
              className="w-10 h-10 rounded-full border border-[var(--md-sys-color-primary)]/40 object-cover shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-bold flex items-center justify-center shrink-0">
              {(user?.displayName || user?.email || 'Z')[0].toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
              {user?.displayName || 'Zippo Owner'}
            </p>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
              {user?.email || 'Logged in'}
            </p>
          </div>
        </div>

        {/* Theme Switcher Bar (Material 3 Segmented Button) */}
        <div className="px-3 py-2 border-b border-[var(--md-sys-color-outline-variant)]/20">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1.5 px-1">
            <span>Theme</span>
            <span className="capitalize text-[var(--md-sys-color-primary)] font-bold text-[11px]">{theme}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 bg-[var(--md-sys-color-surface-container-highest)] p-1 rounded-full border border-[var(--md-sys-color-outline-variant)]/25">
            {(
              [
                { mode: 'light', label: 'Light', icon: <Sun className="w-3.5 h-3.5" /> },
                { mode: 'dark', label: 'Dark', icon: <Moon className="w-3.5 h-3.5" /> },
                { mode: 'system', label: 'Auto', icon: <Laptop className="w-3.5 h-3.5" /> }
              ] as const
            ).map((item) => (
              <button
                key={item.mode}
                type="button"
                onClick={() => setTheme(item.mode as ThemeMode)}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                  theme === item.mode
                    ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] shadow-xs'
                    : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Navigation Items (minimum 48px height touch targets) */}
        <div className="py-1">
          {menuItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-4 h-12 text-sm font-medium transition-colors text-left ${
                  isActive
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={isActive ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400 dark:text-slate-500'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </div>
                {isActive && <Check className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
              </button>
            );
          })}
        </div>

        {/* Sign Out Item */}
        <div className="pt-1 mt-1 border-t border-slate-100 dark:border-slate-800/80">
          <button
            type="button"
            onClick={async () => {
              onClose();
              await signOut();
            }}
            className="w-full flex items-center gap-3 px-4 h-12 text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors text-left"
          >
            <LogOut className="w-5 h-5 text-rose-500" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
