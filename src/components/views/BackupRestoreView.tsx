import React, { useState, useRef } from 'react';
import {
  Download,
  Upload,
  FileJson,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Database,
  Shield,
  FileText,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { TypedVerificationModal } from '../TypedVerificationModal';
import { formatDisplayDate, formatDisplayTime } from '../../utils/formatters';
import { saveAndShareFile } from '../../lib/exportFile';

interface BackupPreview {
  refills: number;
  bottles: number;
  lighters: number;
  services: number;
  rawJson: string;
}

export function BackupRestoreView() {
  const {
    exportBackupJson,
    importBackupJson,
    refills,
    bottles,
    lighters,
    services,
    profile
  } = useData();

  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [parseError, setParseError] = useState<string>('');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // 1. Export JSON using cross-platform save & share helper
  const handleExportJson = async () => {
    try {
      const jsonStr = exportBackupJson();
      const dateTag = new Date().toISOString().split('T')[0];
      await saveAndShareFile({
        filename: `zippo-tracker-backup-${dateTag}.json`,
        mimeType: 'application/json',
        data: jsonStr,
        title: 'Zippo Tracker Backup',
        dialogTitle: 'Export Backup JSON',
        successMessage: 'Backup JSON ready to save or share!'
      });
    } catch (err: any) {
      showToast(`Export failed: ${err.message}`, 'error');
    }
  };

  // 2. Export Refills CSV using cross-platform save & share helper
  const handleExportCsv = async () => {
    if (refills.length === 0) {
      showToast('No refills to export.', 'info');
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
      'Refill ID',
      'Date',
      'Time',
      'Amount ML',
      `Est. Cost (${currency})`,
      'Lighter',
      'Canister / Bottle',
      'Notes'
    ];
    const rows = refills.map((r) => {
      const d = new Date(r.timestamp);
      const unitCost = bottleCostPerMlMap.get(r.bottleId) ?? fallbackCostPerMl;
      const estCost = (r.amountMl * unitCost).toFixed(2);
      return [
        r.id,
        formatDisplayDate(d),
        formatDisplayTime(d),
        r.amountMl,
        estCost,
        `"${(r.lighterName || 'Standard Zippo').replace(/"/g, '""')}"`,
        `"${(r.bottleName || 'Default Canister').replace(/"/g, '""')}"`,
        `"${(r.notes || '').replace(/"/g, '""')}"`
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const dateTag = new Date().toISOString().split('T')[0];
    await saveAndShareFile({
      filename: `zippo-refills-${dateTag}.csv`,
      mimeType: 'text/csv;charset=utf-8;',
      data: csvContent,
      title: 'Zippo Refills Export',
      dialogTitle: 'Share or Save Refills CSV',
      successMessage: 'Refills CSV ready to share!'
    });
  };

  // 3. Handle File Selection for Import
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setParseError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (!parsed || typeof parsed !== 'object') {
          throw new Error('File does not contain valid JSON data.');
        }

        const refillCount = Array.isArray(parsed.refills) ? parsed.refills.length : 0;
        const bottleCount = Array.isArray(parsed.bottles) ? parsed.bottles.length : 0;
        const lighterCount = Array.isArray(parsed.lighters) ? parsed.lighters.length : 0;
        const serviceCount = Array.isArray(parsed.services) ? parsed.services.length : 0;

        if (refillCount === 0 && bottleCount === 0 && lighterCount === 0 && serviceCount === 0) {
          throw new Error('No compatible Zippo Tracker records found in this file.');
        }

        setPreview({
          refills: refillCount,
          bottles: bottleCount,
          lighters: lighterCount,
          services: serviceCount,
          rawJson: content
        });

        setIsImportModalOpen(true);
      } catch (err: any) {
        setParseError(err.message || 'Failed to read backup file.');
        setPreview(null);
      }
    };
    reader.readAsText(file);
    // Reset input so same file can be picked again
    e.target.value = '';
  };

  // 4. Confirm Import (after typed "add" verification)
  const handleConfirmImport = async () => {
    if (!preview) return;
    setIsImporting(true);
    try {
      const result = await importBackupJson(preview.rawJson);
      showToast(
        `Imported ${result.refills} refills, ${result.bottles} bottles, ${result.lighters} lighters!`,
        'success'
      );
      setPreview(null);
      setIsImportModalOpen(false);
    } catch (err: any) {
      showToast(`Import error: ${err.message}`, 'error');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center gap-3 pt-1">
        <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
          <Database className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
            Backup & Restore
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Export your data for safekeeping or restore onto a new device
          </p>
        </div>
      </div>

      {/* Current Records Overview */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Stored Cloud Data
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center">
            <span className="block text-[10px] uppercase font-bold text-slate-400">Refills</span>
            <span className="text-lg font-mono font-extrabold text-slate-900 dark:text-white">
              {refills.length}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center">
            <span className="block text-[10px] uppercase font-bold text-slate-400">Bottles</span>
            <span className="text-lg font-mono font-extrabold text-slate-900 dark:text-white">
              {bottles.length}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center">
            <span className="block text-[10px] uppercase font-bold text-slate-400">Lighters</span>
            <span className="text-lg font-mono font-extrabold text-slate-900 dark:text-white">
              {lighters.length}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-center">
            <span className="block text-[10px] uppercase font-bold text-slate-400">Services</span>
            <span className="text-lg font-mono font-extrabold text-slate-900 dark:text-white">
              {services.length}
            </span>
          </div>
        </div>
      </div>

      {/* Export Section */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <Download className="w-4 h-4 text-amber-500" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Export Data
          </h3>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Download your complete history. Backups include all canisters, lighters, refills, parts history, and custom layout configurations.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white font-bold text-xs shadow-md shadow-orange-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileJson className="w-4 h-4" />
            <span>Export Backup (JSON)</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex-1 py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-800 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Share / Export CSV</span>
          </button>
        </div>

        {/* Security / Privacy Guarantee */}
        <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            <strong>Zero Security Risk:</strong> Password credentials and cryptographic salts are permanently excluded from JSON exports.
          </span>
        </div>
      </div>

      {/* Import Section */}
      <div className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <Upload className="w-4 h-4 text-amber-500" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Restore From Backup
          </h3>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Select a previously exported Zippo Tracker JSON backup file. The app validates the format, previews the contents, and automatically skips existing records to prevent duplicates.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-3.5 px-4 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500 dark:hover:border-amber-500 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer bg-slate-50/50 dark:bg-slate-800/40"
        >
          <Upload className="w-4 h-4 text-amber-500" />
          <span>Choose JSON Backup File</span>
        </button>

        {parseError && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-800 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}
      </div>

      {/* Typed Verification Modal for Importing Data ("add") */}
      {preview && (
        <TypedVerificationModal
          isOpen={isImportModalOpen}
          onClose={() => {
            setIsImportModalOpen(false);
            setPreview(null);
          }}
          onConfirm={handleConfirmImport}
          actionType="add"
          expectedWord="add"
          summaryLine={`Import ${preview.refills} refills, ${preview.bottles} bottles, and ${preview.lighters} lighters`}
          toastMessage="Data restored successfully"
          confirmLabel={isImporting ? 'Importing...' : 'Restore Data'}
        >
          <div className="space-y-3.5">
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-300 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Backup Validated
              </p>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                The file was verified. Existing records with identical IDs are skipped automatically.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Refills</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {preview.refills}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Bottles</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {preview.bottles}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Lighters</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {preview.lighters}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Services</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {preview.services}
                </span>
              </div>
            </div>
          </div>
        </TypedVerificationModal>
      )}
    </div>
  );
}
