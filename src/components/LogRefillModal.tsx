import React, { useState, useEffect, useRef } from 'react';
import { Fuel, AlertTriangle, Mic, MicOff, Sparkles, Send, Loader2, Check, Flame, WifiOff } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useData } from '../context/DataContext';
import { TypedVerificationModal } from './TypedVerificationModal';
import { formatDisplayDate, formatDisplayTime } from '../utils/formatters';
import { fetchWithAuth, useAiOfflineStatus } from '../utils/api';
import { useToast } from '../context/ToastContext';

interface LogRefillModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LogRefillModal({ isOpen, onClose }: LogRefillModalProps) {
  const { profile, activeBottle, addRefill, deleteRefill, dismissCelebration, lighters, activeLighter } = useData();
  const { showToast } = useToast();

  const isAiEnabled = profile?.aiEnabled !== false;
  const aiOffline = useAiOfflineStatus();
  const canUseAiQuickLog = isAiEnabled && !aiOffline;
  const defaultAmount = profile?.defaultRefillAmount ?? 9;

  const [selectedLighterId, setSelectedLighterId] = useState<string>(activeLighter?.id || '');
  const [activeTab, setActiveTab] = useState<'standard' | 'quick'>('standard');
  const [amountInput, setAmountInput] = useState<string>(String(defaultAmount));
  const [notes, setNotes] = useState<string>('');

