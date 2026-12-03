import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  History,
  ChevronDown,
  Download,
  Calendar,
  Edit2,
  Trash2,
  Check,
  X,
  FileSpreadsheet,
  Clock
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { RefillRecord } from '../types';
import { TypedVerificationModal } from './TypedVerificationModal';
import { CalendarConfirmModal } from './CalendarConfirmModal';
import {
  formatDisplayDate,
  formatDisplayTime,
  formatDateTime,
  formatMonthYear,
  safeNumber
} from '../utils/formatters';
import { saveAndShareFile } from '../lib/exportFile';
import { hasGoogleCalendarToken } from '../utils/googleCalendarApi';
import { getDeviceCalendarState } from '../utils/calendarSync';

export function RefillHistory() {
  const { user } = useAuth();
  const { refills, bottles, editRefill, deleteRefill, profile } = useData();
  const { showToast } = useToast();
  const [isSectionOpen, setIsSectionOpen] = useState(false);

  // Deletion state
  const [refillToDelete, setRefillToDelete] = useState<RefillRecord | null>(null);

  // Edit state
  const [editingRefill, setEditingRefill] = useState<RefillRecord | null>(null);
  const [editAmount, setEditAmount] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [pendingCloudEdit, setPendingCloudEdit] = useState<{
    id: string;
    amount: number;
    timestamp: string;
    notes: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Group refills by Month-Year (e.g., "October 2026")
  const groupedMonths = useMemo(() => {
    const map = new Map<string, RefillRecord[]>();
    for (const refill of refills) {
      const monthYear = formatMonthYear(refill.timestamp);
      if (!map.has(monthYear)) {
        map.set(monthYear, []);
      }
      map.get(monthYear)!.push(refill);
    }
    return Array.from(map.entries()).map(([monthYear, items]) => {
      const totalMl = safeNumber(items.reduce((sum, r) => sum + r.amountMl, 0));
      return {
        monthYear,
        items,
        totalMl,
        count: items.length
      };
    });
  }, [refills]);

  // Track which months are expanded. Current month defaults open, older closed
  const currentMonthKey = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const [openMonths, setOpenMonths] = useState<Record<string, boolean>>({
    [currentMonthKey]: true
  });

  const toggleMonth = (monthKey: string) => {
    setOpenMonths((prev) => ({
      ...prev,
      [monthKey]: !prev[monthKey]
    }));
  };

  const expandAllMonths = () => {
    const allOpen: Record<string, boolean> = {};
    for (const group of groupedMonths) {
      allOpen[group.monthYear] = true;
    }
    setOpenMonths(allOpen);
  };

  const collapseAllMonths = () => {
    setOpenMonths({});
  };

  // Last refill preview calculation
  const lastRefill = refills[0] || null;
  let lastRefillPreview = 'No refills yet';
  if (lastRefill) {
    const d = new Date(lastRefill.timestamp);
    const diffHours = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60));
    const timeAgoStr = diffHours < 1 ? 'Just now' : `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    lastRefillPreview = `Last: ${lastRefill.amountMl} ML · ${timeAgoStr}`;
  }

  // CSV Export handler using cross-platform save & share helper
  const handleExportCSV = async () => {
    if (!refills.length) {
      showToast('No refills to export yet.', 'info');
      return;
    }
    const currency = profile?.currencySymbol || '৳';
    const bottleCostPerMlMap = new Map<string, number>();
    let totalSpend = 0;
    let totalCap = 0;
    bottles.forEach((b) => {
      const cap = b.sizeMl || b.totalCapacityMl || 130;
      const price = Number(b.price ?? b.pricePaid ?? 0) || 0;
      if (cap > 0 && price > 0) {
        bottleCostPerMlMap.set(b.id, price / cap);
      }
      totalCap += cap;
      totalSpend += price;
    });
    const fallbackCostPerMl = totalCap > 0 && totalSpend > 0 ? totalSpend / totalCap : 0;

    const headers = [
      'Refill #',
      'Date',
      'Time (12h)',
      'Amount (ML)',
      `Est. Cost (${currency})`,
      'Lighter',
      'Bottle Name',
      'Notes',
      'ISO Timestamp'
    ];
    const rows = refills.map((r, index) => {
      const dateStr = formatDisplayDate(r.timestamp);
      const timeStr = formatDisplayTime(r.timestamp);
      const unitCost = bottleCostPerMlMap.get(r.bottleId) ?? fallbackCostPerMl;
      const estCost = (r.amountMl * unitCost).toFixed(2);
      return [
        refills.length - index,
        `"${dateStr}"`,
        `"${timeStr}"`,
        r.amountMl,
        estCost,
        `"${(r.lighterName || 'Standard Zippo').replace(/"/g, '""')}"`,
        `"${(r.bottleName || '').replace(/"/g, '""')}"`,
        `"${(r.notes || '').replace(/"/g, '""')}"`,
        `"${r.timestamp}"`
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const dateTag = new Date().toISOString().split('T')[0];
    await saveAndShareFile({
      filename: `zippo_refills_${dateTag}.csv`,
      mimeType: 'text/csv;charset=utf-8;',
      data: csvContent,
      title: 'Zippo Refills History',
      dialogTitle: 'Share or Save Refills CSV',
      successMessage: 'Refills CSV ready to share!'
    });
  };

  // Open Edit Modal
  const startEdit = (refill: RefillRecord) => {
    setEditingRefill(refill);
    setEditAmount(String(refill.amountMl));
    // Local ISO string slice for datetime-local input
    const d = new Date(refill.timestamp);
    const tzOffset = d.getTimezoneOffset() * 60000;
    const localISOTime = new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
    setEditDate(localISOTime);
    setEditNotes(refill.notes || '');
  };

  const saveEdit = async () => {
    if (!editingRefill) return;
    const parsed = parseFloat(editAmount);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 130) {
      showToast('Fuel amount must be between 1 and 130 ML.', 'error');
      return;
    }
    const newTimestamp = editDate ? new Date(editDate).toISOString() : editingRefill.timestamp;

    const phoneCalendarActive =
      Capacitor.isNativePlatform() && getDeviceCalendarState(user?.uid).connected;
    const shouldSyncCloud =
      !phoneCalendarActive &&
      Boolean(profile?.gcalCloudConnected) &&
      Boolean(profile?.gcalCloudSyncRefills || editingRefill.gcalEventId);

    if (shouldSyncCloud) {
      if (hasGoogleCalendarToken()) {
        setPendingCloudEdit({
          id: editingRefill.id,
          amount: parsed,
          timestamp: newTimestamp,
          notes: editNotes
        });
        return;
      }
      await editRefill(editingRefill.id, parsed, newTimestamp, editNotes, true);
      setEditingRefill(null);
      showToast('Refill updated. Calendar sync paused — tap to reconnect in Settings.', 'info');
      return;
    }

    await editRefill(editingRefill.id, parsed, newTimestamp, editNotes, false);
    setEditingRefill(null);
  };

  const confirmCloudEdit = async (syncCalendar: boolean) => {
    if (!pendingCloudEdit) return;
    setSavingEdit(true);
    try {
      await editRefill(
        pendingCloudEdit.id,
        pendingCloudEdit.amount,
        pendingCloudEdit.timestamp,
        pendingCloudEdit.notes,
        syncCalendar
      );
      setPendingCloudEdit(null);
      setEditingRefill(null);
      if (syncCalendar) {
        showToast('Refill and Google Calendar event updated!', 'success');
      } else {
        showToast('Refill updated in app only.', 'info');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="rounded-[24px] border border-[var(--md-sys-color-outline-variant)]/30 bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] shadow-xs overflow-hidden transition-all">
      {/* Primary Slim Bar Header (at least 44px high) */}
      <button
        type="button"
        onClick={() => setIsSectionOpen((prev) => !prev)}
        aria-expanded={isSectionOpen}
        className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--md-sys-color-surface-container-high)]/60 transition-colors focus:outline-none cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] flex items-center justify-center shrink-0">
            <History className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Refill History
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]">
                {refills.length} refills
              </span>
            </div>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
              {lastRefillPreview}
            </p>
          </div>
        </div>

        <ChevronDown
          className={`w-5 h-5 text-[var(--md-sys-color-on-surface-variant)] shrink-0 transition-transform duration-300 ${
            isSectionOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Expanded Accordion Body */}
      {isSectionOpen && (
        <div className="border-t border-slate-100 dark:border-slate-800/80 p-3 sm:p-4 bg-slate-50/50 dark:bg-slate-950/40 animate-in fade-in slide-in-from-top-2 duration-200">
          {/* Top Actions: Expand/Collapse All and CSV Export */}
          {refills.length > 0 ? (
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-slate-800 mb-3 text-xs">
              <div className="flex items-center gap-3 font-semibold text-amber-600 dark:text-amber-400">
                <button
                  type="button"
                  onClick={expandAllMonths}
                  className="hover:underline focus:outline-none"
                >
                  Expand all
                </button>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <button
                  type="button"
                  onClick={collapseAllMonths}
                  className="hover:underline focus:outline-none"
                >
                  Collapse all
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportCSV}
                className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold shadow-2xs hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-amber-500" />
                <span>Share CSV</span>
              </button>
            </div>
          ) : null}

          {/* Empty State */}
          {refills.length === 0 ? (
            <div className="py-8 text-center">
              <History className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                No refills yet
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Tap &ldquo;⛽ Log Refill&rdquo; above to record your first lighter refill!
              </p>
            </div>
          ) : (
            /* Month Groups */
            <div className="space-y-3">
              {groupedMonths.map((group) => {
                const isOpen = openMonths[group.monthYear] ?? false;
                return (
                  <div
                    key={group.monthYear}
                    className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                  >
                    {/* Month Header Bar (>= 44px) */}
                    <button
                      type="button"
                      onClick={() => toggleMonth(group.monthYear)}
                      aria-expanded={isOpen}
                      className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {group.monthYear}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          · {group.count} refill{group.count > 1 ? 's' : ''} · {group.totalMl} ML
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {/* Month Log Entries (Newest First) */}
                    {isOpen && (
                      <div className="border-t border-slate-100 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/60">
                        {group.items.map((refill, idx) => {
                          const refillNumber = refills.length - refills.indexOf(refill);
                          const formattedDate = formatDisplayDate(refill.timestamp);
                          const formattedTime = formatDisplayTime(refill.timestamp);

                          return (
                            <div
                              key={refill.id}
                              className="history-row select-text px-3.5 py-2.5 flex items-center justify-between hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="font-mono text-[11px] font-bold text-slate-400 dark:text-slate-500 w-6 shrink-0">
                                  #{refillNumber}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-extrabold font-mono text-slate-900 dark:text-white">
                                      {refill.amountMl} ML
                                    </span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400">
                                      {formattedDate} · {formattedTime}
                                    </span>
                                  </div>
                                  {refill.notes && (
                                    <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                                      {refill.notes}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0 ml-2">
                                <button
                                  type="button"
                                  onClick={() => startEdit(refill)}
                                  aria-label={`Edit refill #${refillNumber}`}
                                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                  title="Edit refill"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRefillToDelete(refill)}
                                  aria-label={`Delete refill #${refillNumber}`}
                                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                  title="Delete refill"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Typed Verification Modal for Deletion */}
      {refillToDelete && (
        <TypedVerificationModal
          isOpen={true}
          onClose={() => setRefillToDelete(null)}
          onConfirm={async () => {
            const phoneCalendarActive =
              Capacitor.isNativePlatform() && getDeviceCalendarState(user?.uid).connected;
            const hadCalendarEvent = Boolean(
              !phoneCalendarActive && refillToDelete.gcalEventId && profile?.gcalCloudConnected
            );
            const hasToken = hasGoogleCalendarToken();
            await deleteRefill(refillToDelete.id, true);
            setRefillToDelete(null);
            if (hadCalendarEvent && !hasToken) {
              showToast(
                'Refill deleted. Calendar sync paused — reconnect in Settings to clean up old event.',
                'info'
              );
            }
          }}
          actionType="delete"
          expectedWord="delete"
          summaryLine={
            refillToDelete.gcalEventId && profile?.gcalCloudConnected
              ? `Delete refill: ${refillToDelete.amountMl} ML on ${formatDateTime(refillToDelete.timestamp)} & remove calendar event`
              : `Delete refill: ${refillToDelete.amountMl} ML on ${formatDateTime(refillToDelete.timestamp)}`
          }
          toastMessage="Refill deleted"
          confirmLabel="Delete"
        />
      )}

      {/* Edit Refill Modal (Editing does NOT require typed verification per Section 6) */}
      {editingRefill &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4 safe-pt safe-pb bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4 safe-dialog-max-h overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Edit Refill Record
              </h3>
              <button
                type="button"
                onClick={() => setEditingRefill(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Fuel Amount (ML)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="130"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingRefill(null)}
                className="flex-1 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="flex-1 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-sm"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Google Calendar Event Update Confirmation */}
      <CalendarConfirmModal
        isOpen={Boolean(pendingCloudEdit)}
        title="Update Google Calendar Event?"
        description='You edited a refill that is synced with your "Zippo Tracker" calendar on Google Calendar.'
        details={
          pendingCloudEdit
            ? [
                `Updated event: ${pendingCloudEdit.amount} ML on ${formatDateTime(pendingCloudEdit.timestamp)}`,
                pendingCloudEdit.notes ? `Notes: ${pendingCloudEdit.notes}` : 'No notes attached'
              ]
            : undefined
        }
        confirmLabel="Update Calendar & App"
        secondaryActionLabel="App Only"
        cancelLabel="Cancel"
        loading={savingEdit}
        onConfirm={() => confirmCloudEdit(true)}
        onSecondaryAction={() => confirmCloudEdit(false)}
        onCancel={() => setPendingCloudEdit(null)}
      />
    </div>
  );
}
