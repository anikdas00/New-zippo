import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { DataProvider, useData } from './context/DataContext';
import { ToastProvider } from './context/ToastContext';
import { Header } from './components/Header';
import { LoginView } from './components/LoginView';
import { HomeView } from './components/views/HomeView';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { WelcomeWizard } from './components/WelcomeWizard';
import { LogRefillModal } from './components/LogRefillModal';
import { FlameCelebration } from './components/ui/FlameCelebration';
import { SkeletonShimmer } from './components/ui/CardMotion';
import { M3NavigationBar } from './components/M3NavigationBar';
import { ActiveView } from './types';
import { Capacitor } from '@capacitor/core';
import { initCapacitorPlatform } from './utils/capacitorInit';
import {
  registerNotificationNavigation,
  setupNotificationListeners,
  scheduleWeeklyServiceReminders,
  consumeInitialNotificationOpenView,
  checkNotificationPermission
} from './utils/notifications';
import { NotificationPermissionModal } from './components/NotificationPermissionModal';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame } from 'lucide-react';
import { consumeLaunchVisualIntro, playZippoStartupSound } from './utils/launchIntro';

// Lazy-load heavier views for instant startup and optimal memory
const SmartInsightsView = lazy(() =>
  import('./components/views/SmartInsightsView').then((m) => ({ default: m.SmartInsightsView }))
);
const BottlesView = lazy(() =>
  import('./components/views/BottlesView').then((m) => ({ default: m.BottlesView }))
);
const ServiceView = lazy(() =>
  import('./components/views/ServiceView').then((m) => ({ default: m.ServiceView }))
);
const SettingsView = lazy(() =>
  import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const LightersView = lazy(() =>
  import('./components/views/LightersView').then((m) => ({ default: m.LightersView }))
);
const BackupRestoreView = lazy(() =>
  import('./components/views/BackupRestoreView').then((m) => ({ default: m.BackupRestoreView }))
);
const DiagnosticsView = lazy(() =>
  import('./components/views/DiagnosticsView').then((m) => ({ default: m.DiagnosticsView }))
);
import { AppLockScreen } from './components/AppLockScreen';
import { initDeepLinkListener, registerLogRefillTrigger } from './utils/deepLinks';

function MainApp() {
  const { user, loading } = useAuth();
  const { profile, bottles, celebration, dismissCelebration } = useData();
  const { effectiveTheme } = useTheme();
  const [activeView, setActiveView] = useState<ActiveView>('home');

  // Welcome wizard for first launch
  const [showWelcome, setShowWelcome] = useState(false);
  const [openLogFromWelcome, setOpenLogFromWelcome] = useState(false);
  const [isShortcutLogRefillOpen, setIsShortcutLogRefillOpen] = useState(false);
  const [notifRationaleModal, setNotifRationaleModal] = useState<{
    isOpen: boolean;
    status: string;
  }>({ isOpen: false, status: 'prompt' });
  const [launchIntroActive, setLaunchIntroActive] = useState(false);

  // Play Zippo click-open sound once on fresh app launch (non-blocking)
  useEffect(() => {
    void playZippoStartupSound();
  }, []);

  // Activate blur-to-clear + flame-glow intro once on fresh launch when home is ready
  useEffect(() => {
    if (loading || !user) return;
    if (consumeLaunchVisualIntro()) {
      setLaunchIntroActive(true);
    }
  }, [loading, user]);

  // Safety fallback timeout (1.5s) in case animationend is skipped (e.g., reduced motion or tab switch)
  useEffect(() => {
    if (!launchIntroActive) return;
    const timer = window.setTimeout(() => {
      setLaunchIntroActive(false);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [launchIntroActive]);

  const handleLaunchIntroEnd = useCallback(() => {
    setLaunchIntroActive(false);
  }, []);

  // Sync native Android status bar, splash screen, and theme
  useEffect(() => {
    initCapacitorPlatform(effectiveTheme === 'dark');
  }, [effectiveTheme]);

  // Set up tapping a notification to navigate to Service & parts view, plus deep link shortcuts
  useEffect(() => {
    registerNotificationNavigation(() => {
      handleNavigate('service');
    });
    const cleanupListeners = setupNotificationListeners({
      onOpen: () => {
        handleNavigate('service');
      }
    });

    consumeInitialNotificationOpenView().then((view) => {
      if (view === 'service') {
        handleNavigate('service');
      }
    });

    registerLogRefillTrigger(() => {
      setIsShortcutLogRefillOpen(true);
    });
    const cleanupDeepLinks = initDeepLinkListener();

    return () => {
      cleanupListeners();
      cleanupDeepLinks();
    };
  }, []);

  // Top the reminder schedule up every time the app opens or resumes
  useEffect(() => {
    if (!profile) return;
    scheduleWeeklyServiceReminders(profile);

    const handleFocus = () => {
      scheduleWeeklyServiceReminders(profile);
    };

    window.addEventListener('focus', handleFocus);

    let cleanupAppListener: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      import('@capacitor/app').then(({ App }) => {
        const listener = App.addListener('appStateChange', (state) => {
          if (state.isActive) {
            scheduleWeeklyServiceReminders(profile);
          }
        });
        cleanupAppListener = () => {
          listener.then((l) => l.remove()).catch(() => {});
        };
      }).catch(() => {});
    }

    return () => {
      window.removeEventListener('focus', handleFocus);
      if (cleanupAppListener) cleanupAppListener();
    };
  }, [profile?.weeklyServiceEnabled, profile?.weeklyServiceDay, profile?.weeklyServiceTime, profile?.remindersCount]);

  useEffect(() => {
    if (user && profile) {
      if (profile.setupCompleted !== true && bottles.length === 0) {
        setShowWelcome(true);
      }
    }
  }, [user, profile, bottles.length]);

  // Show POST_NOTIFICATIONS explanation screen once on Android 13-15 after onboarding
  useEffect(() => {
    if (!user || !profile || showWelcome) return;
    if (!Capacitor.isNativePlatform()) return;
    if (profile.weeklyServiceEnabled === false) return;
    if (profile.setupCompleted !== true && bottles.length === 0) return;

    const seenKey = `zippo_notif_rationale_seen_${user.uid}`;
    try {
      if (localStorage.getItem(seenKey) === '1') return;
    } catch {}

    checkNotificationPermission().then(({ granted, status }) => {
      if (!granted && (status === 'prompt' || status === 'prompt-with-rationale')) {
        setNotifRationaleModal({ isOpen: true, status });
      }
    });
  }, [user?.uid, profile?.setupCompleted, profile?.weeklyServiceEnabled, bottles.length, showWelcome]);

  // Handle Android back button & browser popstate navigation
  // Requirement: "The Android back button/gesture closes the dropdown or dialog first, then goes from a sub-page back to Home, and only then exits the app."
  useEffect(() => {
    const handlePopState = () => {
      if (activeView !== 'home') {
        setActiveView('home');
      }
    };

    window.addEventListener('popstate', handlePopState);

    // Capacitor Native Android back button listener
    let cleanupCapacitorListener: (() => void) | undefined;
    if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
      import('@capacitor/app').then(({ App }) => {
        const listener = App.addListener('backButton', () => {
          if (activeView !== 'home') {
            setActiveView('home');
          } else {
            App.exitApp();
          }
        });
        cleanupCapacitorListener = () => {
          listener.then((l) => l.remove()).catch(() => {});
        };
      }).catch(() => {});
    }

    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (cleanupCapacitorListener) cleanupCapacitorListener();
    };
  }, [activeView]);

  const handleNavigate = (view: ActiveView) => {
    if (view !== activeView) {
      if (view !== 'home' && activeView === 'home') {
        window.history.pushState({ view }, '');
      }
      setActiveView(view);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 safe-pt safe-pb bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Connecting Zippo Fuel Tracker...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] flex flex-col antialiased selection:bg-[var(--md-sys-color-primary-container)] selection:text-[var(--md-sys-color-on-primary-container)]">
      {/* Fixed Sticky Header */}
      <Header
        activeView={activeView}
        onNavigate={handleNavigate}
        launchIntroActive={launchIntroActive}
        onLaunchIntroEnd={handleLaunchIntroEnd}
      />

      {/* Main View Container with smooth transition */}
      <main className="flex-1 w-full max-w-md mx-auto px-4 pt-4 safe-main-pb">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="w-full"
          >
            <Suspense
              fallback={
                <div className="space-y-4 pt-2">
                  <SkeletonShimmer className="h-14 w-full" />
                  <SkeletonShimmer className="h-44 w-full" />
                  <div className="grid grid-cols-2 gap-3">
                    <SkeletonShimmer className="h-24 w-full" />
                    <SkeletonShimmer className="h-24 w-full" />
                  </div>
                </div>
              }
            >
              {activeView === 'home' && (
                <HomeView
                  onNavigate={handleNavigate}
                  launchIntroActive={launchIntroActive}
                  onLaunchIntroEnd={handleLaunchIntroEnd}
                />
              )}
              {activeView === 'insights' && (
                <SmartInsightsView
                  onBack={() => handleNavigate('home')}
                  onNavigateSettings={() => handleNavigate('settings')}
                />
              )}
              {activeView === 'bottles' && <BottlesView />}
              {activeView === 'service' && <ServiceView />}
              {activeView === 'lighters' && <LightersView />}
              {activeView === 'backup' && <BackupRestoreView />}
              {activeView === 'layout' && (
                <HomeView
                  onNavigate={handleNavigate}
                  isLayoutMode={true}
                  onExitLayoutMode={() => handleNavigate('home')}
                />
              )}
              {activeView === 'settings' && <SettingsView />}
              {activeView === 'diagnostics' && (
                <DiagnosticsView
                  onBack={() => handleNavigate('home')}
                  onNavigateSettings={() => handleNavigate('settings')}
                />
              )}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Flame & Spark Celebration Burst when Refill is Logged */}
      <FlameCelebration
        isOpen={celebration.isOpen}
        onComplete={dismissCelebration}
        message={celebration.message}
        subMessage={celebration.subMessage}
      />

      {/* Welcome Wizard on First Launch */}
      <WelcomeWizard
        isOpen={showWelcome}
        onFinish={() => setShowWelcome(false)}
        onOpenLogRefill={() => setOpenLogFromWelcome(true)}
      />

      {/* Direct Log Refill from Onboarding */}
      {openLogFromWelcome && (
        <LogRefillModal
          isOpen={true}
          onClose={() => setOpenLogFromWelcome(false)}
        />
      )}

      {/* Direct Log Refill from Deep Link Shortcut (zippo://log-refill) — opens confirmation modal only */}
      {Boolean(user) && isShortcutLogRefillOpen && (
        <LogRefillModal
          isOpen={true}
          onClose={() => setIsShortcutLogRefillOpen(false)}
        />
      )}

      {/* Android Native Biometric & Device Screen Lock Overlay */}
      <AppLockScreen />

      {/* Non-blocking soft flame-glow logo fade-in during fresh launch sharpen */}
      {launchIntroActive && (
        <div
          aria-hidden="true"
          className="zippo-launch-logo-overlay fixed inset-0 z-30 pointer-events-none select-none flex items-center justify-center"
        >
          <div className="relative flex flex-col items-center pointer-events-none">
            <div className="zippo-launch-halo absolute -inset-8 rounded-full bg-gradient-to-tr from-amber-500/55 via-orange-500/45 to-yellow-400/35 pointer-events-none" />
            <div className="zippo-launch-logo-glow relative flex flex-col items-center gap-2 pointer-events-none">
              <div className="w-16 h-16 rounded-[20px] bg-gradient-to-br from-amber-500 via-orange-500 to-red-600 text-white flex items-center justify-center shadow-xl border border-amber-300/40">
                <Flame className="w-8 h-8 fill-current" />
              </div>
              <span className="text-xs font-extrabold tracking-widest uppercase text-amber-200 drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
                Zippo Refill
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Material 3 Bottom Navigation Bar */}
      <M3NavigationBar
        activeView={activeView}
        onNavigate={handleNavigate}
        launchIntroActive={launchIntroActive}
        onLaunchIntroEnd={handleLaunchIntroEnd}
      />

      {/* Pre-Permission Notification Rationale Screen */}
      <NotificationPermissionModal
        isOpen={notifRationaleModal.isOpen}
        permissionStatus={notifRationaleModal.status}
        onResult={(granted) => {
          if (user) {
            try {
              localStorage.setItem(`zippo_notif_rationale_seen_${user.uid}`, '1');
            } catch {}
          }
          setNotifRationaleModal({ isOpen: false, status: granted ? 'granted' : 'denied' });
          if (granted && profile) {
            scheduleWeeklyServiceReminders(profile);
          }
        }}
        onClose={() => {
          if (user) {
            try {
              localStorage.setItem(`zippo_notif_rationale_seen_${user.uid}`, '1');
            } catch {}
          }
          setNotifRationaleModal((prev) => ({ ...prev, isOpen: false }));
        }}
      />

      {/* PWA Home Screen Install Banner */}
      <PWAInstallBanner />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <DataProvider>
          <ToastProvider>
            <MainApp />
          </ToastProvider>
        </DataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
