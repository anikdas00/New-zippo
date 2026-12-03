import React, { createContext, useContext, useEffect, useState, useMemo, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, testConnection } from '../firebase';
import { useAuth } from './AuthContext';
import {
  UserProfile,
  RefillRecord,
  FuelBottle,
  ServiceRecord,
  SyncStatus,
  LayoutItemConfig,
  CelebrationState,
  WeeklyTask,
  WeeklyServiceStep,
  ZippoPart,
  Lighter
} from '../types';
import { triggerHaptic } from '../utils/haptics';
import {
  cancelCurrentWeekServiceReminders,
  drainPendingBackgroundReminderActions,
  scheduleNativeSnooze,
  setupNotificationListeners,
  type PendingBackgroundReminderAction
} from '../utils/notifications';
import { fetchWithAuth, isApiConfigured, isAiOffline } from '../utils/api';
import { initAppLockBackgroundWatcher, registerAppLockListener, authenticateWithBiometrics } from '../utils/appLock';
import {
  syncGoogleCalendarNow,
  syncGoogleCalendarIfDue,
  getDeviceCalendarState,
  disconnectGoogleCalendar,
  registerCalendarMappingPersister,
  hydrateDeviceCalendarStateFromCloud,
  serializeEventMappingsForCloud,
  repairDeviceCalendarEvents,
  type CalendarSyncInput,
  type DeviceCalendarState
} from '../utils/calendarSync';
import {
  clearGoogleCalendarSession,
  connectGoogleCalendarOAuth,
  deleteAllTrackedCloudEvents,
  deleteRefillCloudEvent,
  ensureZippoTrackerCalendar,
  findMarkedCloudEvents,
  hasGoogleCalendarToken,
  markGoogleCalendarTokenExpired,
  repairCloudCalendarEvents,
  syncWeeklyServiceCloudEvent,
  upsertRefillCloudEvent
} from '../utils/googleCalendarApi';

export const DEFAULT_PARTS: ZippoPart[] = [
  { id: 'flint', name: 'Flint', lastReplacedDate: new Date(Date.now() - 14 * 86400000).toISOString().split('T')[0], reminderIntervalDays: 30 },
  { id: 'wick', name: 'Wick', lastReplacedDate: new Date(Date.now() - 25 * 86400000).toISOString().split('T')[0], reminderIntervalDays: 60 },
  { id: 'cotton', name: 'Cotton Rayon', lastReplacedDate: new Date(Date.now() - 45 * 86400000).toISOString().split('T')[0], reminderIntervalDays: 180 },
  { id: 'felt', name: 'Felt Pad', lastReplacedDate: new Date(Date.now() - 45 * 86400000).toISOString().split('T')[0], reminderIntervalDays: 180 },
];

export const SERVICE_FOCUS_ROUTINE = [
  {
    focus: 'exterior polish',
    title: 'Clean the case and hinge',
    steps: [
      'Wipe case exterior with soft micro-fiber cloth',
      'Remove lighter insert and inspect hinge pin',
      'Clean hinge pocket with dry cotton swab',
      'Verify cam spring snap tension'
    ],
    safetyNote: 'Ensure lighter is fully dry and away from open flames before testing.'
  },
  {
    focus: 'chimney & hinge',
    title: 'Clean chimney holes and flint dust',
    steps: [
      'Brush chimney holes free of black carbon soot',
      'Clean flint wheel teeth with brass or nylon brush',
      'Wipe top plate around chimney base',
      'Inspect hinge alignment and lid seating'
    ],
    safetyNote: 'Work in a well-ventilated area away from any ignition sources.'
  },
  {
    focus: 'wick check',
    title: 'Inspect wick height and trim charred tip',
    steps: [
      'Check wick height (flush with top of chimney)',
      'Gently pull wick with tweezers if tip is charred black',
      'Snip charred wick tip with sharp scissors',
      'Straighten copper strands inside the wick'
    ],
    safetyNote: 'Never pull the wick while the insert contains fresh lighter fluid.'
  },
  {
    focus: 'flint & spring check',
    title: 'Check flint length and spring tension',
    steps: [
      'Unscrew flint spring screw at the bottom',
      'Inspect remaining flint length (replace if under 2mm)',
      'Ensure brass plunger tip is clean and spring is unbent',
      'Check that a spare flint is stored under felt pad'
    ],
    safetyNote: 'Hold thumb over spring tube when unscrewing to prevent flint spring ejection.'
  },
  {
    focus: 'insert & cotton check',
    title: 'Inspect cotton rayon packing and felt pad',
    steps: [
      'Lift felt pad and inspect cotton rayon condition',
      'Verify wick snakes in an S-pattern through rayon',
      'Inspect felt pad for tears or fuel leakage',
      'Check for fluid leaks or evaporation around insert edges'
    ],
    safetyNote: 'Lighter must be completely dry before re-inserting into brass case.'
  },
  {
    focus: 'deep clean',
    title: 'Full insert swab and striker maintenance',
    steps: [
      'Swab interior case chimney and flint wheel',
      'Clean flint tube channel of accumulated dust',
      'Re-seat rayon cotton balls snugly around wick',
      'Check insert fit inside outer case for optimal grip'
    ],
    safetyNote: 'Allow cleaned parts to air-dry completely before striking flame.'
  }
];

export function getWeekNumber(d: Date): { week: number; year: number } {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { week: weekNo, year: date.getUTCFullYear() };
}

export const DEFAULT_LAYOUT_CONFIG: LayoutItemConfig[] = [
  { id: 'bottle', label: 'Fuel Bottle', visible: true, width: 'full', canHide: true },
  { id: 'refill-btn', label: 'Log Refill Button', visible: true, width: 'full', canHide: false },
  { id: 'summary-total-fuel', label: 'Total Fuel', visible: true, width: 'half', canHide: true },
  { id: 'summary-total-refills', label: 'Total Refills', visible: true, width: 'half', canHide: true },
  { id: 'summary-last-refill', label: 'Last Refill', visible: true, width: 'half', canHide: true },
  { id: 'summary-burn-rate', label: 'Refill & Days Avg', visible: true, width: 'half', canHide: true },
  { id: 'summary-refills-left', label: 'Estimated Refills Left', visible: true, width: 'half', canHide: true },
  { id: 'summary-total-spent', label: 'Total Spent', visible: true, width: 'half', canHide: true },
  { id: 'calculator', label: 'Refill Calculator', visible: true, width: 'full', canHide: true },
  { id: 'weekly-service', label: 'Weekly Service', visible: true, width: 'full', canHide: true },
  { id: 'daily-tip', label: 'Daily Tip', visible: true, width: 'full', canHide: true },
  { id: 'history', label: 'Refill History', visible: true, width: 'full', canHide: true },
];

