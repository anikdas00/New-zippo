import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Check,
  RefreshCw,
  Trash2,
  Link2Off,
  ExternalLink,
  Download,
  AlertCircle,
  ChevronDown,
  Settings as SettingsIcon,
  Wrench,
  Smartphone
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import type { DeviceCalendar } from '@capacitor/calendar';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { TypedVerificationModal } from './TypedVerificationModal';
import { CalendarConfirmModal } from './CalendarConfirmModal';
import {
  getDeviceCalendarState,
  saveDeviceCalendarState,
  subscribeCalendarState,
  getCalendarToggleDefaults,
  requestCalendarPermissionsAccess,
  checkCalendarPermissionsStatus,
  fetchWritableCalendars,
  disconnectGoogleCalendar,
  removeAllAppCreatedCalendarEvents,
  openPhoneAppSettings,
  computeDesiredCalendarEvents,
  buildGoogleCalendarTemplateUrl,
  exportZippoIcsFile,
  type DeviceCalendarState
} from '../utils/calendarSync';
import {
  getGoogleCalendarSessionState,
  subscribeGoogleCalendarSession,
  clearGoogleCalendarError,
  markGoogleCalendarTokenExpired,
  ZIPPO_TRACKER_CALENDAR_NAME,
  type GoogleCalendarSessionState
} from '../utils/googleCalendarApi';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface CloudConfirmDialogState {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  secondaryActionLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
  onSecondaryAction?: () => Promise<void>;
}

