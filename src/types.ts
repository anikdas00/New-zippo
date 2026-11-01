export type ThemeMode = 'light' | 'dark' | 'system';

export type SyncStatus = 'synced' | 'syncing' | 'offline';

export type ActiveView = 'home' | 'insights' | 'bottles' | 'service' | 'layout' | 'settings';

export type TimePeriod = '7d' | '30d' | '90d' | 'all';

export interface LayoutItemConfig {
  id: string;
  label: string;
  visible: boolean;
  width: 'half' | 'full';
  canHide: boolean;
}

export interface CelebrationState {
  isOpen: boolean;
  message: string;
  subMessage?: string;
}

export interface UserProfile {
  id: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  theme: ThemeMode;
  defaultRefillAmount: number; // default 9 ML
  currencySymbol: string; // default '৳'
  monthlyBudget?: number;
  motionEnabled: boolean;
  weeklyServiceEnabled: boolean;
  weeklyServiceDay: number; // 0 = Sunday, 1 = Monday, etc.
  weeklyServiceTime: string; // "20:00"
  remindersCount: 2 | 3;
  aiEnabled: boolean;
  bottlePassword?: string; // legacy or plain reference if any
  passwordHash?: string; // Salted PBKDF2 hash
  passwordSalt?: string; // Salt hex
  setupCompleted?: boolean;
  sectionOrder?: string[];
  layoutSettings?: LayoutItemConfig[];
  activeBottleId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RefillRecord {
  id: string;
  userId: string;
  bottleId: string;
  bottleName: string;
  amountMl: number;
  timestamp: string; // ISO date-time of the device
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FuelBottle {
  id: string;
  userId: string;
  bottleNumber: number; // 1, 2, 3...
  name: string;
  brand: string;
  sizeMl: number; // default 130 ML
  totalCapacityMl: number; // equal to sizeMl
  startingFuelMl: number; // fuel in it at the start (full by default)
  currentLevelMl: number; // startingFuelMl - sum(refills)
  price: number; // required
  pricePaid?: number;
  startDate: string; // ISO date and time
  endDate: string | null; // null or "In use" when active, ISO string when finished
  purchaseDate?: string;
  isArchived: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServiceRecord {
  id: string;
  userId: string;
  serviceDate: string; // ISO string or YYYY-MM-DD
  flintReplaced: boolean;
  wickTrimmed: boolean;
  rayonRepacked: boolean;
  feltPadInspected: boolean;
  chimneyCleaned: boolean;
  notes?: string;
  createdAt?: string;
}

export interface DailyTip {
  id: string;
  title: string;
  content: string;
  category: 'evaporation' | 'wick' | 'flint' | 'cotton' | 'safety';
}

export interface SectionConfig {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
}