  // Quick Log State
  const [quickInput, setQuickInput] = useState<string>('');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [micError, setMicError] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parsedData, setParsedData] = useState<{
    ml: number;
    timestamp: string;
    notes: string;
    confidence: number;
    transcript?: string;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);

  useEffect(() => {
    if (isOpen) {
      setAmountInput(String(profile?.defaultRefillAmount ?? 9));
      setSelectedLighterId(activeLighter?.id || (lighters.length > 0 ? lighters[0].id : ''));
      setNotes('');
      setQuickInput('');
      setParsedData(null);
      setMicError('');
      setActiveTab('standard');
      stopRecording();
    }
  }, [isOpen, profile?.defaultRefillAmount, activeLighter?.id]);

  useEffect(() => {
    if (aiOffline && activeTab === 'quick') {
      setActiveTab('standard');
    }
  }, [aiOffline, activeTab]);

  // Clean up media recorder on unmount
  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, []);

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setIsRecording(false);
  };

  const handleStartRecording = async () => {
    setMicError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicError('Audio recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        await handleAudioProcess(audioBlob, recorder.mimeType || 'audio/webm');
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);

      const startTime = Date.now();
      timerIntervalRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        setRecordingSeconds(elapsed);
        if (elapsed >= 30) {
          stopRecording();
        }
      }, 500);
    } catch (err: any) {
      console.warn('Microphone permission denied or error:', err);
      setMicError('Microphone permission was denied. You can type your refill details instead.');
      setIsRecording(false);
    }
  };

  const handleAudioProcess = async (blob: Blob, mimeType: string) => {
    setIsParsing(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = (reader.result as string).split(',')[1];
        try {
          const res = await fetchWithAuth('/api/ai/parse', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64Data,
              mimeType,
              defaultMl: defaultAmount
            })
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const apiErr: any = new Error(errData.error || 'Server parsing error');
            apiErr.status = res.status;
            throw apiErr;
          }

          const data = await res.json();
          setParsedData(data);
          setAmountInput(String(data.ml));
          if (data.notes) setNotes(data.notes);
          if (data.transcript) setQuickInput(data.transcript);
          showToast(`Parsed: ${data.ml} ML from voice memo.`, 'success');
        } catch (e: any) {
          if (e?.status === 429) {
            showToast(e.message || 'AI rate limit reached. Please wait a moment.', 'error');
          } else {
            showToast('AI is offline. Enter refill amount below.', 'info');
            setActiveTab('standard');
          }
        } finally {
          setIsParsing(false);
        }
      };
      reader.readAsDataURL(blob);
    } catch (err) {
      setIsParsing(false);
    }
  };

  const handleTextQuickParse = async () => {
    if (!quickInput.trim()) return;
    setIsParsing(true);
    try {
      const res = await fetchWithAuth('/api/ai/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: quickInput.trim(),
          defaultMl: defaultAmount
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const apiErr: any = new Error(errData.error || 'Server parsing error');
        apiErr.status = res.status;
        throw apiErr;
      }

      const data = await res.json();
      setParsedData(data);
      setAmountInput(String(data.ml));
      if (data.notes) setNotes(data.notes);
      showToast(`Parsed: ${data.ml} ML from text.`, 'success');
    } catch (e: any) {
      if (e?.status === 429) {
        showToast(e.message || 'AI rate limit reached. Please wait a moment.', 'error');
      } else {
        showToast('AI is offline. Enter refill amount below.', 'info');
        setActiveTab('standard');
      }
    } finally {
      setIsParsing(false);
    }
  };

  const parsedAmount = parseFloat(amountInput);
  const isAmountValid = Number.isFinite(parsedAmount) && parsedAmount >= 1 && parsedAmount <= 130;
  const safeDisplayAmount = Number.isFinite(parsedAmount) ? parsedAmount : 0;
  const fuelLeft = activeBottle ? Math.max(0, activeBottle.currentLevelMl) : 0;
  const isOverRemaining = activeBottle && safeDisplayAmount > fuelLeft;

  const currentSelectedLighter =
    lighters.find((l) => l.id === selectedLighterId) || activeLighter;

  const targetDate = parsedData?.timestamp ? new Date(parsedData.timestamp) : new Date();
  const dateStr = formatDisplayDate(targetDate);
  const timeStr = formatDisplayTime(targetDate);
  const summaryLine = `Add refill: ${safeDisplayAmount || 9} ML to ${currentSelectedLighter?.name || 'Zippo'} on ${dateStr}, ${timeStr}`;

  const handleConfirm = async () => {
    if (!isAmountValid) {
      throw new Error('Fuel amount must be between 1 and 130 ML.');
    }
    const createdRefillId = await addRefill(parsedAmount, notes, selectedLighterId);

    if (profile?.motionEnabled !== false) {
      try {
        confetti({
          particleCount: 45,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#f97316', '#fbbf24', '#3b82f6', '#ea580c']
        });
      } catch {}
    }

    showToast(`Refill logged (${parsedAmount} ML)`, 'success', {
      durationMs: 8000,
      position: 'bottom',
      actionLabel: 'Undo',
      onAction: async () => {
        dismissCelebration();
        await deleteRefill(createdRefillId, true);
        showToast('Refill undone', 'info');
      }
    });
  };

  return (
    <TypedVerificationModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      actionType="add"
      expectedWord="add"
      summaryLine={summaryLine}
      toastMessage="Refill added"
      suppressSuccessToast={true}
      confirmLabel="Add Refill"
    >
      <div className="space-y-3.5">
        {/* Section 15a: Lighter Selector */}
        {lighters.length > 0 && (
          <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-500" />
              <span>Target Lighter:</span>
            </span>
            <select
              value={selectedLighterId}
              onChange={(e) => setSelectedLighterId(e.target.value)}
              className="px-2.5 py-1 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              {lighters.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} {l.finish ? `(${l.finish})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Small friendly offline note if AI is enabled in Settings but server is unreachable */}
        {isAiEnabled && aiOffline && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-600 dark:text-slate-300">
            <WifiOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>AI is offline — standard logging is ready below.</span>
          </div>
        )}

        {/* Tab Switcher: Standard vs Quick Log */}
        {canUseAiQuickLog && (
          <div className="flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('standard')}
              className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'standard'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Standard Entry
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quick')}
              className={`flex-1 py-1.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'quick'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-amber-600 dark:text-amber-400 hover:text-amber-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Quick Log (AI)</span>
            </button>
          </div>
        )}

        {/* QUICK LOG TAB */}
        {activeTab === 'quick' && canUseAiQuickLog && (
          <div className="space-y-3 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wide flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Voice or Natural Text
              </span>
              <span className="text-[10px] text-slate-400">EN / বাংলা / Banglish</span>
            </div>

            {/* Mic / Text Input Row */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleTextQuickParse()}
                  placeholder='e.g. "8 ml an hour ago" or "ami 9ml refill korlam"'
                  disabled={isRecording || isParsing}
                  className="w-full pl-3 pr-8 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                {quickInput.trim() && (
                  <button
                    type="button"
                    onClick={handleTextQuickParse}
                    disabled={isParsing}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-amber-600 hover:text-amber-700"
                  >
                    {isParsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                )}
              </div>

              {/* Mic Button */}
              <button
                type="button"
                onClick={isRecording ? stopRecording : handleStartRecording}
                disabled={isParsing}
                title={isRecording ? 'Stop recording' : 'Record voice memo (max 30s)'}
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                  isRecording
                    ? 'bg-rose-500 text-white animate-pulse shadow-md ring-2 ring-rose-500/30'
                    : 'bg-amber-500 text-white hover:bg-amber-600 active:scale-95'
                }`}
              >
                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>

            {/* Live recording timer indicator */}
            {isRecording && (
              <div className="flex items-center justify-between text-xs font-mono text-rose-600 dark:text-rose-400 pt-1">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  Recording... speak clearly
                </span>
                <span>{recordingSeconds}s / 30s</span>
              </div>
            )}

            {isParsing && (
              <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Gemini is extracting refill details...</span>
              </div>
            )}

            {micError && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg border border-rose-200 dark:border-rose-900/60">
                {micError}
              </p>
            )}

            {/* Editable Parsed Result Card */}
            {parsedData && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800/80 shadow-xs space-y-2 animate-in fade-in">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Extracted from Quick Log
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    Confidence {Math.round(parsedData.confidence * 100)}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500">Refill ML</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      max="130"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      className="w-full px-2 py-1 font-mono font-bold text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500">Date & Time</label>
                    <div className="text-[11px] font-mono px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 truncate">
                      {dateStr}, {timeStr}
                    </div>
                  </div>
                </div>

                <p className="text-[10px] text-slate-400 italic">
                  AI-generated, may be wrong. Adjust values above if needed.
                </p>
              </div>
            )}
          </div>
        )}

        {/* STANDARD ENTRY TAB / VALUES */}
        {(activeTab === 'standard' || !canUseAiQuickLog) && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Fuel className="w-4 h-4 text-amber-500" />
                Fuel Amount (ML)
              </label>
              <span className="text-[11px] text-slate-400 font-mono">
                In bottle: <span className="font-semibold text-slate-700 dark:text-slate-200">{fuelLeft.toFixed(1)} ML</span>
              </span>
            </div>

            <div className="relative">
              <input
                type="number"
                step="0.1"
                min="1"
                max="130"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="9"
                className="w-full px-4 py-3 text-lg font-bold font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                style={{ fontSize: '18px' }}
              />
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                ML
              </div>
            </div>

            {amountInput.trim() !== '' && !isAmountValid && (
              <p className="mt-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                Enter an amount between 1 and 130 ML.
              </p>
            )}

            {/* Quick preset chips */}
            <div className="flex gap-1.5 mt-2">
              {[4.5, 9, 12, 15].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmountInput(String(preset))}
                  className={`text-xs px-2.5 py-1 rounded-lg border font-mono transition-colors ${
                    safeDisplayAmount === preset
                      ? 'bg-amber-500 text-white border-amber-600 font-semibold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {preset} ml
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Over-fuel warning */}
        {isOverRemaining && (
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 dark:text-amber-300 leading-tight">
              Only <span className="font-bold">{fuelLeft.toFixed(1)} ML</span> left in this bottle. You can still proceed.
            </p>
          </div>
        )}

        {/* Optional quick note */}
        <div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional note (e.g. full soak, outdoor weekend)"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500"
            style={{ fontSize: '16px' }}
          />
        </div>
      </div>
    </TypedVerificationModal>
  );
}