export function GoogleCalendarCard() {
  const { user } = useAuth();
  const {
    profile,
    refills,
    updateProfileSettings,
    calendarSyncInput,
    syncCalendarNow,
    repairDeviceCalendar,
    repairCloudCalendar,
    connectCloudGoogleCalendar,
    syncCloudGoogleCalendar,
    disconnectCloudGoogleCalendar
  } = useData();
  const { showToast } = useToast();

  const isNative = Capacitor.isNativePlatform();
  const toggles = getCalendarToggleDefaults(profile);

  // ------------------------------------------------------------------
  // 1. Main Sync: Phone Device Calendar (Android) & Local Export (Web)
  // ------------------------------------------------------------------
  const [deviceState, setDeviceState] = useState<DeviceCalendarState>(() =>
    getDeviceCalendarState(user?.uid)
  );
  const [permStatus, setPermStatus] = useState<{
    granted: boolean;
    readCalendar: string;
    writeCalendar: string;
  }>({ granted: false, readCalendar: 'prompt', writeCalendar: 'prompt' });

  const [connectingDevice, setConnectingDevice] = useState(false);
  const [syncingDevice, setSyncingDevice] = useState(false);
  const [repairingDevice, setRepairingDevice] = useState(false);
  const [exportingIcs, setExportingIcs] = useState(false);
  const [availableCalendars, setAvailableCalendars] = useState<DeviceCalendar[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState<string>('');
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  // ------------------------------------------------------------------
  // 2. Optional Extra (Off by Default): Google Calendar Cloud API Sync
  // ------------------------------------------------------------------
  const [cloudSession, setCloudSession] = useState<GoogleCalendarSessionState>(() =>
    getGoogleCalendarSessionState()
  );
  const [cloudConnecting, setCloudConnecting] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudConfirm, setCloudConfirm] = useState<CloudConfirmDialogState | null>(null);
  const [showCloudExtra, setShowCloudExtra] = useState<boolean>(
    () => Boolean(profile?.gcalCloudConnected)
  );

  useEffect(() => {
    setCloudSession(getGoogleCalendarSessionState());
    return subscribeGoogleCalendarSession(() => {
      setCloudSession(getGoogleCalendarSessionState());
    });
  }, []);

  const isCloudConnected = Boolean(profile?.gcalCloudConnected);
  const cloudSyncWeekly = profile?.gcalCloudSyncWeekly ?? true;
  const cloudSyncRefills = profile?.gcalCloudSyncRefills ?? false;
  const syncedRefillsCount = useMemo(
    () => refills.filter((r) => Boolean(r.gcalEventId)).length,
    [refills]
  );
  const serviceDayLabel = DAYS[profile?.weeklyServiceDay ?? 6] || 'Saturday';
  const serviceTimeLabel = profile?.weeklyServiceTime || '10:00';

  const needsReconnect = isCloudConnected && (!cloudSession.hasToken || cloudSession.tokenExpired);
  const activeCloudError = cloudSession.lastError;

  useEffect(() => {
    if (isCloudConnected || activeCloudError) {
      setShowCloudExtra(true);
    }
  }, [isCloudConnected, activeCloudError]);

  const refreshDeviceState = async () => {
    setDeviceState(getDeviceCalendarState(user?.uid));
    if (isNative) {
      const perm = await checkCalendarPermissionsStatus();
      setPermStatus(perm);
      if (perm.granted) setPermissionBlocked(false);
    }
  };

  useEffect(() => {
    refreshDeviceState();
    const unsub = subscribeCalendarState(() => {
      setDeviceState(getDeviceCalendarState(user?.uid));
    });
    const onFocus = () => {
      refreshDeviceState();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      unsub();
      window.removeEventListener('focus', onFocus);
    };
  }, [user?.uid]);

  const handleDeviceConnectClick = async () => {
    if (!isNative) return;
    setConnectingDevice(true);
    setConnectError(null);
    setPermissionBlocked(false);

    try {
      const perm = await requestCalendarPermissionsAccess();
      setPermStatus(perm);

      if (!perm.granted) {
        setPermissionBlocked(true);
        const msg =
          'Calendar permission was denied. Allow Calendar access in phone app settings to sync events.';
        setConnectError(msg);
        showToast(msg, 'error');
        return;
      }

      const { calendars, preselectedId } = await fetchWritableCalendars(user?.email);
      if (calendars.length === 0) {
        setConnectError(
          'No writable calendar was found on this device. Check your Google account sync in phone settings.'
        );
        return;
      }

      setAvailableCalendars(calendars);
      setSelectedCalendarId(
        deviceState.calendarId && calendars.some((c) => c.id === deviceState.calendarId)
          ? deviceState.calendarId
          : preselectedId || calendars[0].id
      );
      setShowCalendarPicker(true);
    } catch (err: any) {
      const msg = err?.message || 'Unable to read calendars from this device.';
      setConnectError(msg);
      showToast(msg, 'error');
    } finally {
      setConnectingDevice(false);
    }
  };

  const handleConfirmCalendarSelection = async () => {
    const chosen = availableCalendars.find((c) => c.id === selectedCalendarId);
    if (!chosen) return;

    // Never create the same events in both places: disable optional Cloud API sync if enabled
    if (isCloudConnected) {
      await disconnectCloudGoogleCalendar(false).catch(() => {});
    }

    const current = getDeviceCalendarState(user?.uid);
    saveDeviceCalendarState(user?.uid, {
      ...current,
      connected: true,
      calendarId: chosen.id,
      calendarName: chosen.displayName || chosen.name,
      lastError: null
    });

    setShowCalendarPicker(false);
    setConnectError(null);
    setSyncingDevice(true);
    try {
      const next = await syncCalendarNow();
      setDeviceState(next);
      if (next.lastError) {
        showToast(next.lastError, 'error');
      } else {
        showToast(
          `Connected to ${chosen.displayName || chosen.name} (${next.lastSyncCount} events synced)`,
          'success'
        );
      }
    } finally {
      setSyncingDevice(false);
    }
  };

  const handleDeviceSyncNow = async () => {
    setSyncingDevice(true);
    setConnectError(null);
    try {
      const next = await syncCalendarNow();
      setDeviceState(next);
      if (next.lastError) {
        if (next.lastError.toLowerCase().includes('permission')) {
          setPermissionBlocked(true);
        }
        showToast(next.lastError, 'error');
      } else {
        showToast(`Synced ${next.lastSyncCount} phone calendar events`, 'success');
      }
    } finally {
      setSyncingDevice(false);
    }
  };

  const handleRepairDeviceCalendar = async () => {
    if (!isNative) return;
    setRepairingDevice(true);
    setConnectError(null);
    try {
      const res = await repairDeviceCalendar();
      setDeviceState(res.state);
      if (res.state.lastError) {
        showToast(res.state.lastError, 'error');
        return;
      }
      const dupMsg =
        res.duplicatesRemoved > 0
          ? ` and removed ${res.duplicatesRemoved} duplicate${res.duplicatesRemoved === 1 ? '' : 's'}`
          : '';
      showToast(
        `Repaired ${res.linkedCount} calendar mapping${res.linkedCount === 1 ? '' : 's'}${dupMsg}.`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not repair calendar events.', 'error');
    } finally {
      setRepairingDevice(false);
    }
  };

  const handleDeviceDisconnect = async () => {
    const next = await disconnectGoogleCalendar(user?.uid);
    setDeviceState(next);
    setShowCalendarPicker(false);
    showToast('Disconnected from phone calendar sync. Existing events were kept.', 'info');
  };

  const handleRemoveAllDeviceEvents = async () => {
    const { deletedCount, state } = await removeAllAppCreatedCalendarEvents(user?.uid);
    setDeviceState(state);
    if (state.lastError) {
      showToast(state.lastError, 'error');
      throw new Error(state.lastError);
    }
    showToast(
      `Removed ${deletedCount} phone calendar event${deletedCount === 1 ? '' : 's'}`,
      'success'
    );
  };

  const handleOpenAppSettings = async () => {
    const opened = await openPhoneAppSettings();
    if (!opened) {
      showToast('Open Android Settings > Apps > Zippo Refill Tracker > Permissions.', 'info');
    }
  };

  const handleDeviceToggleSetting = async (
    field:
      | 'calendarSyncWeekly'
      | 'calendarSyncRunOut'
      | 'calendarSyncParts'
      | 'calendarSyncRefills'
      | 'calendarSyncAlerts',
    currentValue: boolean
  ) => {
    await updateProfileSettings({ [field]: !currentValue });
  };

  const webQuickEvents = useMemo(() => {
    if (isNative) {
      return {
        weekly: null,
        bottle: null,
        parts: [] as ReturnType<typeof computeDesiredCalendarEvents>
      };
    }
    const all = computeDesiredCalendarEvents(calendarSyncInput);
    return {
      weekly: all.find((e) => e.kind === 'weekly') || null,
      bottle: all.find((e) => e.kind === 'bottle') || null,
      parts: all.filter((e) => e.kind === 'part')
    };
  }, [isNative, calendarSyncInput]);

  const handleDownloadIcs = async () => {
    setExportingIcs(true);
    try {
      await exportZippoIcsFile(calendarSyncInput);
    } finally {
      setExportingIcs(false);
    }
  };

  const deviceToggleRows: Array<{
    field:
      | 'calendarSyncWeekly'
      | 'calendarSyncRunOut'
      | 'calendarSyncParts'
      | 'calendarSyncRefills'
      | 'calendarSyncAlerts';
    label: string;
    description: string;
    enabled: boolean;
  }> = [
    {
      field: 'calendarSyncWeekly',
      label: 'Weekly Zippo service (next 8 weeks)',
      description: '30 min event at your service day and time',
      enabled: toggles.weekly
    },
    {
      field: 'calendarSyncRunOut',
      label: 'Fuel bottle run-out forecast',
      description: 'All-day event on predicted empty date',
      enabled: toggles.runOut
    },
    {
      field: 'calendarSyncParts',
      label: 'Parts due (flint, wick, cotton, felt pad)',
      description: 'All-day event on each part due date',
      enabled: toggles.parts
    },
    {
      field: 'calendarSyncRefills',
      label: 'Log each refill as a calendar event',
      description: '5 min event at each refill time',
      enabled: toggles.refills
    },
    {
      field: 'calendarSyncAlerts',
      label: 'Add calendar alerts',
      description: '1 day before at 9:00 AM and at start time',
      enabled: toggles.alerts
    }
  ];

  const showSettingsFallback =
    permissionBlocked ||
    (isNative &&
      (permStatus.readCalendar === 'denied' ||
        permStatus.writeCalendar === 'denied' ||
        Boolean(deviceState.lastError?.toLowerCase().includes('permission'))));

  // ------------------------------------------------------------------
  // Optional Cloud Google Calendar API handlers
  // ------------------------------------------------------------------
  const handleConnectGoogleCalendar = async () => {
    setCloudConnecting(true);
    clearGoogleCalendarError();
    try {
      const res = await connectCloudGoogleCalendar();
      const parts: string[] = [];
      if (res.weeklySynced) parts.push('weekly servicing event');
      if (res.refillsSynced > 0) parts.push(`${res.refillsSynced} refill events`);
      showToast(
        parts.length > 0
          ? `Connected to "${res.calendarName}" and synced ${parts.join(' + ')}!`
          : `Connected to "${res.calendarName}" calendar!`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not connect Google Calendar.', 'error');
    } finally {
      setCloudConnecting(false);
    }
  };

  const executeCloudSync = async (opts?: Parameters<typeof syncCloudGoogleCalendar>[0]) => {
    setCloudSyncing(true);
    try {
      const res = await syncCloudGoogleCalendar(opts);
      const summaryParts: string[] = [];
      if (res.weeklySynced) summaryParts.push('weekly schedule');
      if (res.refillsSynced > 0) summaryParts.push(`${res.refillsSynced} refill(s)`);
      if (res.refillsRemoved > 0) summaryParts.push(`${res.refillsRemoved} removed`);
      showToast(
        summaryParts.length > 0
          ? `Google Calendar synced (${summaryParts.join(', ')})`
          : 'Google Calendar is up to date',
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Google Calendar sync failed.', 'error');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleCloudSyncNow = () => {
    if (!cloudSession.hasToken) {
      markGoogleCalendarTokenExpired('Calendar sync paused. Tap to reconnect');
      showToast('Calendar sync paused. Tap to reconnect.', 'error');
      return;
    }

    const willMutateExisting =
      Boolean(profile?.gcalCloudWeeklyEventId) || syncedRefillsCount > 0;

    if (willMutateExisting) {
      const details: string[] = [];
      if (cloudSyncWeekly && (profile?.weeklyServiceEnabled ?? true)) {
        details.push(
          `Update recurring weekly servicing event (${serviceDayLabel} at ${serviceTimeLabel})`
        );
      } else if (profile?.gcalCloudWeeklyEventId) {
        details.push('Remove recurring weekly servicing event');
      }
      if (cloudSyncRefills) {
        details.push(`Sync ${refills.length} refill event(s) in "Zippo Tracker"`);
      }
      setCloudConfirm({
        title: 'Sync Google Calendar Events?',
        description:
          'This will update existing tracked events and create any missing events in your "Zippo Tracker" Google Calendar.',
        details,
        confirmLabel: 'Sync Events',
        onConfirm: async () => {
          await executeCloudSync();
          setCloudConfirm(null);
        }
      });
    } else {
      executeCloudSync();
    }
  };

  const handleRepairCloudCalendar = () => {
    if (!cloudSession.hasToken) {
      markGoogleCalendarTokenExpired('Calendar sync paused. Tap to reconnect');
      showToast('Calendar sync paused. Tap to reconnect first.', 'error');
      return;
    }

    setCloudConfirm({
      title: 'Repair Google Calendar Events?',
      description:
        'Scans "Zippo Tracker" for [Zippo Refill Tracker] events, rebuilds saved event IDs, and removes duplicate events.',
      details: [
        'Safe to run after clearing app data or switching devices',
        'Keeps the newest event for each refill or weekly schedule and removes duplicates'
      ],
      confirmLabel: 'Repair Events',
      onConfirm: async () => {
        setCloudSyncing(true);
        try {
          const res = await repairCloudCalendar();
          const dupMsg =
            res.duplicatesRemoved > 0
              ? ` and removed ${res.duplicatesRemoved} duplicate${res.duplicatesRemoved === 1 ? '' : 's'}`
              : '';
          showToast(
            `Repaired ${res.linkedCount} calendar event${res.linkedCount === 1 ? '' : 's'}${dupMsg}.`,
            'success'
          );
          setCloudConfirm(null);
        } catch (err: any) {
          showToast(err?.message || 'Failed to repair Google Calendar events.', 'error');
          setCloudConfirm(null);
        } finally {
          setCloudSyncing(false);
        }
      }
    });
  };

  const handleCloudToggleWeekly = async () => {
    const nextValue = !cloudSyncWeekly;
    if (!isCloudConnected) {
      await updateProfileSettings({ gcalCloudSyncWeekly: nextValue });
      return;
    }
    if (!cloudSession.hasToken) {
      await updateProfileSettings({ gcalCloudSyncWeekly: nextValue });
      markGoogleCalendarTokenExpired('Calendar sync paused. Tap to reconnect');
      return;
    }

    setCloudConfirm({
      title: nextValue
        ? 'Add Weekly Servicing Event?'
        : 'Remove Weekly Servicing Event?',
      description: nextValue
        ? `Create a recurring weekly servicing event every ${serviceDayLabel} at ${serviceTimeLabel} in "Zippo Tracker"?`
        : 'Remove the recurring weekly servicing event from your "Zippo Tracker" calendar?',
      details: [
        nextValue
          ? 'Repeats weekly with RRULE:FREQ=WEEKLY'
          : 'Only removes the Zippo servicing event; refill events are unchanged'
      ],
      confirmLabel: nextValue ? 'Add Event' : 'Remove Event',
      destructive: !nextValue,
      onConfirm: async () => {
        await executeCloudSync({ syncWeekly: nextValue });
        setCloudConfirm(null);
      }
    });
  };

  const handleCloudToggleRefills = async () => {
    const nextValue = !cloudSyncRefills;
    if (!isCloudConnected) {
      await updateProfileSettings({ gcalCloudSyncRefills: nextValue });
      return;
    }
    if (!cloudSession.hasToken) {
      await updateProfileSettings({ gcalCloudSyncRefills: nextValue });
      markGoogleCalendarTokenExpired('Calendar sync paused. Tap to reconnect');
      return;
    }

    if (nextValue) {
      if (refills.length > 0) {
        setCloudConfirm({
          title: 'Sync Refill History to Google Calendar?',
          description: `Sync all ${refills.length} existing refill record(s) into "Zippo Tracker", or only sync new refills logged from now on?`,
          details: [
            `Each event includes date, time, and amount (ML)`,
            'Editing or deleting a refill keeps Google Calendar in sync'
          ],
          confirmLabel: `Sync All (${refills.length})`,
          secondaryActionLabel: 'Future Refills Only',
          onConfirm: async () => {
            await executeCloudSync({ syncRefills: true });
            setCloudConfirm(null);
          },
          onSecondaryAction: async () => {
            await updateProfileSettings({ gcalCloudSyncRefills: true });
            showToast('Future refills will sync to Google Calendar.', 'success');
            setCloudConfirm(null);
          }
        });
      } else {
        await updateProfileSettings({ gcalCloudSyncRefills: true });
        showToast('New refills will sync to Google Calendar.', 'success');
      }
    } else {
      if (syncedRefillsCount > 0) {
        setCloudConfirm({
          title: 'Stop Syncing Refill Events?',
          description: `You currently have ${syncedRefillsCount} refill event(s) in "Zippo Tracker".`,
          details: [
            'Choose "Keep Events" to stop syncing without deleting existing events',
            `Choose "Delete ${syncedRefillsCount} Event(s)" to remove them from Google Calendar`
          ],
          confirmLabel: `Delete ${syncedRefillsCount} Event(s)`,
          secondaryActionLabel: 'Keep Events',
          destructive: true,
          onConfirm: async () => {
            await executeCloudSync({ syncRefills: false, removeRefillEvents: true });
            setCloudConfirm(null);
          },
          onSecondaryAction: async () => {
            await updateProfileSettings({ gcalCloudSyncRefills: false });
            showToast('Refill sync turned off. Existing calendar events were kept.', 'info');
            setCloudConfirm(null);
          }
        });
      } else {
        await updateProfileSettings({ gcalCloudSyncRefills: false });
        showToast('Refill event sync turned off.', 'info');
      }
    }
  };

  const handleCloudDisconnectToggle = () => {
    const trackedCount =
      (profile?.gcalCloudWeeklyEventId ? 1 : 0) + syncedRefillsCount;
    const details: string[] = [];
    if (profile?.gcalCloudWeeklyEventId) {
      details.push('Recurring weekly servicing event');
    }
    if (syncedRefillsCount > 0) {
      details.push(`${syncedRefillsCount} synced refill event(s)`);
    }

    if (cloudSession.hasToken && trackedCount > 0) {
      setCloudConfirm({
        title: 'Disconnect Google Calendar API?',
        description:
          'You can keep your existing "Zippo Tracker" calendar events or delete all events created by this app before disconnecting.',
        details,
        confirmLabel: 'Disconnect & Delete Events',
        secondaryActionLabel: 'Keep Events',
        destructive: true,
        onConfirm: async () => {
          setCloudSyncing(true);
          try {
            const removed = await disconnectCloudGoogleCalendar(true);
            showToast(
              `Disconnected and deleted ${removed} Google Calendar event${removed === 1 ? '' : 's'}.`,
              'info'
            );
          } catch (err: any) {
            showToast(err?.message || 'Failed while removing events.', 'error');
          } finally {
            setCloudSyncing(false);
            setCloudConfirm(null);
          }
        },
        onSecondaryAction: async () => {
          await disconnectCloudGoogleCalendar(false);
          showToast('Disconnected from Google Calendar API. Existing events were kept.', 'info');
          setCloudConfirm(null);
        }
      });
    } else {
      setCloudConfirm({
        title: 'Disconnect Google Calendar API?',
        description:
          'Stop syncing with Google Calendar API? Your existing events in "Zippo Tracker" will remain untouched.',
        confirmLabel: 'Disconnect',
        onConfirm: async () => {
          await disconnectCloudGoogleCalendar(false);
          showToast('Disconnected from Google Calendar API.', 'info');
          setCloudConfirm(null);
        }
      });
    }
  };

  // Status badge for Card Header (reflecting primary sync)
  let badgeText = isNative ? 'Not connected' : 'Local & .ics';
  let badgeClasses = 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400';
  if (isNative) {
    if (showSettingsFallback) {
      badgeText = 'Permission needed';
      badgeClasses = 'bg-rose-500/15 text-rose-700 dark:text-rose-300';
    } else if (deviceState.connected) {
      badgeText = 'Phone calendar active';
      badgeClasses = 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    } else if (isCloudConnected) {
      badgeText = needsReconnect ? 'Cloud paused' : 'Cloud API';
      badgeClasses = needsReconnect
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    }
  } else if (isCloudConnected) {
    if (activeCloudError?.code === 'denied') {
      badgeText = 'Permission denied';
      badgeClasses = 'bg-rose-500/15 text-rose-700 dark:text-rose-300';
    } else if (needsReconnect) {
      badgeText = 'Sync paused';
      badgeClasses = 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
    } else if (cloudSession.hasToken) {
      badgeText = 'Cloud API active';
      badgeClasses = 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    }
  }

  return (
    <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-amber-500" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Calendar Sync
          </h3>
        </div>
        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${badgeClasses}`}>
          {badgeText}
        </span>
      </div>

      {/* MAIN SYNC: Phone Device Calendar (Android) / Quick Export (Web) */}
      {isNative ? (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">
                  {deviceState.connected
                    ? deviceState.calendarName || 'Phone Calendar'
                    : deviceState.calendarId
                      ? `Phone Calendar (${deviceState.calendarName || 'Disconnected'})`
                      : 'Phone Calendar Sync'}
                </span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                {deviceState.connected
                  ? 'Syncing directly to your device calendar — no login token needed.'
                  : 'Main sync on Android. Writes directly to your phone calendar with no expiring token.'}
              </p>
            </div>

            {!deviceState.connected && (
              <button
                type="button"
                onClick={handleDeviceConnectClick}
                disabled={connectingDevice}
                className="shrink-0 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white transition-all shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {connectingDevice ? 'Loading...' : 'Connect Phone Calendar'}
              </button>
            )}
          </div>

          {showCalendarPicker && availableCalendars.length > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 space-y-2.5">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Choose a calendar on this phone
              </p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {availableCalendars.map((cal) => {
                  const selected = selectedCalendarId === cal.id;
                  const label = cal.displayName || cal.name || `Calendar ${cal.id}`;
                  return (
                    <button
                      key={cal.id}
                      type="button"
                      onClick={() => setSelectedCalendarId(cal.id)}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-amber-500/15 border-amber-500 text-slate-900 dark:text-white font-bold'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate">{label}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {cal.isPrimary && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                            Main
                          </span>
                        )}
                        {selected && <Check className="w-4 h-4 text-amber-500" />}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCalendarPicker(false)}
                  className="flex-1 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCalendarSelection}
                  disabled={!selectedCalendarId || syncingDevice}
                  className="flex-1 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {syncingDevice ? 'Syncing...' : 'Save & Sync'}
                </button>
              </div>
            </div>
          )}

          {(connectError || deviceState.lastError) && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 space-y-2 text-xs">
              <div className="flex items-start gap-2 text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span className="leading-snug">{connectError || deviceState.lastError}</span>
              </div>
              {showSettingsFallback && (
                <button
                  type="button"
                  onClick={handleOpenAppSettings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer"
                >
                  <SettingsIcon className="w-3.5 h-3.5" />
                  <span>Open phone app settings</span>
                </button>
              )}
            </div>
          )}

          {/* Device Calendar Sync Toggles */}
          <div className="space-y-2 pt-0.5">
            {deviceToggleRows.map((row) => (
              <div key={row.field} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                    {row.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {row.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={row.enabled}
                  onClick={() => handleDeviceToggleSetting(row.field, row.enabled)}
                  aria-label={row.label}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                    row.enabled ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      row.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>

          {/* Connected Actions, Repair Button & Remove */}
          {(deviceState.connected || deviceState.lastSyncCount > 0 || Object.keys(deviceState.eventMap || {}).length > 0) && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {deviceState.connected && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800">
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Last synced</p>
                    <p className="font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                      {deviceState.lastSyncedAt
                        ? new Date(deviceState.lastSyncedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                        : 'Not yet'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800">
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Tracked events</p>
                    <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {deviceState.lastSyncCount} synced
                    </p>
                  </div>
                </div>
              )}

              {deviceState.connected && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDeviceSyncNow}
                    disabled={syncingDevice || repairingDevice}
                    className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingDevice ? 'animate-spin' : ''}`} />
                    <span>{syncingDevice ? 'Syncing...' : 'Sync now'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeviceDisconnect}
                    disabled={syncingDevice || repairingDevice}
                    className="py-2 px-3 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Link2Off className="w-3.5 h-3.5" />
                    <span>Disconnect</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleRepairDeviceCalendar}
                  disabled={repairingDevice || syncingDevice}
                  className="py-2 px-3 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Wrench className={`w-3.5 h-3.5 text-amber-500 ${repairingDevice ? 'animate-spin' : ''}`} />
                  <span>{repairingDevice ? 'Repairing...' : 'Repair calendar events'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRemoveConfirm(true)}
                  disabled={repairingDevice || syncingDevice}
                  className="py-2 px-3 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/40 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove phone events</span>
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 space-y-1">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Phone Calendar Sync (Android) &amp; Web Export</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              On Android, this app syncs directly with your phone calendar without needing an OAuth token. On Web, use Quick-add links or download an{' '}
              <code className="font-mono">.ics</code> schedule file below.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {webQuickEvents.weekly && (
              <a
                href={buildGoogleCalendarTemplateUrl(webQuickEvents.weekly)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                <span>Quick-add Weekly Service</span>
              </a>
            )}
            {webQuickEvents.bottle && (
              <a
                href={buildGoogleCalendarTemplateUrl(webQuickEvents.bottle)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                <span>Run-Out Forecast</span>
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={handleDownloadIcs}
            disabled={exportingIcs}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingIcs ? 'Preparing .ics file...' : 'Download .ics'}</span>
          </button>
        </div>
      )}

      {/* OPTIONAL EXTRA (OFF BY DEFAULT): Google Calendar Cloud API Sync */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCloudExtra((prev) => !prev)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate">Optional: Google Calendar API Sync (Extra)</span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                isCloudConnected
                  ? needsReconnect
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
              }`}
            >
              {isCloudConnected ? (needsReconnect ? 'Paused' : 'On') : 'Off'}
            </span>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
              showCloudExtra ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showCloudExtra && (
          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-200/60 dark:border-slate-800 space-y-3">
            {/* Single Clear Paused Banner when token is missing/expired */}
            {isCloudConnected && needsReconnect && activeCloudError?.code !== 'denied' && (
              <button
                type="button"
                onClick={handleConnectGoogleCalendar}
                disabled={cloudConnecting}
                className="w-full text-left p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/80 dark:border-amber-800/70 flex items-center justify-between gap-3 hover:bg-amber-100/80 dark:hover:bg-amber-950/50 transition-colors cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center gap-2 min-w-0 text-amber-800 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="text-xs font-bold leading-snug">
                    {cloudConnecting
                      ? 'Reconnecting and re-syncing...'
                      : 'Calendar sync paused. Tap to reconnect'}
                  </span>
                </div>
                <RefreshCw
                  className={`w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 ${
                    cloudConnecting ? 'animate-spin' : ''
                  }`}
                />
              </button>
            )}

            {/* Permission Denied Error */}
            {activeCloudError?.code === 'denied' && (
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 space-y-2 text-xs">
                <div className="flex items-start gap-2 text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                  <span className="leading-snug">{activeCloudError.message}</span>
                </div>
                <button
                  type="button"
                  onClick={handleConnectGoogleCalendar}
                  disabled={cloudConnecting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${cloudConnecting ? 'animate-spin' : ''}`} />
                  <span>Try Again</span>
                </button>
              </div>
            )}

            <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  {isCloudConnected
                    ? `Cloud Calendar: ${profile?.gcalCloudCalendarName || ZIPPO_TRACKER_CALENDAR_NAME}`
                    : `Google Calendar API ("${ZIPPO_TRACKER_CALENDAR_NAME}")`}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                  {isCloudConnected
                    ? isNative
                      ? 'Replaces Phone Calendar sync while active so events are never duplicated.'
                      : `Syncing weekly servicing & optional refills to "${ZIPPO_TRACKER_CALENDAR_NAME}".`
                    : 'Off by default. Optional cloud API sync via OAuth; not needed if Phone Calendar sync is active.'}
                </p>
              </div>

              {!isCloudConnected ? (
                <button
                  type="button"
                  onClick={handleConnectGoogleCalendar}
                  disabled={cloudConnecting}
                  className="shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {cloudConnecting ? 'Connecting...' : 'Connect Google Calendar'}
                </button>
              ) : (
                <button
                  type="button"
                  role="switch"
                  aria-checked={isCloudConnected}
                  aria-label="Toggle Google Calendar API sync"
                  onClick={handleCloudDisconnectToggle}
                  disabled={cloudSyncing || cloudConnecting}
                  className="w-11 h-6 rounded-full transition-colors p-0.5 bg-emerald-500 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <div className="w-5 h-5 rounded-full bg-white translate-x-5 transition-transform" />
                </button>
              )}
            </div>

            {/* Cloud Sync Preferences */}
            <div className="space-y-2.5 pt-0.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                    Recurring weekly servicing &amp; cleaning
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Every {serviceDayLabel} at {serviceTimeLabel} in &ldquo;{ZIPPO_TRACKER_CALENDAR_NAME}&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cloudSyncWeekly}
                  aria-label="Recurring weekly servicing and cleaning event"
                  onClick={handleCloudToggleWeekly}
                  disabled={cloudSyncing}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer disabled:opacity-50 ${
                    cloudSyncWeekly ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      cloudSyncWeekly ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                    Create an event for each refill
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Logs date, time, and ML; stays synced when edited or deleted
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cloudSyncRefills}
                  aria-label="Create a Google Calendar event for each refill"
                  onClick={handleCloudToggleRefills}
                  disabled={cloudSyncing}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer disabled:opacity-50 ${
                    cloudSyncRefills ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      cloudSyncRefills ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Cloud Connected Stats & Actions */}
            {isCloudConnected && (
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-2.5">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Last synced</p>
                    <p className="font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                      {profile?.gcalCloudLastSyncedAt
                        ? new Date(profile.gcalCloudLastSyncedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                        : 'Not yet'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Synced events</p>
                    <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                      {profile?.gcalCloudWeeklyEventId ? '1 weekly' : '0 weekly'} · {syncedRefillsCount} refill{syncedRefillsCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {cloudSession.hasToken ? (
                    <button
                      type="button"
                      onClick={handleCloudSyncNow}
                      disabled={cloudSyncing}
                      className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                      <span>{cloudSyncing ? 'Syncing...' : 'Sync now'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleConnectGoogleCalendar}
                      disabled={cloudConnecting}
                      className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${cloudConnecting ? 'animate-spin' : ''}`} />
                      <span>{cloudConnecting ? 'Reconnecting...' : 'Reconnect'}</span>
                    </button>
                  )}

                  <a
                    href="https://calendar.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                    <span>Open</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleCloudDisconnectToggle}
                    disabled={cloudSyncing}
                    className="py-2 px-3 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Link2Off className="w-3.5 h-3.5" />
                    <span>Disconnect</span>
                  </button>
                </div>

                {cloudSession.hasToken && (
                  <button
                    type="button"
                    onClick={handleRepairCloudCalendar}
                    disabled={cloudSyncing}
                    className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Wrench className={`w-3.5 h-3.5 text-amber-500 ${cloudSyncing ? 'animate-spin' : ''}`} />
                    <span>Repair calendar events</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Confirmation Dialog for Mutating/Deleting Google Calendar Cloud Events */}
      {cloudConfirm && (
        <CalendarConfirmModal
          isOpen={true}
          title={cloudConfirm.title}
          description={cloudConfirm.description}
          details={cloudConfirm.details}
          confirmLabel={cloudConfirm.confirmLabel}
          secondaryActionLabel={cloudConfirm.secondaryActionLabel}
          destructive={cloudConfirm.destructive}
          loading={cloudSyncing}
          onConfirm={cloudConfirm.onConfirm}
          onSecondaryAction={cloudConfirm.onSecondaryAction}
          onCancel={() => setCloudConfirm(null)}
        />
      )}

      {/* Typed Verification Modal for Removing Device Phone Calendar Events */}
      <TypedVerificationModal
        isOpen={showRemoveConfirm}
        onClose={() => setShowRemoveConfirm(false)}
        onConfirm={handleRemoveAllDeviceEvents}
        actionType="delete"
        expectedWord="delete"
        confirmLabel="Remove events"
        summaryLine="Delete only the phone calendar events created by Zippo Refill Tracker"
        toastMessage="Phone calendar events removed"
      />
    </div>
  );
}
