import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Camera, X, Loader2, Sparkles, AlertCircle, CheckCircle2, WifiOff } from 'lucide-react';
import { FuelBottle } from '../types';
import { compressImageToJpeg } from '../utils/imageCompressor';
import { fetchWithAuth, useAiOfflineStatus } from '../utils/api';
import { useToast } from '../context/ToastContext';

interface CheckFuelLevelModalProps {
  isOpen: boolean;
  onClose: () => void;
  bottle: FuelBottle | null;
}

export function CheckFuelLevelModal({ isOpen, onClose, bottle }: CheckFuelLevelModalProps) {
  const { showToast } = useToast();
  const aiOffline = useAiOfflineStatus();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [result, setResult] = useState<{
    estimatedLevelMl: number;
    estimatedPct: number;
    comparison: string;
    differenceMl: number;
    isConsistent: boolean;
    notes?: string;
  } | null>(null);

  if (!isOpen) return null;

  const currentLevelMl = bottle ? Math.max(0, bottle.currentLevelMl) : 0;
  const bottleSizeMl = bottle?.sizeMl || 130;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setResult(null);
    setIsAnalyzing(true);

    try {
      // Compress to max 1280px JPEG
      const compressed = await compressImageToJpeg(file, 1280, 0.82);
      setImagePreview(`data:image/jpeg;base64,${compressed.base64}`);

      const res = await fetchWithAuth('/api/ai/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
          mode: 'fuel_level',
          currentAppLevelMl: currentLevelMl,
          bottleSizeMl
        })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const apiErr: any = new Error(err.error || 'Failed to estimate fuel level');
        apiErr.status = res.status;
        throw apiErr;
      }

      const data = await res.json();
      setResult(data);
      showToast('Visual estimation complete.', 'success');
    } catch (err: any) {
      if (err?.status === 429) {
        showToast(err.message || 'AI rate limit reached. Please try again later.', 'error');
      } else {
        showToast('AI is offline. Check connection and try again.', 'info');
      }
    } finally {
      setIsAnalyzing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReset = () => {
    setImagePreview(null);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 safe-pt safe-pb bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4 safe-dialog-max-h overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Check Canister Fuel Level
              </h3>
              <p className="text-[10px] text-slate-400">Photo comparison with app tracking</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Instructions */}
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Take a photo of your physical lighter fluid canister. Gemini will estimate its liquid fullness and compare it against your logged records.
        </p>

        {/* Photo Uploader / Capture Area */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />

        {aiOffline ? (
          <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <WifiOff className="w-4 h-4 text-slate-400 shrink-0" />
            <span>AI is offline right now. Your fuel tracking continues normally.</span>
          </div>
        ) : !imagePreview ? (
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="w-full p-6 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500 dark:hover:border-amber-400 rounded-2xl flex flex-col items-center justify-center gap-2 bg-slate-50 dark:bg-slate-800/40 transition-colors cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 group-hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 flex items-center justify-center transition-colors">
              <Camera className="w-6 h-6" />
            </div>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Take or upload bottle photo
            </span>
            <span className="text-[10px] text-slate-400">
              Camera or photo gallery (shrunk to 1280px)
            </span>
          </button>
        ) : (
          <div className="space-y-3">
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-4/3 bg-slate-900 flex items-center justify-center">
              <img
                src={imagePreview}
                alt="Bottle preview"
                className="w-full h-full object-contain"
              />
              {isAnalyzing && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                  <span className="text-xs font-semibold">Estimating fuel volume...</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold block text-center"
            >
              Take another photo
            </button>
          </div>
        )}

        {/* Results Card */}
        {result && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-3 animate-in fade-in">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                {result.isConsistent ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                )}
                <span>Comparison Result</span>
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                  result.isConsistent
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                }`}
              >
                {result.isConsistent ? 'Consistent' : 'Variance Detected'}
              </span>
            </div>

            {/* Side-by-side Level Comparison */}
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">App Tracked</span>
                <p className="text-base font-black font-mono text-slate-900 dark:text-white mt-0.5">
                  {currentLevelMl.toFixed(1)} ML
                </p>
                <span className="text-[10px] text-slate-400">
                  {Math.round((currentLevelMl / bottleSizeMl) * 100)}%
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800/60">
                <span className="text-[10px] text-amber-600 dark:text-amber-400 uppercase font-bold flex items-center justify-center gap-0.5">
                  <Sparkles className="w-2.5 h-2.5" /> Photo Estimate
                </span>
                <p className="text-base font-black font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                  ~{result.estimatedLevelMl} ML
                </p>
                <span className="text-[10px] text-slate-400">
                  ~{result.estimatedPct}%
                </span>
              </div>
            </div>

            {/* Verdict statement */}
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs font-semibold text-slate-800 dark:text-slate-200">
              {result.comparison}
            </div>

            <div className="space-y-1 text-[10px] text-slate-400 italic">
              <p>• Rough visual estimate. Does not alter your logged fuel data.</p>
              <p>• AI-generated, may be wrong.</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>,
    document.body
  );
}