interface DataContextType {
  profile: UserProfile | null;
  bottles: FuelBottle[];
  activeBottle: FuelBottle | null;
  lighters: Lighter[];
  activeLighter: Lighter | null;
  setActiveLighter: (lighterId: string) => Promise<void>;
  addLighter: (name: string, finish?: string) => Promise<string>;
  editLighter: (id: string, updates: Partial<Lighter>) => Promise<void>;
  deleteLighter: (id: string, refillAction: 'move' | 'delete', targetLighterId?: string) => Promise<void>;
  refills: RefillRecord[];
  services: ServiceRecord[];
  syncStatus: SyncStatus;
  loading: boolean;
  layoutSettings: LayoutItemConfig[];
  celebration: CelebrationState;
  triggerCelebration: (message?: string, subMessage?: string) => void;
  dismissCelebration: () => void;
  saveLayoutSettings: (layout: LayoutItemConfig[]) => Promise<void>;
  resetLayoutSettings: () => Promise<void>;
  addRefill: (amountMl: number, notes?: string, customLighterId?: string) => Promise<string>;
  editRefill: (id: string, amountMl: number, timestamp: string, notes?: string, syncCloudCalendar?: boolean) => Promise<void>;
  deleteRefill: (id: string, syncCloudCalendar?: boolean) => Promise<void>;
  addBottle: (bottle: Omit<FuelBottle, 'id' | 'userId' | 'bottleNumber' | 'isArchived' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  editBottle: (id: string, updates: Partial<FuelBottle>) => Promise<void>;
  deleteBottle: (id: string) => Promise<void>;
  currentWeeklyTask: WeeklyTask | null;
  pastWeeklyTasks: WeeklyTask[];
  serviceStreak: number;
  parts: ZippoPart[];
  toggleStepChecked: (stepId: string) => void;
  markWeeklyTaskDone: (taskId: string, checkedStepIds?: string[], notes?: string) => Promise<void>;
  snoozeWeeklyTask: (taskId: string, duration: '3h' | 'tomorrow') => Promise<void>;
  skipWeeklyTask: (taskId: string) => Promise<void>;
  updatePartReplaced: (partId: 'flint' | 'wick' | 'cotton' | 'felt', date?: string) => Promise<void>;
  updatePartInterval: (partId: 'flint' | 'wick' | 'cotton' | 'felt', intervalDays: number) => Promise<void>;
  updateLighterPartReplaced: (lighterId: string, partId: 'flint' | 'wick' | 'cotton' | 'felt', date?: string) => Promise<void>;
  updateLighterPartInterval: (lighterId: string, partId: 'flint' | 'wick' | 'cotton' | 'felt', intervalDays: number) => Promise<void>;
  setActiveBottle: (id: string) => Promise<void>;
  logService: (service: Omit<ServiceRecord, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  updateProfileSettings: (settings: Partial<UserProfile>) => Promise<void>;
  isAppLocked: boolean;
  unlockApp: () => Promise<boolean>;
  lockApp: () => void;
  exportBackupJson: () => string;
  importBackupJson: (jsonData: string) => Promise<{ refills: number; bottles: number; lighters: number; services: number }>;
  calendarSyncInput: CalendarSyncInput;
  syncCalendarNow: () => Promise<DeviceCalendarState>;
  repairDeviceCalendar: () => Promise<{ linkedCount: number; duplicatesRemoved: number; state: DeviceCalendarState }>;
  repairCloudCalendar: () => Promise<{ linkedCount: number; duplicatesRemoved: number }>;
  connectCloudGoogleCalendar: () => Promise<{ calendarName: string; weeklySynced: boolean; refillsSynced: number }>;
  syncCloudGoogleCalendar: (options?: {
    syncWeekly?: boolean;
    syncRefills?: boolean;
    overrideWeeklyEnabled?: boolean;
    overrideWeeklyDay?: number;
    overrideWeeklyTime?: string;
    removeRefillEvents?: boolean;
  }) => Promise<{ weeklySynced: boolean; refillsSynced: number; refillsRemoved: number }>;
  disconnectCloudGoogleCalendar: (removeEvents?: boolean) => Promise<number>;
}

const DataContext = createContext<DataContextType | null>(null);

const DEFAULT_PROFILE: Omit<UserProfile, 'id' | 'email' | 'displayName' | 'photoURL'> = {
  theme: 'system',
  defaultRefillAmount: 9,
  currencySymbol: '৳',
  motionEnabled: true,
  weeklyServiceEnabled: true,
  weeklyServiceDay: 6, // Saturday (6) per Section 13
  weeklyServiceTime: '10:00', // 10:00 AM per Section 13
  remindersCount: 3, // Default 3 reminders per Section 13
  aiEnabled: true,
  calendarSyncWeekly: true,
  calendarSyncRunOut: true,
  calendarSyncParts: true,
  calendarSyncRefills: false,
  calendarSyncAlerts: false,
  gcalCloudConnected: false,
  gcalCloudSyncWeekly: true,
  gcalCloudSyncRefills: false,
  sectionOrder: ['bottle', 'refill-btn', 'summary', 'calculator', 'weekly-service', 'daily-tip', 'history']
};

function normalizeLayout(saved: any[]): LayoutItemConfig[] {
  if (!Array.isArray(saved) || saved.length === 0) return DEFAULT_LAYOUT_CONFIG;
  const map = new Map<string, LayoutItemConfig>();
  saved.forEach((item) => {
    if (item && item.id) {
      map.set(item.id, {
        id: item.id,
        label: item.label || item.id,
        visible: item.visible ?? true,
        width: item.width === 'half' ? 'half' : 'full',
        canHide: item.id === 'refill-btn' ? false : (item.canHide ?? true),
      });
    }
  });

  const result: LayoutItemConfig[] = [];
  for (const item of saved) {
    if (item?.id && map.has(item.id)) {
      result.push(map.get(item.id)!);
      map.delete(item.id);
    }
  }
  for (const def of DEFAULT_LAYOUT_CONFIG) {
    if (!result.some((r) => r.id === def.id)) {
      result.push(def);
    }
  }
  return result;
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [rawBottles, setRawBottles] = useState<FuelBottle[]>([]);
  const [refills, setRefills] = useState<RefillRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [lighters, setLighters] = useState<Lighter[]>([]);
  const [weeklyTasks, setWeeklyTasks] = useState<WeeklyTask[]>([]);
  const [weeklyTasksLoaded, setWeeklyTasksLoaded] = useState<boolean>(false);
  const [isAppLocked, setIsAppLocked] = useState<boolean>(false);
  const calendarDirtyRef = useRef<boolean>(false);
  const refillsRef = useRef<RefillRecord[]>([]);
  refillsRef.current = refills;
  const [parts, setParts] = useState<ZippoPart[]>(() => {
    try {
      const cached = localStorage.getItem('zippo_parts');
      if (cached) return JSON.parse(cached);
    } catch (e) {}
    return DEFAULT_PARTS;
  });
  const [layoutSettings, setLayoutSettings] = useState<LayoutItemConfig[]>(() => {
    try {
      const cached = localStorage.getItem('zippo_layout_settings');
      if (cached) {
        return normalizeLayout(JSON.parse(cached));
      }
    } catch (e) {}
    return DEFAULT_LAYOUT_CONFIG;
  });
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [loading, setLoading] = useState<boolean>(true);
  const [celebration, setCelebration] = useState<CelebrationState>({
    isOpen: false,
    message: 'Refill Logged!'
  });

  const triggerCelebration = (message = 'Refill Logged!', subMessage?: string) => {
    setCelebration({ isOpen: true, message, subMessage });
    triggerHaptic('success');
  };

  const dismissCelebration = () => {
    setCelebration((prev) => ({ ...prev, isOpen: false }));
  };

  // Monitor network connection
  useEffect(() => {
    const handleOnline = () => {
      setSyncStatus('syncing');
      setTimeout(() => setSyncStatus('synced'), 1200);
    };
    const handleOffline = () => {
      setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (!navigator.onLine) {
      setSyncStatus('offline');
    }

    testConnection();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync Firestore collections in real-time
  useEffect(() => {
    if (!user) {
      setProfile(null);
      setRawBottles([]);
      setRefills([]);
      setServices([]);
      setLighters([]);
      setWeeklyTasks([]);
      setWeeklyTasksLoaded(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setWeeklyTasksLoaded(false);
    const userId = user.uid;
    const userDocRef = doc(db, 'users', userId);

    // 1. User Profile
    const unsubProfile = onSnapshot(
      userDocRef,
      async (snap) => {
        if (snap.exists()) {
          setProfile({ id: snap.id, ...(snap.data() as any) });
        } else {
          const initialData: UserProfile = {
            id: userId,
            email: user.email,
            displayName: user.displayName || 'Zippo Owner',
            photoURL: user.photoURL,
            ...DEFAULT_PROFILE,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          try {
            await setDoc(userDocRef, initialData);
            setProfile(initialData);
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${userId}`);
      }
    );

    // 2. Bottles Subcollection (scoped by userId to satisfy list security rules)
    const bottlesCol = collection(db, 'users', userId, 'bottles');
    const bottlesQuery = query(bottlesCol, where('userId', '==', userId));
    const unsubBottles = onSnapshot(
      bottlesQuery,
      (snap) => {
        const bottleList: FuelBottle[] = [];
        snap.forEach((docSnap) => {
          bottleList.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
        setRawBottles(bottleList);

        if (snap.metadata.hasPendingWrites) {
          setSyncStatus('syncing');
        } else if (navigator.onLine) {
          setSyncStatus('synced');
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${userId}/bottles`);
      }
    );

    // 3. Refills Subcollection (scoped by userId; sorted client-side to avoid composite index requirement)
    const refillsCol = collection(db, 'users', userId, 'refills');
    const refillsQuery = query(refillsCol, where('userId', '==', userId));
    const unsubRefills = onSnapshot(
      refillsQuery,
      (snap) => {
        const refillList: RefillRecord[] = [];
        snap.forEach((docSnap) => {
          refillList.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
        refillList.sort(
          (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
        );
        refillsRef.current = refillList;
        setRefills(refillList);

        if (snap.metadata.hasPendingWrites) {
          setSyncStatus('syncing');
        } else if (navigator.onLine) {
          setSyncStatus('synced');
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${userId}/refills`);
      }
    );

    // 4. Services Subcollection (scoped by userId; sorted client-side to avoid composite index requirement)
    const servicesCol = collection(db, 'users', userId, 'services');
    const servicesQuery = query(servicesCol, where('userId', '==', userId));
    const unsubServices = onSnapshot(
      servicesQuery,
      (snap) => {
        const serviceList: ServiceRecord[] = [];
        snap.forEach((docSnap) => {
          serviceList.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
        serviceList.sort(
          (a, b) => new Date(b.serviceDate || 0).getTime() - new Date(a.serviceDate || 0).getTime()
        );
        setServices(serviceList);
        setLoading(false);

        if (snap.metadata.hasPendingWrites) {
          setSyncStatus('syncing');
        } else if (navigator.onLine) {
          setSyncStatus('synced');
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${userId}/services`);
        setLoading(false);
      }
    );

    // 5. Layout Subcollection / Document
    const layoutDocRef = doc(db, 'users', userId, 'settings', 'layout');
    const unsubLayout = onSnapshot(
      layoutDocRef,
      (snap) => {
        if (snap.exists() && snap.data()?.items) {
          const items = normalizeLayout(snap.data()?.items);
          setLayoutSettings(items);
          try {
            localStorage.setItem('zippo_layout_settings', JSON.stringify(items));
          } catch (e) {}
        }
      },
      (error) => {
        // Non-blocking if offline or initial setup
        console.warn('Layout snapshot listener warning:', error);
      }
    );

    // 6. Weekly Tasks Subcollection (scoped by userId to satisfy list security rules)
    const weeklyTasksCol = collection(db, 'users', userId, 'weekly_tasks');
    const weeklyTasksQuery = query(weeklyTasksCol, where('userId', '==', userId));
    const unsubWeeklyTasks = onSnapshot(
      weeklyTasksQuery,
      (snap) => {
        const taskList: WeeklyTask[] = [];
        snap.forEach((docSnap) => {
          taskList.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
        setWeeklyTasks(taskList);
        setWeeklyTasksLoaded(true);
      },
      (err) => {
        console.warn('Weekly tasks listener warning:', err);
        setWeeklyTasksLoaded(true);
      }
    );

    // 7. Parts Document
    const partsDocRef = doc(db, 'users', userId, 'settings', 'parts');
    const unsubParts = onSnapshot(
      partsDocRef,
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data()?.parts)) {
          setParts(snap.data()?.parts);
          try {
            localStorage.setItem('zippo_parts', JSON.stringify(snap.data()?.parts));
          } catch (e) {}
        }
      },
      (err) => console.warn('Parts listener warning:', err)
    );

    // 8. Lighters Subcollection (scoped by userId to satisfy list security rules)
    const lightersCol = collection(db, 'users', userId, 'lighters');
    const lightersQuery = query(lightersCol, where('userId', '==', userId));
    const unsubLighters = onSnapshot(
      lightersQuery,
      async (snap) => {
        const lighterList: Lighter[] = [];
        snap.forEach((docSnap) => {
          lighterList.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });

        if (lighterList.length === 0) {
          const defaultLighterId = 'lighter_default_' + userId.slice(0, 8);
          const defaultLighter: Lighter = {
            id: defaultLighterId,
            userId,
            name: 'Standard Zippo',
            finish: 'Brushed Chrome',
            isDefault: true,
            parts: DEFAULT_PARTS,
            createdAt: new Date().toISOString()
          };
          try {
            await setDoc(doc(db, 'users', userId, 'lighters', defaultLighterId), defaultLighter);
            setLighters([defaultLighter]);
          } catch (e) {
            console.warn('Note auto-seeding default lighter:', e);
            setLighters([defaultLighter]);
          }
        } else {
          setLighters(lighterList);
        }
      },
      (err) => console.warn('Lighters snapshot listener error:', err)
    );

    // 9. Durable Calendar Mapping Settings Document
    const calendarSettingsRef = doc(db, 'users', userId, 'settings', 'calendar');
    registerCalendarMappingPersister(async (uid, state) => {
      if (uid !== userId) return;
      const cleanMappings = serializeEventMappingsForCloud(state.eventMap).map((entry) => ({
        key: String(entry.key).slice(0, 128),
        eventId: String(entry.eventId).slice(0, 256),
        title: String(entry.title || 'Zippo Tracker Event').slice(0, 256),
        startDate: Number(entry.startDate) || 0,
        endDate: Number(entry.endDate) || 0,
        isAllDay: Boolean(entry.isAllDay),
        dateKey: String(entry.dateKey || '').slice(0, 32),
        calendarId: String(entry.calendarId || '').slice(0, 256),
        calendarName: String(entry.calendarName || '').slice(0, 256),
        alertsEnabled: Boolean(entry.alertsEnabled)
      }));
      await setDoc(
        calendarSettingsRef,
        {
          deviceConnected: Boolean(state.connected),
          deviceCalendarId: String(state.calendarId || '').slice(0, 256),
          deviceCalendarName: String(state.calendarName || '').slice(0, 256),
          eventMappings: cleanMappings,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
    });

    const unsubCalendarSettings = onSnapshot(
      calendarSettingsRef,
      (snap) => {
        if (snap.exists()) {
          hydrateDeviceCalendarStateFromCloud(userId, snap.data() as any);
        }
      },
      (err) => console.warn('Calendar settings listener warning:', err)
    );

    return () => {
      registerCalendarMappingPersister(null);
      unsubProfile();
      unsubBottles();
      unsubRefills();
      unsubServices();
      unsubLayout();
      unsubWeeklyTasks();
      unsubParts();
      unsubLighters();
      unsubCalendarSettings();
    };
  }, [user]);

  // Section 9 Invariant:
  // "Refills belong to the bottle that was current at their date and time.
  // Remaining fuel = the bottle's starting fuel minus the total of its refills,
  // so editing or deleting a refill corrects the amount automatically."
  const bottles = useMemo(() => {
    if (!rawBottles.length) return [];

    // Sort by bottleNumber or startDate descending (newest first)
    const sorted = [...rawBottles].sort((a, b) => {
      if (a.bottleNumber && b.bottleNumber) return b.bottleNumber - a.bottleNumber;
      return new Date(b.startDate || b.createdAt || 0).getTime() - new Date(a.startDate || a.createdAt || 0).getTime();
    });

    return sorted.map((b) => {
      const startingFuel = b.startingFuelMl ?? b.sizeMl ?? b.totalCapacityMl ?? 130;
      const size = b.sizeMl ?? b.totalCapacityMl ?? 130;

      // Filter refills associated with this bottle
      const bottleRefills = refills.filter((r) => {
        if (r.bottleId && r.bottleId === b.id) return true;
        if (b.startDate) {
          if (r.timestamp < b.startDate) return false;
          if (b.endDate && r.timestamp > b.endDate) return false;
          return true;
        }
        return false;
      });

      const totalUsed = bottleRefills.reduce((sum, r) => sum + (Number(r.amountMl) || 0), 0);
      const remaining = Math.max(0, startingFuel - totalUsed);

      return {
        ...b,
        bottleNumber: b.bottleNumber || 1,
        sizeMl: size,
        totalCapacityMl: size,
        startingFuelMl: startingFuel,
        currentLevelMl: remaining,
        price: b.price || b.pricePaid || 450
      };
    });
  }, [rawBottles, refills]);

  // Active bottle: currently in use (endDate == null) or matching profile.activeBottleId
  const activeBottle = useMemo(() => {
    if (!bottles.length) return null;
    if (profile?.activeBottleId) {
      const found = bottles.find((b) => b.id === profile.activeBottleId && !b.isArchived);
      if (found) return found;
    }
    // Preferred: bottle with endDate == null
    const inUse = bottles.find((b) => !b.endDate && !b.isArchived);
    if (inUse) return inUse;

    // Fallback: newest unarchived
    const unarchived = bottles.filter((b) => !b.isArchived);
    return unarchived.length > 0 ? unarchived[0] : bottles[0];
  }, [bottles, profile?.activeBottleId]);

  // Active lighter: matching profile.activeLighterId or default
  const activeLighter = useMemo(() => {
    if (!lighters.length) return null;
    if (profile?.activeLighterId) {
      const found = lighters.find((l) => l.id === profile.activeLighterId);
      if (found) return found;
    }
    const def = lighters.find((l) => l.isDefault);
    return def || lighters[0];
  }, [lighters, profile?.activeLighterId]);

  // Add Refill
  const addRefill = async (amountMl: number, notes?: string, customLighterId?: string): Promise<string> => {
    if (!user) throw new Error('Must be signed in to log a refill.');
    const numericMl = Number(amountMl);
    if (!Number.isFinite(numericMl) || numericMl < 1 || numericMl > 130) {
      throw new Error('Fuel amount must be between 1 and 130 ML.');
    }
    const cleanMl = Number(numericMl.toFixed(2));
    const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, 500) : '';
    const now = new Date().toISOString();
    const refillId = 'refill_' + Date.now();
    const currentBottle = activeBottle;
    const targetLighter = customLighterId
      ? lighters.find((l) => l.id === customLighterId) || activeLighter
      : activeLighter;

    const newRefill: RefillRecord = {
      id: refillId,
      userId: user.uid,
      bottleId: currentBottle?.id || 'unassigned',
      bottleName: currentBottle ? `Bottle #${currentBottle.bottleNumber}` : 'Default Bottle',
      lighterId: targetLighter?.id || 'lighter_default',
      lighterName: targetLighter?.name || 'Standard Zippo',
      amountMl: cleanMl,
      timestamp: now,
      notes: cleanNotes,
      createdAt: now,
      updatedAt: now
    };

    // Optimistic UI updates
    calendarDirtyRef.current = true;
    refillsRef.current = [newRefill, ...refillsRef.current];
    setRefills((prev) => [newRefill, ...prev]);
    triggerCelebration('Refill Logged!', `${Number(amountMl).toFixed(1)} ML added`);

    try {
      setSyncStatus('syncing');
      await setDoc(doc(db, 'users', user.uid, 'refills', refillId), newRefill);
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/refills/${refillId}`);
    }

    // Never block logging a refill on calendar errors or slow API calls: run Cloud sync detached in background
    // and skip Cloud API if Phone Device Calendar is already handling sync so events are never duplicated.
    const phoneCalendarActive =
      Capacitor.isNativePlatform() && getDeviceCalendarState(user.uid).connected;
    if (
      !phoneCalendarActive &&
      profile?.gcalCloudConnected &&
      profile?.gcalCloudCalendarId &&
      profile?.gcalCloudSyncRefills
    ) {
      if (hasGoogleCalendarToken()) {
        const cloudCalId = profile.gcalCloudCalendarId;
        const uid = user.uid;
        void (async () => {
          try {
            const eventId = await upsertRefillCloudEvent(cloudCalId, newRefill);
            if (eventId) {
              refillsRef.current = refillsRef.current.map((r) =>
                r.id === refillId ? { ...r, gcalEventId: eventId } : r
              );
              setRefills((prev) =>
                prev.map((r) => (r.id === refillId ? { ...r, gcalEventId: eventId } : r))
              );
              await updateDoc(doc(db, 'users', uid, 'refills', refillId), {
                gcalEventId: eventId
              }).catch(() => {});
              await updateDoc(doc(db, 'users', uid), {
                gcalCloudLastSyncedAt: new Date().toISOString()
              }).catch(() => {});
            }
          } catch (calErr) {
            console.warn('Google Calendar add refill sync warning (non-blocking):', calErr);
          }
        })();
      } else {
        markGoogleCalendarTokenExpired('Calendar sync paused. Tap to reconnect');
      }
    }

    return refillId;
  };

  const editRefill = async (
    id: string,
    amountMl: number,
    timestamp: string,
    notes?: string,
    syncCloudCalendar = true
  ) => {
    if (!user) return;
    const numericMl = Number(amountMl);
    if (!Number.isFinite(numericMl) || numericMl < 1 || numericMl > 130) {
      throw new Error('Fuel amount must be between 1 and 130 ML.');
    }
    const cleanMl = Number(numericMl.toFixed(2));
    const parsedTime = new Date(timestamp);
    if (isNaN(parsedTime.getTime())) {
      throw new Error('Invalid refill timestamp.');
    }
    const cleanTimestamp = parsedTime.toISOString();
    const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, 500) : '';
    const existingRefill = refillsRef.current.find((r) => r.id === id) || refills.find((r) => r.id === id);
    calendarDirtyRef.current = true;
    refillsRef.current = refillsRef.current.map((r) =>
      r.id === id ? { ...r, amountMl: cleanMl, timestamp: cleanTimestamp, notes: cleanNotes } : r
    );
    setRefills((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, amountMl: cleanMl, timestamp: cleanTimestamp, notes: cleanNotes } : r
      )
    );
    triggerHaptic('light');

    const nowIso = new Date().toISOString();
    try {
      setSyncStatus('syncing');
      await updateDoc(doc(db, 'users', user.uid, 'refills', id), {
        amountMl: cleanMl,
        timestamp: cleanTimestamp,
        notes: cleanNotes,
        updatedAt: nowIso
      });
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/refills/${id}`);
    }

    const phoneCalendarActive =
      Capacitor.isNativePlatform() && getDeviceCalendarState(user.uid).connected;
    if (
      syncCloudCalendar &&
      !phoneCalendarActive &&
      profile?.gcalCloudConnected &&
      profile?.gcalCloudCalendarId &&
      (profile?.gcalCloudSyncRefills || existingRefill?.gcalEventId)
    ) {
      if (hasGoogleCalendarToken()) {
        const cloudCalId = profile.gcalCloudCalendarId;
        const uid = user.uid;
        const updatedRecord: RefillRecord = {
          ...(existingRefill || {
            id,
            userId: uid,
            bottleId: activeBottle?.id || 'unassigned',
            bottleName: activeBottle ? `Bottle #${activeBottle.bottleNumber}` : 'Default Bottle'
          }),
          amountMl: cleanMl,
          timestamp: cleanTimestamp,
          notes: cleanNotes
        };
        void (async () => {
          try {
            const eventId = await upsertRefillCloudEvent(cloudCalId, updatedRecord);
            if (eventId && eventId !== existingRefill?.gcalEventId) {
              refillsRef.current = refillsRef.current.map((r) =>
                r.id === id ? { ...r, gcalEventId: eventId } : r
              );
              setRefills((prev) =>
                prev.map((r) => (r.id === id ? { ...r, gcalEventId: eventId } : r))
              );
              await updateDoc(doc(db, 'users', uid, 'refills', id), {
                gcalEventId: eventId
              }).catch(() => {});
            }
            await updateDoc(doc(db, 'users', uid), {
              gcalCloudLastSyncedAt: nowIso
            }).catch(() => {});
          } catch (calErr) {
            console.warn('Google Calendar edit refill sync warning (non-blocking):', calErr);
          }
        })();
      } else {
        markGoogleCalendarTokenExpired('Calendar sync paused. Tap to reconnect');
      }
    }
  };

  const deleteRefill = async (id: string, syncCloudCalendar = true) => {
    if (!user) return;
    const existingRefill = refillsRef.current.find((r) => r.id === id);
    calendarDirtyRef.current = true;
    refillsRef.current = refillsRef.current.filter((r) => r.id !== id);
    setRefills((prev) => prev.filter((r) => r.id !== id));
    triggerHaptic('heavy');

    try {
      setSyncStatus('syncing');
      await deleteDoc(doc(db, 'users', user.uid, 'refills', id));
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/refills/${id}`);
    }

    if (
      syncCloudCalendar &&
      existingRefill?.gcalEventId &&
      profile?.gcalCloudConnected &&
      profile?.gcalCloudCalendarId
    ) {
      if (hasGoogleCalendarToken()) {
        const cloudCalId = profile.gcalCloudCalendarId;
        const eventIdToDelete = existingRefill.gcalEventId;
        const uid = user.uid;
        void (async () => {
          try {
            await deleteRefillCloudEvent(cloudCalId, eventIdToDelete);
            await updateDoc(doc(db, 'users', uid), {
              gcalCloudLastSyncedAt: new Date().toISOString()
            }).catch(() => {});
          } catch (calErr) {
            console.warn('Google Calendar delete refill sync warning (non-blocking):', calErr);
          }
        })();
      } else {
        markGoogleCalendarTokenExpired('Calendar sync paused. Tap to reconnect');
      }
    }
  };

  // Section 9: Add Bottle
  // "The new bottle starts full. The previous bottle ends at that moment and stays in the history."
  const addBottle = async (
    bottleData: Omit<FuelBottle, 'id' | 'userId' | 'bottleNumber' | 'isArchived' | 'createdAt' | 'updatedAt'>
  ): Promise<string> => {
    if (!user) throw new Error('Must be signed in.');
    const id = 'bottle_' + Date.now();
    const now = new Date().toISOString();

    // Determine highest bottle number
    const highestNum = rawBottles.reduce((max, b) => Math.max(max, b.bottleNumber || 0), 0);
    const bottleNumber = highestNum + 1;

    // Previous active bottle ends at that moment
    const prevActive = rawBottles.find((b) => !b.endDate && !b.isArchived);
    let safeEndDate = bottleData.startDate || now;
    if (prevActive) {
      try {
        const prevStartMs = prevActive.startDate ? new Date(prevActive.startDate).getTime() : 0;
        const proposedEndMs = new Date(safeEndDate).getTime();
        if (isNaN(proposedEndMs) || proposedEndMs < prevStartMs) {
          safeEndDate = prevActive.startDate || now;
        }

        await updateDoc(doc(db, 'users', user.uid, 'bottles', prevActive.id), {
          endDate: safeEndDate,
          updatedAt: now
        });
      } catch (e) {
        console.warn('Note updating previous bottle end date:', e);
      }
    }

    const size = bottleData.sizeMl || 130;
    const starting = bottleData.startingFuelMl ?? size;

    const newBottle: FuelBottle = {
      id,
      userId: user.uid,
      bottleNumber,
      name: bottleData.name || `Bottle #${bottleNumber}`,
      brand: bottleData.brand || 'Zippo',
      sizeMl: size,
      totalCapacityMl: size,
      startingFuelMl: starting,
      currentLevelMl: starting,
      price: bottleData.price || 450,
      pricePaid: bottleData.price || 450,
      startDate: bottleData.startDate || now,
      endDate: null, // in use
      isArchived: false,
      createdAt: now,
      updatedAt: now
    };

    calendarDirtyRef.current = true;
    setRawBottles((prev) => [
      newBottle,
      ...prev.map((b) => (b.id === prevActive?.id ? { ...b, endDate: safeEndDate, updatedAt: now } : b))
    ]);

    try {
      setSyncStatus('syncing');
      await setDoc(doc(db, 'users', user.uid, 'bottles', id), newBottle);
      await updateDoc(doc(db, 'users', user.uid), { activeBottleId: id }).catch(() => {});
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/bottles/${id}`);
    }
  };

  const editBottle = async (id: string, updates: Partial<FuelBottle>) => {
    if (!user) return;
    calendarDirtyRef.current = true;
    setRawBottles((prev) => prev.map((b) => (b.id === id ? { ...b, ...updates } : b)));

    try {
      setSyncStatus('syncing');
      await updateDoc(doc(db, 'users', user.uid, 'bottles', id), {
        ...updates,
        updatedAt: new Date().toISOString()
      });
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/bottles/${id}`);
    }
  };

  const deleteBottle = async (id: string) => {
    if (!user) return;
    calendarDirtyRef.current = true;
    setRawBottles((prev) => prev.filter((b) => b.id !== id));

    try {
      setSyncStatus('syncing');
      await deleteDoc(doc(db, 'users', user.uid, 'bottles', id));
      if (profile?.activeBottleId === id) {
        const remaining = rawBottles.filter((b) => b.id !== id && !b.isArchived);
        const nextActive = remaining.length > 0 ? remaining[0].id : '';
        await updateProfileSettings({ activeBottleId: nextActive });
      }
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/bottles/${id}`);
    }
  };

  const setActiveBottle = async (id: string) => {
    if (!user) return;
    calendarDirtyRef.current = true;
    await updateProfileSettings({ activeBottleId: id });
  };

  const logService = async (serviceData: Omit<ServiceRecord, 'id' | 'userId' | 'createdAt'>) => {
    if (!user) throw new Error('Must be signed in.');
    const id = 'svc_' + Date.now();
    const now = new Date().toISOString();

    const record: ServiceRecord = {
      id,
      userId: user.uid,
      ...serviceData,
      createdAt: now
    };

    setServices((prev) => [record, ...prev]);

    try {
      setSyncStatus('syncing');
      await setDoc(doc(db, 'users', user.uid, 'services', id), record);
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/services/${id}`);
    }
  };

  const updateProfileSettings = async (settings: Partial<UserProfile>) => {
    if (!user) return;
    const rawSettings = { ...settings };
    delete (rawSettings as any).bottlePassword; // Never store plain text password
    const cleanSettings = Object.fromEntries(
      Object.entries(rawSettings).filter(([, value]) => value !== undefined)
    ) as Partial<UserProfile>;

    if (
      'weeklyServiceEnabled' in cleanSettings ||
      'weeklyServiceDay' in cleanSettings ||
      'weeklyServiceTime' in cleanSettings ||
      'calendarSyncWeekly' in cleanSettings ||
      'calendarSyncRunOut' in cleanSettings ||
      'calendarSyncParts' in cleanSettings ||
      'calendarSyncRefills' in cleanSettings ||
      'calendarSyncAlerts' in cleanSettings ||
      'activeBottleId' in cleanSettings ||
      'activeLighterId' in cleanSettings
    ) {
      calendarDirtyRef.current = true;
    }

    setProfile((prev) => (prev ? { ...prev, ...cleanSettings } : null));

    try {
      setSyncStatus('syncing');
      await updateDoc(doc(db, 'users', user.uid), {
        ...cleanSettings,
        updatedAt: new Date().toISOString()
      });

      // Also persist security credentials specifically under users/{uid}/settings/security per spec
      if (cleanSettings.passwordHash && cleanSettings.passwordSalt) {
        await setDoc(
          doc(db, 'users', user.uid, 'settings', 'security'),
          {
            passwordHash: cleanSettings.passwordHash,
            passwordSalt: cleanSettings.passwordSalt,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        );
      }

      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const saveLayoutSettings = async (newLayout: LayoutItemConfig[]) => {
    const normalized = normalizeLayout(newLayout);
    setLayoutSettings(normalized);
    try {
      localStorage.setItem('zippo_layout_settings', JSON.stringify(normalized));
    } catch (e) {}

    if (user) {
      try {
        setSyncStatus('syncing');
        await setDoc(
          doc(db, 'users', user.uid, 'settings', 'layout'),
          {
            items: normalized,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        );
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/settings/layout`);
      }
    }
  };

  const resetLayoutSettings = async () => {
    await saveLayoutSettings(DEFAULT_LAYOUT_CONFIG);
  };

  // Weekly Service Task Lifecycle & Sync
  useEffect(() => {
    if (!user || !weeklyTasksLoaded) return;
    if (profile?.weeklyServiceEnabled === false) return;

    const { week, year } = getWeekNumber(new Date());
    const taskId = `task_${year}_w${week}`;
    const exists = weeklyTasks.some((t) => t.id === taskId);

    if (!exists) {
      // Calculate scheduled date for this week's serviceDay
      const now = new Date();
      const currentDay = now.getDay();
      const targetDay = profile?.weeklyServiceDay ?? 6; // Saturday default
      const diff = (targetDay - currentDay + 7) % 7;
      const scheduledDateObj = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
      const [sh, sm] = (profile?.weeklyServiceTime || '10:00').split(':').map((v) => parseInt(v, 10) || 0);
      scheduledDateObj.setHours(sh, sm, 0, 0);

      const focusIndex = ((week - 1) % SERVICE_FOCUS_ROUTINE.length + SERVICE_FOCUS_ROUTINE.length) % SERVICE_FOCUS_ROUTINE.length;
      const routine = SERVICE_FOCUS_ROUTINE[focusIndex];

      const initialSteps: WeeklyServiceStep[] = routine.steps.map((text, idx) => ({
        id: `s_${idx + 1}`,
        text,
        checked: false
      }));

      const newTask: WeeklyTask = {
        id: taskId,
        userId: user.uid,
        weekNumber: week,
        year,
        title: `Week ${week} · Zippo service: ${routine.title.toLowerCase()}`,
        focus: routine.focus,
        status: now.getTime() >= scheduledDateObj.getTime() ? 'due' : 'upcoming',
        scheduledDate: scheduledDateObj.toISOString(),
        steps: initialSteps,
        safetyNote: routine.safetyNote,
        createdAt: new Date().toISOString()
      };

      setWeeklyTasks((prev) => [newTask, ...prev]);

      // Persist to Firestore
      setDoc(doc(db, 'users', user.uid, 'weekly_tasks', taskId), newTask).catch((err) =>
        console.warn('Failed to seed weekly task:', err)
      );

      // If AI enabled and server reachable, fetch tailored checklist in background
      if ((profile?.aiEnabled ?? true) && isApiConfigured() && !isAiOffline()) {
        (async () => {
          try {
            const thisWeekRefills = refills.filter((r) => {
              const diffDays = (Date.now() - new Date(r.timestamp).getTime()) / 86400000;
              return diffDays <= 7;
            }).length;

            const res = await fetchWithAuth('/api/ai/checklist', {
              method: 'POST',
              body: JSON.stringify({
                weekNumber: week,
                focus: routine.focus,
                refillCountThisWeek: thisWeekRefills
              })
            });

            if (res.ok) {
              const aiData = await res.json();
              if (Array.isArray(aiData.steps) && aiData.steps.length >= 3) {
                const customizedSteps: WeeklyServiceStep[] = aiData.steps.map((text: string, idx: number) => ({
                  id: `s_ai_${idx + 1}`,
                  text,
                  checked: false
                }));

                const aiUpdated: WeeklyTask = {
                  ...newTask,
                  steps: customizedSteps,
                  safetyNote: aiData.safetyNote || routine.safetyNote,
                  updatedAt: new Date().toISOString()
                };

                setWeeklyTasks((prev) => prev.map((t) => (t.id === taskId ? aiUpdated : t)));
                await setDoc(doc(db, 'users', user.uid, 'weekly_tasks', taskId), aiUpdated, { merge: true });
              }
            }
          } catch (e) {
            // Non-critical, fallback routine is already active
          }
        })();
      }
    }

    // Mark past uncompleted tasks as 'missed'
    weeklyTasks.forEach(async (task) => {
      const isPast = task.year < year || (task.year === year && task.weekNumber < week);
      if (isPast && task.status !== 'done' && task.status !== 'skipped' && task.status !== 'missed') {
        const missedUpdate: Partial<WeeklyTask> = { status: 'missed', updatedAt: new Date().toISOString() };
        try {
          await updateDoc(doc(db, 'users', user.uid, 'weekly_tasks', task.id), missedUpdate);
        } catch (e) {}
      }
    });
  }, [user, weeklyTasksLoaded, profile?.weeklyServiceEnabled, profile?.weeklyServiceDay, profile?.weeklyServiceTime]);

  // Derived current weekly task
  const currentWeeklyTask = useMemo<WeeklyTask | null>(() => {
    const { week, year } = getWeekNumber(new Date());
    const found = weeklyTasks.find(
      (t) => t.id === `task_${year}_w${week}` || (t.weekNumber === week && t.year === year)
    );

    if (found) {
      if (found.completedAt || found.status === 'done') return { ...found, status: 'done' };
      if (found.status === 'skipped') return { ...found, status: 'skipped' };
      if (found.snoozedUntil && new Date().toISOString() < found.snoozedUntil) {
        return { ...found, status: 'upcoming' };
      }
      const isPastSchedule = new Date().toISOString() >= found.scheduledDate;
      return {
        ...found,
        status: isPastSchedule ? 'due' : 'upcoming'
      };
    }

    // Default placeholder while initial Firestore doc is created
    const focusIndex = ((week - 1) % SERVICE_FOCUS_ROUTINE.length + SERVICE_FOCUS_ROUTINE.length) % SERVICE_FOCUS_ROUTINE.length;
    const routine = SERVICE_FOCUS_ROUTINE[focusIndex];
    const sched = new Date();
    sched.setHours(10, 0, 0, 0);

    return {
      id: `task_${year}_w${week}`,
      weekNumber: week,
      year,
      title: `Week ${week} · Zippo service: ${routine.title.toLowerCase()}`,
      focus: routine.focus,
      status: 'due',
      scheduledDate: sched.toISOString(),
      steps: routine.steps.map((text, idx) => ({ id: `s_${idx + 1}`, text, checked: false })),
      safetyNote: routine.safetyNote,
      createdAt: new Date().toISOString()
    };
  }, [weeklyTasks]);

  // Derived past weekly tasks
  const pastWeeklyTasks = useMemo(() => {
    const { week, year } = getWeekNumber(new Date());
    return weeklyTasks
      .filter((t) => t.id !== `task_${year}_w${week}` && (t.weekNumber !== week || t.year !== year))
      .map((t) => {
        if (t.status !== 'done' && t.status !== 'skipped') {
          return { ...t, status: 'missed' as const };
        }
        return t;
      })
      .sort((a, b) => (b.scheduledDate || '').localeCompare(a.scheduledDate || ''));
  }, [weeklyTasks]);

  // Service streak: consecutive weeks serviced
  const serviceStreak = useMemo(() => {
    const { week, year } = getWeekNumber(new Date());
    let streak = 0;

    const doneWeeks = new Set<string>();
    weeklyTasks.forEach((t) => {
      if (t.status === 'done' || t.completedAt) {
        doneWeeks.add(`${t.year}_${t.weekNumber}`);
      }
    });
    services.forEach((s) => {
      if (s.serviceDate) {
        const d = new Date(s.serviceDate);
        if (!isNaN(d.getTime())) {
          const wn = getWeekNumber(d);
          doneWeeks.add(`${wn.year}_${wn.week}`);
        }
      }
    });

    if (doneWeeks.has(`${year}_${week}`)) {
      streak += 1;
    }

    let checkYear = year;
    let checkWeek = week - 1;
    if (checkWeek < 1) {
      checkYear -= 1;
      checkWeek = 52;
    }

    while (doneWeeks.has(`${checkYear}_${checkWeek}`)) {
      streak += 1;
      checkWeek -= 1;
      if (checkWeek < 1) {
        checkYear -= 1;
        checkWeek = 52;
      }
      if (streak > 52) break;
    }

    return streak;
  }, [weeklyTasks, services]);

  const toggleStepChecked = async (stepId: string) => {
    if (!currentWeeklyTask) return;
    const updatedSteps = currentWeeklyTask.steps.map((s) =>
      s.id === stepId ? { ...s, checked: !s.checked } : s
    );
    const updatedTask: WeeklyTask = {
      ...currentWeeklyTask,
      steps: updatedSteps,
      updatedAt: new Date().toISOString()
    };

    setWeeklyTasks((prev) => {
      const exists = prev.some((t) => t.id === updatedTask.id);
      return exists ? prev.map((t) => (t.id === updatedTask.id ? updatedTask : t)) : [updatedTask, ...prev];
    });
    triggerHaptic('light');

    if (user) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'weekly_tasks', updatedTask.id), updatedTask, { merge: true });
      } catch (err) {
        console.warn('Error saving step checked state:', err);
      }
    }
  };

  const buildFallbackTask = (taskId: string): WeeklyTask | null => {
    if (!taskId) return currentWeeklyTask;
    if (currentWeeklyTask && currentWeeklyTask.id === taskId) return currentWeeklyTask;
    const match = /^task_(\d+)_w(\d+)$/.exec(taskId);
    if (!match) return currentWeeklyTask;
    const parsedYear = parseInt(match[1], 10);
    const parsedWeek = parseInt(match[2], 10);
    const focusIndex =
      ((parsedWeek - 1) % SERVICE_FOCUS_ROUTINE.length + SERVICE_FOCUS_ROUTINE.length) %
      SERVICE_FOCUS_ROUTINE.length;
    const routine = SERVICE_FOCUS_ROUTINE[focusIndex];
    const nowIso = new Date().toISOString();
    return {
      id: taskId,
      ...(user?.uid ? { userId: user.uid } : {}),
      weekNumber: parsedWeek,
      year: parsedYear,
      title: `Week ${parsedWeek} · Zippo service: ${routine.title.toLowerCase()}`,
      focus: routine.focus,
      status: 'due',
      scheduledDate: nowIso,
      steps: routine.steps.map((text, idx) => ({ id: `s_${idx + 1}`, text, checked: false })),
      safetyNote: routine.safetyNote,
      createdAt: nowIso
    };
  };

  const markWeeklyTaskDone = async (taskId: string, checkedStepIds?: string[], notes?: string) => {
    const task = weeklyTasks.find((t) => t.id === taskId) || buildFallbackTask(taskId);
    if (!task) return;
    const resolvedTaskId = task.id;
    const now = new Date().toISOString();

    let steps = task.steps;
    if (checkedStepIds && checkedStepIds.length > 0) {
      steps = steps.map((s) => ({
        ...s,
        checked: checkedStepIds.includes(s.id) ? true : s.checked
      }));
    } else {
      steps = steps.map((s) => ({ ...s, checked: true }));
    }

    const updatedTask: WeeklyTask = {
      ...task,
      id: resolvedTaskId,
      steps,
      status: 'done',
      completedAt: now,
      notes: notes || task.notes || '',
      updatedAt: now
    };

    calendarDirtyRef.current = true;
    setWeeklyTasks((prev) => {
      const exists = prev.some((t) => t.id === resolvedTaskId);
      return exists ? prev.map((t) => (t.id === resolvedTaskId ? updatedTask : t)) : [updatedTask, ...prev];
    });

    if (user) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'weekly_tasks', resolvedTaskId), updatedTask, { merge: true });
      } catch (e) {
        console.warn('Error marking weekly task done:', e);
      }
    }

    // Automatically create a ServiceRecord in services subcollection
    await logService({
      serviceDate: now.split('T')[0],
      weekTitle: task.title,
      focus: task.focus,
      status: 'done',
      flintReplaced: task.focus.includes('flint') || (notes?.toLowerCase().includes('flint') ?? false),
      wickTrimmed: task.focus.includes('wick') || (notes?.toLowerCase().includes('wick') ?? false),
      rayonRepacked: task.focus.includes('cotton') || task.focus.includes('insert') || (notes?.toLowerCase().includes('cotton') ?? false),
      feltPadInspected: task.focus.includes('insert') || (notes?.toLowerCase().includes('felt') ?? false),
      chimneyCleaned: task.focus.includes('chimney') || task.focus.includes('deep clean') || (notes?.toLowerCase().includes('chimney') ?? false),
      checkedItems: steps.filter((s) => s.checked).map((s) => s.text),
      notes: notes || task.notes || ''
    });

    await cancelCurrentWeekServiceReminders(resolvedTaskId);
    triggerCelebration('Service Completed!', `${task.title} marked done ✓`);
  };

  const snoozeWeeklyTask = async (
    taskId: string,
    duration: '3h' | 'tomorrow',
    overrideSnoozedUntilIso?: string,
    skipNativeSchedule?: boolean
  ) => {
    const task = weeklyTasks.find((t) => t.id === taskId) || buildFallbackTask(taskId);
    if (!task) return;
    const resolvedTaskId = task.id;
    const now = Date.now();
    const snoozedUntil =
      overrideSnoozedUntilIso ||
      (duration === '3h'
        ? new Date(now + 3 * 3600 * 1000).toISOString()
        : new Date(now + 24 * 3600 * 1000).toISOString());

    const updatedTask: WeeklyTask = {
      ...task,
      id: resolvedTaskId,
      snoozedUntil,
      updatedAt: new Date().toISOString()
    };

    setWeeklyTasks((prev) => {
      const exists = prev.some((t) => t.id === resolvedTaskId);
      return exists ? prev.map((t) => (t.id === resolvedTaskId ? updatedTask : t)) : [updatedTask, ...prev];
    });
    if (!skipNativeSchedule) {
      triggerHaptic('light');
    }

    if (user) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'weekly_tasks', resolvedTaskId), updatedTask, { merge: true });
      } catch (e) {
        console.warn('Error snoozing weekly task:', e);
      }
    }

    if (!skipNativeSchedule) {
      await scheduleNativeSnooze({
        taskId: resolvedTaskId,
        focus: task.focus,
        delayMs: duration === '3h' ? 3 * 3600 * 1000 : 24 * 3600 * 1000
      });
    }
  };

  const skipWeeklyTask = async (taskId: string) => {
    const task = weeklyTasks.find((t) => t.id === taskId) || currentWeeklyTask;
    if (!task) return;
    const now = new Date().toISOString();
    const updatedTask: WeeklyTask = {
      ...task,
      status: 'skipped',
      updatedAt: now
    };

    setWeeklyTasks((prev) => {
      const exists = prev.some((t) => t.id === taskId);
      return exists ? prev.map((t) => (t.id === taskId ? updatedTask : t)) : [updatedTask, ...prev];
    });
    triggerHaptic('light');

    if (user) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'weekly_tasks', taskId), updatedTask, { merge: true });
      } catch (e) {
        console.warn('Error skipping weekly task:', e);
      }
    }
    await cancelCurrentWeekServiceReminders(task.id);
  };

  const updatePartReplaced = async (partId: 'flint' | 'wick' | 'cotton' | 'felt', date?: string) => {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const updated = parts.map((p) =>
      p.id === partId ? { ...p, lastReplacedDate: targetDate } : p
    );
    calendarDirtyRef.current = true;
    setParts(updated);
    try {
      localStorage.setItem('zippo_parts', JSON.stringify(updated));
    } catch (e) {}

    const partName = parts.find((p) => p.id === partId)?.name || 'Part';
    triggerCelebration(`${partName} Replaced!`, 'Reminder interval reset');

    if (user) {
      try {
        await setDoc(
          doc(db, 'users', user.uid, 'settings', 'parts'),
          { parts: updated, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      } catch (e) {
        console.warn('Error updating part replaced date:', e);
      }
    }
  };

  const updatePartInterval = async (partId: 'flint' | 'wick' | 'cotton' | 'felt', intervalDays: number) => {
    const updated = parts.map((p) =>
      p.id === partId ? { ...p, reminderIntervalDays: Math.max(1, intervalDays) } : p
    );
    calendarDirtyRef.current = true;
    setParts(updated);
    try {
      localStorage.setItem('zippo_parts', JSON.stringify(updated));
    } catch (e) {}

    if (user) {
      try {
        await setDoc(
          doc(db, 'users', user.uid, 'settings', 'parts'),
          { parts: updated, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      } catch (e) {
        console.warn('Error updating part interval:', e);
      }
    }
  };

  // Section 15a: Lighter Operations
  const setActiveLighter = async (lighterId: string) => {
    if (!user) return;
    calendarDirtyRef.current = true;
    await updateProfileSettings({ activeLighterId: lighterId });
    triggerHaptic('selection');
  };

  const addLighter = async (name: string, finish = 'Brushed Chrome'): Promise<string> => {
    if (!user) throw new Error('Must be signed in.');
    const id = 'lighter_' + Date.now();
    const now = new Date().toISOString();
    const newLighter: Lighter = {
      id,
      userId: user.uid,
      name: name.trim(),
      finish,
      isDefault: lighters.length === 0,
      parts: DEFAULT_PARTS,
      createdAt: now,
      updatedAt: now
    };

    setLighters((prev) => [...prev, newLighter]);
    triggerCelebration('Lighter Added!', name.trim());

    try {
      setSyncStatus('syncing');
      await setDoc(doc(db, 'users', user.uid, 'lighters', id), newLighter);
      if (lighters.length === 0) {
        await updateProfileSettings({ activeLighterId: id });
      }
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/lighters/${id}`);
    }
  };

  const editLighter = async (id: string, updates: Partial<Lighter>) => {
    if (!user) return;
    setLighters((prev) => prev.map((l) => (l.id === id ? { ...l, ...updates } : l)));
    triggerHaptic('light');

    try {
      setSyncStatus('syncing');
      await updateDoc(doc(db, 'users', user.uid, 'lighters', id), {
        ...updates,
        updatedAt: new Date().toISOString()
      });
      if (updates.name) {
        const associated = refills.filter((r) => r.lighterId === id);
        for (const r of associated) {
          updateDoc(doc(db, 'users', user.uid, 'refills', r.id), {
            lighterName: updates.name
          }).catch(() => {});
        }
      }
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/lighters/${id}`);
    }
  };

  const deleteLighter = async (id: string, refillAction: 'move' | 'delete', targetLighterId?: string) => {
    if (!user) return;
    const targetLighter = targetLighterId ? lighters.find((l) => l.id === targetLighterId) : null;
    const associatedRefills = refills.filter((r) => r.lighterId === id);

    for (const r of associatedRefills) {
      if (refillAction === 'move' && targetLighter) {
        await updateDoc(doc(db, 'users', user.uid, 'refills', r.id), {
          lighterId: targetLighter.id,
          lighterName: targetLighter.name,
          updatedAt: new Date().toISOString()
        }).catch((e) => console.warn('Error moving refill lighter:', e));
      } else if (refillAction === 'delete') {
        if (
          r.gcalEventId &&
          profile?.gcalCloudConnected &&
          profile?.gcalCloudCalendarId &&
          hasGoogleCalendarToken()
        ) {
          await deleteRefillCloudEvent(profile.gcalCloudCalendarId, r.gcalEventId).catch((e) =>
            console.warn('Error deleting refill event from Google Calendar:', e)
          );
        }
        await deleteDoc(doc(db, 'users', user.uid, 'refills', r.id)).catch((e) =>
          console.warn('Error deleting refill with lighter:', e)
        );
      }
    }

    setLighters((prev) => prev.filter((l) => l.id !== id));
    triggerHaptic('heavy');

    try {
      await deleteDoc(doc(db, 'users', user.uid, 'lighters', id));
      if (profile?.activeLighterId === id) {
        const remaining = lighters.filter((l) => l.id !== id);
        if (remaining.length > 0) {
          await updateProfileSettings({ activeLighterId: remaining[0].id });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/lighters/${id}`);
    }
  };

  const updateLighterPartReplaced = async (lighterId: string, partId: 'flint' | 'wick' | 'cotton' | 'felt', date?: string) => {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const targetLighter = lighters.find((l) => l.id === lighterId);
    const curParts = targetLighter?.parts?.length ? targetLighter.parts : DEFAULT_PARTS;
    const updatedParts = curParts.map((p) =>
      p.id === partId ? { ...p, lastReplacedDate: targetDate } : p
    );

    calendarDirtyRef.current = true;
    setLighters((prev) =>
      prev.map((l) => (l.id === lighterId ? { ...l, parts: updatedParts } : l))
    );

    if (activeLighter?.id === lighterId) {
      setParts(updatedParts);
    }

    triggerCelebration('Part Serviced!', `${partId.toUpperCase()} interval reset`);

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid, 'lighters', lighterId), {
          parts: updatedParts,
          updatedAt: new Date().toISOString()
        });
      } catch (e) {
        console.warn('Error updating lighter part:', e);
      }
    }
  };

  const updateLighterPartInterval = async (lighterId: string, partId: 'flint' | 'wick' | 'cotton' | 'felt', intervalDays: number) => {
    const targetLighter = lighters.find((l) => l.id === lighterId);
    const curParts = targetLighter?.parts?.length ? targetLighter.parts : DEFAULT_PARTS;
    const updatedParts = curParts.map((p) =>
      p.id === partId ? { ...p, reminderIntervalDays: Math.max(1, intervalDays) } : p
    );

    calendarDirtyRef.current = true;
    setLighters((prev) =>
      prev.map((l) => (l.id === lighterId ? { ...l, parts: updatedParts } : l))
    );

    if (activeLighter?.id === lighterId) {
      setParts(updatedParts);
    }

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid, 'lighters', lighterId), {
          parts: updatedParts,
          updatedAt: new Date().toISOString()
        });
      } catch (e) {
        console.warn('Error updating lighter part interval:', e);
      }
    }
  };

  // Section 15d: App Lock (Biometrics & Screen Lock)
  useEffect(() => {
    if (profile?.appLockEnabled && typeof window !== 'undefined') {
      const isNative = typeof (window as any).Capacitor !== 'undefined' && (window as any).Capacitor.isNativePlatform?.();
      if (isNative) {
        setIsAppLocked(true);
        registerAppLockListener(() => {
          setIsAppLocked(true);
        });
        initAppLockBackgroundWatcher(true);
      }
    } else {
      setIsAppLocked(false);
    }
  }, [profile?.appLockEnabled]);

  const unlockApp = async (): Promise<boolean> => {
    const ok = await authenticateWithBiometrics('Unlock Zippo Refill Tracker');
    if (ok) {
      setIsAppLocked(false);
      return true;
    }
    return false;
  };

  const lockApp = () => {
    if (profile?.appLockEnabled) {
      setIsAppLocked(true);
    }
  };

  // Section 15b: Backup & Restore
  const exportBackupJson = (): string => {
    const sanitizedProfile = profile ? { ...profile } : null;
    if (sanitizedProfile) {
      delete sanitizedProfile.passwordHash;
      delete sanitizedProfile.passwordSalt;
      delete (sanitizedProfile as any).bottlePassword;
    }

    const payload = {
      app: 'Zippo Refill Tracker',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: sanitizedProfile,
      bottles: rawBottles,
      lighters,
      refills,
      services,
      weeklyTasks,
      parts,
      layoutSettings
    };

    return JSON.stringify(payload, null, 2);
  };

  const importBackupJson = async (jsonData: string) => {
    if (!user) throw new Error('Must be signed in to import backup.');
    const data = JSON.parse(jsonData);
    if (!data || typeof data !== 'object') throw new Error('Invalid JSON backup file.');

    let refillCount = 0;
    let bottleCount = 0;
    let lighterCount = 0;
    let serviceCount = 0;

    // Lighters
    if (Array.isArray(data.lighters)) {
      for (const item of data.lighters) {
        if (item && item.id && !lighters.some((l) => l.id === item.id)) {
          await setDoc(doc(db, 'users', user.uid, 'lighters', item.id), {
            ...item,
            userId: user.uid,
            updatedAt: new Date().toISOString()
          });
          lighterCount++;
        }
      }
    }

    // Bottles
    if (Array.isArray(data.bottles)) {
      for (const item of data.bottles) {
        if (item && item.id && !rawBottles.some((b) => b.id === item.id)) {
          await setDoc(doc(db, 'users', user.uid, 'bottles', item.id), {
            ...item,
            userId: user.uid,
            updatedAt: new Date().toISOString()
          });
          bottleCount++;
        }
      }
    }

    // Refills
    if (Array.isArray(data.refills)) {
      for (const item of data.refills) {
        if (item && typeof item.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(item.id) && !refills.some((r) => r.id === item.id)) {
          const nowIso = new Date().toISOString();
          const parsedMl = Number(item.amountMl);
          const safeMl = Number.isFinite(parsedMl)
            ? Math.max(1, Math.min(130, Number(parsedMl.toFixed(2))))
            : 9;
          const parsedTs = new Date(item.timestamp || nowIso);
          const safeTs = isNaN(parsedTs.getTime()) ? nowIso : parsedTs.toISOString();
          const parsedCreated = new Date(item.createdAt || safeTs);
          const safeCreated = isNaN(parsedCreated.getTime()) ? safeTs : parsedCreated.toISOString();

          await setDoc(doc(db, 'users', user.uid, 'refills', item.id), {
            id: item.id,
            userId: user.uid,
            bottleId: typeof item.bottleId === 'string' ? item.bottleId.slice(0, 128) : 'unassigned',
            bottleName: typeof item.bottleName === 'string' ? item.bottleName.slice(0, 128) : 'Default Bottle',
            lighterId: typeof item.lighterId === 'string' ? item.lighterId.slice(0, 128) : 'lighter_default',
            lighterName: typeof item.lighterName === 'string' ? item.lighterName.slice(0, 128) : 'Standard Zippo',
            amountMl: safeMl,
            timestamp: safeTs,
            notes: typeof item.notes === 'string' ? item.notes.slice(0, 500) : '',
            ...(typeof item.gcalEventId === 'string' ? { gcalEventId: item.gcalEventId.slice(0, 256) } : {}),
            createdAt: safeCreated,
            updatedAt: nowIso
          });
          refillCount++;
        }
      }
    }

    // Services
    if (Array.isArray(data.services)) {
      for (const item of data.services) {
        if (item && item.id && !services.some((s) => s.id === item.id)) {
          await setDoc(doc(db, 'users', user.uid, 'services', item.id), {
            ...item,
            userId: user.uid,
            updatedAt: new Date().toISOString()
          });
          serviceCount++;
        }
      }
    }

    return {
      refills: refillCount,
      bottles: bottleCount,
      lighters: lighterCount,
      services: serviceCount
    };
  };

  const calendarSyncInput = useMemo<CalendarSyncInput>(
    () => ({
      uid: user?.uid || null,
      profile,
      activeBottle,
      bottles,
      refills,
      parts,
      activeLighter,
      weeklyTasks,
      currentWeeklyTask
    }),
    [
      user?.uid,
      profile,
      activeBottle,
      bottles,
      refills,
      parts,
      activeLighter,
      weeklyTasks,
      currentWeeklyTask
    ]
  );

  const latestCalendarSyncInputRef = useRef<CalendarSyncInput>(calendarSyncInput);
  latestCalendarSyncInputRef.current = calendarSyncInput;

  const syncCalendarNow = async (): Promise<DeviceCalendarState> => {
    calendarDirtyRef.current = false;
    return syncGoogleCalendarNow(latestCalendarSyncInputRef.current);
  };

  const repairDeviceCalendar = async (): Promise<{
    linkedCount: number;
    duplicatesRemoved: number;
    state: DeviceCalendarState;
  }> => {
    return repairDeviceCalendarEvents(latestCalendarSyncInputRef.current);
  };

  const runFullCloudSyncPass = async (params: {
    calendarId: string;
    calendarName: string;
    syncWeekly: boolean;
    syncRefills: boolean;
    weeklyServiceEnabled: boolean;
    weeklyServiceDay: number;
    weeklyServiceTime: string;
    removeRefillEvents?: boolean;
  }): Promise<{ weeklySynced: boolean; refillsSynced: number; refillsRemoved: number }> => {
    if (!user) throw new Error('Must be signed in.');

    const { calendarId, calendarName, syncWeekly, syncRefills } = params;
    const prefetchedEvents = await findMarkedCloudEvents(calendarId);
    const wantWeeklyEvent = syncWeekly && params.weeklyServiceEnabled;

    const nextWeeklyEventId = await syncWeeklyServiceCloudEvent({
      calendarId,
      existingEventId: profile?.gcalCloudWeeklyEventId,
      enabled: wantWeeklyEvent,
      weeklyServiceDay: params.weeklyServiceDay,
      weeklyServiceTime: params.weeklyServiceTime,
      currentWeeklyTask,
      prefetchedEvents
    });

    let refillsSynced = 0;
    let refillsRemoved = 0;
    const activeRefillIds = new Set(refills.map((r) => r.id));

    if (syncRefills) {
      for (const refill of refills) {
        const eventId = await upsertRefillCloudEvent(calendarId, refill, prefetchedEvents);
        if (eventId) {
          refillsSynced++;
          if (eventId !== refill.gcalEventId) {
            refillsRef.current = refillsRef.current.map((r) =>
              r.id === refill.id ? { ...r, gcalEventId: eventId } : r
            );
            setRefills((prev) =>
              prev.map((r) => (r.id === refill.id ? { ...r, gcalEventId: eventId } : r))
            );
            await updateDoc(doc(db, 'users', user.uid, 'refills', refill.id), {
              gcalEventId: eventId
            }).catch(() => {});
          }
        }
      }

      // Clean up any stale marked cloud refill events whose refill was deleted while sync was paused
      for (const ev of prefetchedEvents) {
        if (!ev.id) continue;
        const desc = ev.description || '';
        const match = desc.match(/Event Key:\s*refill:([^\s\n]+)/);
        if (match && match[1] && !activeRefillIds.has(match[1].trim())) {
          await deleteRefillCloudEvent(calendarId, ev.id).catch(() => {});
          refillsRemoved++;
        }
      }
    } else if (params.removeRefillEvents) {
      for (const refill of refills) {
        if (refill.gcalEventId) {
          await deleteRefillCloudEvent(calendarId, refill.gcalEventId);
          refillsRemoved++;
          refillsRef.current = refillsRef.current.map((r) =>
            r.id === refill.id ? { ...r, gcalEventId: '' } : r
          );
          setRefills((prev) =>
            prev.map((r) => (r.id === refill.id ? { ...r, gcalEventId: '' } : r))
          );
          await updateDoc(doc(db, 'users', user.uid, 'refills', refill.id), {
            gcalEventId: ''
          }).catch(() => {});
        }
      }
    }

    const nowIso = new Date().toISOString();
    await updateProfileSettings({
      gcalCloudConnected: true,
      gcalCloudCalendarId: calendarId,
      gcalCloudCalendarName: calendarName,
      gcalCloudWeeklyEventId: nextWeeklyEventId || '',
      gcalCloudSyncWeekly: syncWeekly,
      gcalCloudSyncRefills: syncRefills,
      gcalCloudLastSyncedAt: nowIso
    });

    await setDoc(
      doc(db, 'users', user.uid, 'settings', 'calendar'),
      {
        cloudCalendarId: calendarId.slice(0, 256),
        cloudCalendarName: calendarName.slice(0, 256),
        cloudWeeklyEventId: (nextWeeklyEventId || '').slice(0, 256),
        updatedAt: nowIso
      },
      { merge: true }
    ).catch(() => {});

    return {
      weeklySynced: Boolean(nextWeeklyEventId),
      refillsSynced,
      refillsRemoved
    };
  };

  const syncCloudGoogleCalendar = async (options?: {
    syncWeekly?: boolean;
    syncRefills?: boolean;
    overrideWeeklyEnabled?: boolean;
    overrideWeeklyDay?: number;
    overrideWeeklyTime?: string;
    removeRefillEvents?: boolean;
  }): Promise<{ weeklySynced: boolean; refillsSynced: number; refillsRemoved: number }> => {
    if (!user) throw new Error('Must be signed in.');

    const { calendarId, calendarName } = await ensureZippoTrackerCalendar(
      profile?.gcalCloudCalendarId
    );

    return runFullCloudSyncPass({
      calendarId,
      calendarName,
      syncWeekly: options?.syncWeekly ?? (profile?.gcalCloudSyncWeekly ?? true),
      syncRefills: options?.syncRefills ?? (profile?.gcalCloudSyncRefills ?? false),
      weeklyServiceEnabled: options?.overrideWeeklyEnabled ?? (profile?.weeklyServiceEnabled ?? true),
      weeklyServiceDay: options?.overrideWeeklyDay ?? (profile?.weeklyServiceDay ?? 6),
      weeklyServiceTime: options?.overrideWeeklyTime ?? (profile?.weeklyServiceTime || '10:00'),
      removeRefillEvents: options?.removeRefillEvents
    });
  };

  const connectCloudGoogleCalendar = async (): Promise<{
    calendarName: string;
    weeklySynced: boolean;
    refillsSynced: number;
  }> => {
    if (!user) throw new Error('Must be signed in.');
    await connectGoogleCalendarOAuth(user.email);

    // Never create the same events in both places: disable Phone Device sync if active on Android
    if (Capacitor.isNativePlatform() && getDeviceCalendarState(user.uid).connected) {
      await disconnectGoogleCalendar(user.uid).catch(() => {});
    }

    const { calendarId, calendarName } = await ensureZippoTrackerCalendar(
      profile?.gcalCloudCalendarId
    );

    // Run a full re-sync right after reconnect
    const res = await runFullCloudSyncPass({
      calendarId,
      calendarName,
      syncWeekly: profile?.gcalCloudSyncWeekly ?? true,
      syncRefills: profile?.gcalCloudSyncRefills ?? false,
      weeklyServiceEnabled: profile?.weeklyServiceEnabled ?? true,
      weeklyServiceDay: profile?.weeklyServiceDay ?? 6,
      weeklyServiceTime: profile?.weeklyServiceTime || '10:00'
    });

    return {
      calendarName,
      weeklySynced: res.weeklySynced,
      refillsSynced: res.refillsSynced
    };
  };

  const repairCloudCalendar = async (): Promise<{
    linkedCount: number;
    duplicatesRemoved: number;
  }> => {
    if (!user) throw new Error('Must be signed in.');
    if (!hasGoogleCalendarToken()) {
      markGoogleCalendarTokenExpired('Calendar sync paused. Tap to reconnect');
      throw new Error('Calendar sync paused. Tap to reconnect');
    }

    const { calendarId, calendarName } = await ensureZippoTrackerCalendar(
      profile?.gcalCloudCalendarId
    );
    const result = await repairCloudCalendarEvents(calendarId, refills);

    for (const refill of refills) {
      const mappedId = result.refillEventMap[refill.id];
      if (mappedId && mappedId !== refill.gcalEventId) {
        refillsRef.current = refillsRef.current.map((r) =>
          r.id === refill.id ? { ...r, gcalEventId: mappedId } : r
        );
        setRefills((prev) =>
          prev.map((r) => (r.id === refill.id ? { ...r, gcalEventId: mappedId } : r))
        );
        await updateDoc(doc(db, 'users', user.uid, 'refills', refill.id), {
          gcalEventId: mappedId
        }).catch(() => {});
      }
    }

    const nowIso = new Date().toISOString();
    await updateProfileSettings({
      gcalCloudCalendarId: calendarId,
      gcalCloudCalendarName: calendarName,
      ...(result.weeklyEventId ? { gcalCloudWeeklyEventId: result.weeklyEventId } : {}),
      gcalCloudLastSyncedAt: nowIso
    });

    await setDoc(
      doc(db, 'users', user.uid, 'settings', 'calendar'),
      {
        cloudCalendarId: calendarId.slice(0, 256),
        cloudCalendarName: calendarName.slice(0, 256),
        ...(result.weeklyEventId ? { cloudWeeklyEventId: result.weeklyEventId.slice(0, 256) } : {}),
        updatedAt: nowIso
      },
      { merge: true }
    ).catch(() => {});

    return {
      linkedCount: result.linkedCount,
      duplicatesRemoved: result.duplicatesRemoved
    };
  };

  const disconnectCloudGoogleCalendar = async (removeEvents = false): Promise<number> => {
    if (!user) return 0;
    let removedCount = 0;

    if (removeEvents && profile?.gcalCloudCalendarId) {
      removedCount = await deleteAllTrackedCloudEvents(
        profile.gcalCloudCalendarId,
        profile.gcalCloudWeeklyEventId,
        refills
      );
      for (const refill of refills) {
        if (refill.gcalEventId) {
          refillsRef.current = refillsRef.current.map((r) =>
            r.id === refill.id ? { ...r, gcalEventId: '' } : r
          );
          setRefills((prev) =>
            prev.map((r) => (r.id === refill.id ? { ...r, gcalEventId: '' } : r))
          );
          await updateDoc(doc(db, 'users', user.uid, 'refills', refill.id), {
            gcalEventId: ''
          }).catch(() => {});
        }
      }
    }

    clearGoogleCalendarSession();
    await updateProfileSettings({
      gcalCloudConnected: false,
      ...(removeEvents ? { gcalCloudWeeklyEventId: '' } : {})
    });
    return removedCount;
  };

  // Run Google Calendar sync immediately after relevant state mutations
  useEffect(() => {
    if (!user || loading || !profile) return;
    if (!calendarDirtyRef.current) return;
    const timer = setTimeout(() => {
      if (calendarDirtyRef.current) {
        calendarDirtyRef.current = false;
        syncGoogleCalendarNow(latestCalendarSyncInputRef.current).catch(() => {});
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [user, loading, calendarSyncInput]);

  // Debounced Google Calendar sync on app open / resume (at most once every 10 minutes)
  useEffect(() => {
    if (!user || loading || !profile || !Capacitor.isNativePlatform()) return;

    syncGoogleCalendarIfDue(latestCalendarSyncInputRef.current).catch(() => {});

    const handleFocus = () => {
      syncGoogleCalendarIfDue(latestCalendarSyncInputRef.current).catch(() => {});
    };
    window.addEventListener('focus', handleFocus);

    let cleanupAppListener: (() => void) | undefined;
    import('@capacitor/app')
      .then(({ App }) => {
        const listener = App.addListener('appStateChange', (state) => {
          if (state.isActive) {
            syncGoogleCalendarIfDue(latestCalendarSyncInputRef.current).catch(() => {});
          }
        });
        cleanupAppListener = () => {
          listener.then((l) => l.remove()).catch(() => {});
        };
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('focus', handleFocus);
      if (cleanupAppListener) cleanupAppListener();
    };
  }, [user?.uid, loading, Boolean(profile)]);

  // Sync background Done / Snooze notification actions tapped while app was closed (or running)
  const latestActionHandlersRef = useRef({
    markWeeklyTaskDone,
    snoozeWeeklyTask,
    currentWeeklyTask,
    weeklyTasks
  });
  latestActionHandlersRef.current = {
    markWeeklyTaskDone,
    snoozeWeeklyTask,
    currentWeeklyTask,
    weeklyTasks
  };

  useEffect(() => {
    if (!user || loading || !Capacitor.isNativePlatform()) return;

    const applyAction = async (action: PendingBackgroundReminderAction) => {
      const targetTaskId =
        action.taskId ||
        action.weekKey ||
        latestActionHandlersRef.current.currentWeeklyTask?.id;
      if (!targetTaskId) return;

      const existing = latestActionHandlersRef.current.weeklyTasks.find(
        (t) => t.id === targetTaskId
      );

      if (action.type === 'done') {
        if (existing?.status === 'done') return;
        await latestActionHandlersRef.current.markWeeklyTaskDone(
          targetTaskId,
          undefined,
          'Marked done from notification'
        );
      } else if (action.type === 'snooze') {
        if (existing?.status === 'done' || existing?.status === 'skipped') return;
        const snoozeIso = action.snoozedUntilMillis
          ? new Date(action.snoozedUntilMillis).toISOString()
          : undefined;
        await latestActionHandlersRef.current.snoozeWeeklyTask(
          targetTaskId,
          '3h',
          snoozeIso,
          Boolean(action.snoozedUntilMillis)
        );
      }
    };

    const syncPending = async () => {
      const queued = await drainPendingBackgroundReminderActions();
      for (const action of queued) {
        await applyAction(action);
      }
    };

    syncPending().catch(() => {});

    const cleanupNotif = setupNotificationListeners({
      onDone: (action) => {
        if (action) {
          drainPendingBackgroundReminderActions()
            .then(async (queued) => {
              if (queued.length > 0) {
                for (const q of queued) await applyAction(q);
              } else {
                await applyAction(action);
              }
            })
            .catch(() => {});
        }
      },
      onSnooze: (action) => {
        if (action) {
          drainPendingBackgroundReminderActions()
            .then(async (queued) => {
              if (queued.length > 0) {
                for (const q of queued) await applyAction(q);
              } else {
                await applyAction(action);
              }
            })
            .catch(() => {});
        }
      }
    });

    const handleFocus = () => {
      syncPending().catch(() => {});
    };
    window.addEventListener('focus', handleFocus);

    let cleanupAppState: (() => void) | undefined;
    import('@capacitor/app')
      .then(({ App }) => {
        const listener = App.addListener('appStateChange', (state) => {
          if (state.isActive) {
            syncPending().catch(() => {});
          }
        });
        cleanupAppState = () => {
          listener.then((l) => l.remove()).catch(() => {});
        };
      })
      .catch(() => {});

    return () => {
      cleanupNotif();
      window.removeEventListener('focus', handleFocus);
      if (cleanupAppState) cleanupAppState();
    };
  }, [user?.uid, loading]);

  return (
    <DataContext.Provider
      value={{
        profile,
        bottles,
        activeBottle,
        lighters,
        activeLighter,
        setActiveLighter,
        addLighter,
        editLighter,
        deleteLighter,
        refills,
        services,
        syncStatus,
        loading,
        layoutSettings,
        celebration,
        triggerCelebration,
        dismissCelebration,
        saveLayoutSettings,
        resetLayoutSettings,
        addRefill,
        editRefill,
        deleteRefill,
        addBottle,
        editBottle,
        deleteBottle,
        currentWeeklyTask,
        pastWeeklyTasks,
        serviceStreak,
        parts,
        toggleStepChecked,
        markWeeklyTaskDone,
        snoozeWeeklyTask,
        skipWeeklyTask,
        updatePartReplaced,
        updatePartInterval,
        updateLighterPartReplaced,
        updateLighterPartInterval,
        setActiveBottle,
        logService,
        updateProfileSettings,
        isAppLocked,
        unlockApp,
        lockApp,
        exportBackupJson,
        importBackupJson,
        calendarSyncInput,
        syncCalendarNow,
        repairDeviceCalendar,
        repairCloudCalendar,
        connectCloudGoogleCalendar,
        syncCloudGoogleCalendar,
        disconnectCloudGoogleCalendar
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within DataProvider');
  }
  return context;
}
