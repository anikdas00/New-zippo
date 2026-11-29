import React, { useState, useEffect, useRef } from 'react';
import { Cylinder, AlertCircle, Camera, Loader2, Check } from 'lucide-react';
import { useData } from '../context/DataContext';
import { TypedVerificationModal } from './TypedVerificationModal';
import { compressImageToJpeg } from '../utils/imageCompressor';
import { fetchWithAuth, useAiOfflineStatus } from '../utils/api';
import { useToast } from '../context/ToastContext';

interface NewBottleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NewBottleModal({ isOpen, onClose }: NewBottleModalProps) {
  const { profile, bottles, addBottle } = useData();
  const { showToast } = useToast();

  const isAiEnabled = profile?.aiEnabled !== false;
  const aiOffline = useAiOfflineStatus();

  // Determine previous bottle and minimum start date
  const latestBottle = bottles.length > 0 ? bottles[0] : null;
  const previousStartDate = latestBottle?.startDate ? new Date(latestBottle.startDate) : null;

  const [price, setPrice] = useState('450');
  const [sizeMl, setSizeMl] = useState('130');
  const [brand, setBrand] = useState('Zippo');
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    const minTime = previousStartDate && !isNaN(previousStartDate.getTime())
      ? Math.max(now.getTime(), previousStartDate.getTime() + 1000)
      : now.getTime();
    const d = new Date(minTime);
    const tzOffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
  });
  const [dateError, setDateError] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanConfidence, setScanConfidence] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const nextBottleNum = (latestBottle?.bottleNumber || bottles.length) + 1;
  const currency = profile?.currencySymbol || '৳';

  useEffect(() => {
    if (isOpen) {
      setPrice('450');
      setSizeMl('130');
      setBrand('Zippo');
      const now = new Date();
      const minTime = previousStartDate && !isNaN(previousStartDate.getTime())
        ? Math.max(now.getTime(), previousStartDate.getTime() + 1000)
        : now.getTime();
      const d = new Date(minTime);
      const tzOffset = d.getTimezoneOffset() * 60000;
      setStartDate(new Date(d.getTime() - tzOffset).toISOString().slice(0, 16));
      setDateError('');
      setIsScanning(false);
      setScanConfidence(null);
    }
  }, [isOpen, previousStartDate]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    setScanConfidence(null);
    try {
      // Client-side shrink to max 1280px JPEG
      const compressed = await compressImageToJpeg(file, 1280, 0.82);

      const res = await fetchWithAuth('/api/ai/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
          mode: 'bottle_label'
        })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const apiErr: any = new Error(err.error || 'Failed to scan image');
        apiErr.status = res.status;
        throw apiErr;
      }

      const data = await res.json();
      if (data.brand) setBrand(data.brand);
      if (data.sizeMl) setSizeMl(String(data.sizeMl));
      if (data.price) setPrice(String(data.price));
      if (typeof data.confidence === 'number') setScanConfidence(data.confidence);

      showToast(`Scanned label: ${data.brand || 'Bottle'} ${data.sizeMl || 130} ML`, 'success');
    } catch (err: any) {
      if (err?.status === 429) {
        showToast(err.message || 'AI rate limit reached. Please try again later.', 'error');
      } else {
        showToast('AI is offline. Please fill in details manually.', 'info');
      }
    } finally {
      setIsScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirm = async () => {
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      throw new Error('Valid price is required.');
    }

    const enteredStart = new Date(startDate);
    const validEntered = !isNaN(enteredStart.getTime());
    let finalStartMs = validEntered ? enteredStart.getTime() : Date.now();

    // Preserve chronological integrity: if entered timestamp is earlier than or equal to
    // the previous bottle's start date, seamlessly align it to 1 second after previous start.
    if (previousStartDate && !isNaN(previousStartDate.getTime())) {
      if (finalStartMs <= previousStartDate.getTime()) {
        finalStartMs = previousStartDate.getTime() + 1000;
      }
    }

    const parsedSize = Math.max(10, parseFloat(sizeMl) || 130);
    const isoStart = new Date(finalStartMs).toISOString();

    await addBottle({
      name: `${brand} Fluid ${parsedSize}ml (#${nextBottleNum})`,
      brand: brand || 'Zippo',
      sizeMl: parsedSize,
      totalCapacityMl: parsedSize,
      startingFuelMl: parsedSize, // Starts full by default per section 9
      currentLevelMl: parsedSize,
      price: parsedPrice,
      pricePaid: parsedPrice,
      startDate: isoStart,
      endDate: null // Active / in use
    });
  };

  const parsedSize = parseFloat(sizeMl) || 130;
  const summaryLine = `Add Bottle #${nextBottleNum}: ${parsedSize} ML for ${currency}${price || 0}`;

  return (
    <TypedVerificationModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      actionType="add"
      expectedWord="add"
      summaryLine={summaryLine}
      toastMessage="Bottle added"
      confirmLabel="Add Bottle"
      requirePassword={true}
    >
      <div className="space-y-3.5">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Cylinder className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Bottle #{nextBottleNum} Specifications
            </span>
          </div>

          {/* Scan Label or Receipt Button */}
          {isAiEnabled && !aiOffline && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                disabled={isScanning}
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-400 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {isScanning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                <span>{isScanning ? 'Scanning...' : 'Scan Label / Receipt'}</span>
              </button>
            </div>
          )}
        </div>

        {scanConfidence !== null && (
          <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
            <span className="flex items-center gap-1 font-semibold">
              <Check className="w-3.5 h-3.5" /> Label scanned with AI. Review and edit values below:
            </span>
            <span className="text-[10px] text-slate-400 italic">AI-generated, may be wrong</span>
          </div>
        )}

        {/* Brand & Price */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Brand
            </label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Zippo"
              className="w-full px-3.5 py-2.5 text-base sm:text-sm font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              style={{ fontSize: '16px' }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Price ({currency}) <span className="text-rose-500 font-bold">*</span>
            </label>
            <input
              type="number"
              step="1"
              min="1"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="450"
              required
              className="w-full px-3.5 py-2.5 text-base sm:text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              style={{ fontSize: '16px' }}
            />
          </div>
        </div>

        {/* Size in ML */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Size in ML (Default 130)
          </label>
          <input
            type="number"
            step="1"
            min="10"
            max="1000"
            value={sizeMl}
            onChange={(e) => setSizeMl(e.target.value)}
            placeholder="130"
            className="w-full px-3.5 py-2.5 text-base sm:text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            style={{ fontSize: '16px' }}
          />
        </div>

        {/* Start Date & Time */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Start Date & Time (Editable)
          </label>
          <input
            type="datetime-local"
            value={startDate}
            onChange={(e) => {
              const val = e.target.value;
              setStartDate(val);
              if (val && previousStartDate && !isNaN(previousStartDate.getTime())) {
                const chosen = new Date(val);
                if (chosen.getTime() <= previousStartDate.getTime()) {
                  setDateError(
                    `Note: Bottle #${latestBottle?.bottleNumber || 1} started on ${previousStartDate.toLocaleDateString()}. New start time will be aligned chronologically.`
                  );
                } else {
                  setDateError('');
                }
              } else {
                setDateError('');
              }
            }}
            className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            style={{ fontSize: '16px' }}
          />
          {dateError && (
            <p className="text-xs text-amber-600 dark:text-amber-400 font-medium mt-1 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{dateError}</span>
            </p>
          )}
        </div>

        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 text-[11px] text-amber-900 dark:text-amber-300 leading-snug">
          The new bottle will start full ({parsedSize} ML). The previous bottle will end at this start time and remain preserved in history.
        </div>
      </div>
    </TypedVerificationModal>
  );
}
