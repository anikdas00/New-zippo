import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy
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
  CelebrationState
} from '../types';
import { triggerHaptic } from '../utils/haptics';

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
  addRefill: (amountMl: number, notes?: string) => Promise<void>;
  editRefill: (id: string, amountMl: number, timestamp: string, notes?: string) => Promise<void>;
  deleteRefill: (id: string) => Promise<void>;
  addBottle: (bottle: Omit<FuelBottle, 'id' | 'userId' | 'bottleNumber' | 'isArchived' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  editBottle: (id: string, updates: Partial<FuelBottle>) => Promise<void>;
  deleteBottle: (id: string) => Promise<void>;
  setActiveBottle: (id: string) => Promise<void>;
  logService: (service: Omit<ServiceRecord, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  updateProfileSettings: (settings: Partial<UserProfile>) => Promise<void>;
}

const DataContext = createContext<DataContextType | null>(null);

const DEFAULT_PROFILE: Omit<UserProfile, 'id' | 'email' | 'displayName' | 'photoURL'> = {
  theme: 'system',
  defaultRefillAmount: 9,
  currencySymbol: '৳',
  motionEnabled: true,
  weeklyServiceEnabled: true,
  weeklyServiceDay: 0, // Sunday
  weeklyServiceTime: '20:00',
  remindersCount: 2,
  aiEnabled: true,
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
      setLoading(false);
      return;
    }

    setLoading(true);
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

    // 2. Bottles Subcollection
    const bottlesCol = collection(db, 'users', userId, 'bottles');
    const unsubBottles = onSnapshot(
      bottlesCol,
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

    // 3. Refills Subcollection
    const refillsCol = collection(db, 'users', userId, 'refills');
    const refillsQuery = query(refillsCol, orderBy('timestamp', 'desc'));
    const unsubRefills = onSnapshot(
      refillsQuery,
      (snap) => {
        const refillList: RefillRecord[] = [];
        snap.forEach((docSnap) => {
          refillList.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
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

    // 4. Services Subcollection
    const servicesCol = collection(db, 'users', userId, 'services');
    const servicesQuery = query(servicesCol, orderBy('serviceDate', 'desc'));
    const unsubServices = onSnapshot(
      servicesQuery,
      (snap) => {
        const serviceList: ServiceRecord[] = [];
        snap.forEach((docSnap) => {
          serviceList.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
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

    return () => {
      unsubProfile();
      unsubBottles();
      unsubRefills();
      unsubServices();
      unsubLayout();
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

  // Add Refill
  const addRefill = async (amountMl: number, notes?: string) => {
    if (!user) throw new Error('Must be signed in to log a refill.');
    const now = new Date().toISOString();
    const refillId = 'refill_' + Date.now();
    const currentBottle = activeBottle;

    const newRefill: RefillRecord = {
      id: refillId,
      userId: user.uid,
      bottleId: currentBottle?.id || 'unassigned',
      bottleName: currentBottle ? `Bottle #${currentBottle.bottleNumber}` : 'Default Bottle',
      amountMl: Math.max(0, Number(amountMl)),
      timestamp: now,
      notes: notes || '',
      createdAt: now,
      updatedAt: now
    };

    // Optimistic UI updates
    setRefills((prev) => [newRefill, ...prev]);
    triggerCelebration('Refill Logged!', `${Number(amountMl).toFixed(1)} ML added`);

    try {
      setSyncStatus('syncing');
      await setDoc(doc(db, 'users', user.uid, 'refills', refillId), newRefill);
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/refills/${refillId}`);
    }
  };

  const editRefill = async (id: string, amountMl: number, timestamp: string, notes?: string) => {
    if (!user) return;
    setRefills((prev) =>
      prev.map((r) => (r.id === id ? { ...r, amountMl, timestamp, notes: notes || '' } : r))
    );
    triggerHaptic('light');

    try {
      setSyncStatus('syncing');
      await updateDoc(doc(db, 'users', user.uid, 'refills', id), {
        amountMl,
        timestamp,
        notes: notes || '',
        updatedAt: new Date().toISOString()
      });
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/refills/${id}`);
    }
  };

  const deleteRefill = async (id: string) => {
    if (!user) return;
    setRefills((prev) => prev.filter((r) => r.id !== id));
    triggerHaptic('heavy');

    try {
      setSyncStatus('syncing');
      await deleteDoc(doc(db, 'users', user.uid, 'refills', id));
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/refills/${id}`);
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
    if (prevActive) {
      try {
        await updateDoc(doc(db, 'users', user.uid, 'bottles', prevActive.id), {
          endDate: bottleData.startDate || now,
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

    setRawBottles((prev) => [newBottle, ...prev]);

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
    setProfile((prev) => (prev ? { ...prev, ...settings } : null));

    try {
      setSyncStatus('syncing');
      await updateDoc(doc(db, 'users', user.uid), {
        ...settings,
        updatedAt: new Date().toISOString()
      });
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

  return (
    <DataContext.Provider
      value={{
        profile,
        bottles,
        activeBottle,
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
        setActiveBottle,
        logService,
        updateProfileSettings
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
