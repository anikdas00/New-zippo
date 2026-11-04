import React, { useState, useEffect, useRef } from 'react';
import { X, Share2, Download, Calendar, Flame, Sparkles, Check } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';

interface MonthlyReportCardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MonthlyReportCardModal({ isOpen, onClose }: MonthlyReportCardModalProps) {
  const { refills, bottles, activeBottle, activeLighter, profile } = useData();
  const { showToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  const [imageUrl, setImageUrl] = useState<string>('');
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);

  // Collect all months available from refills or last 6 months
  const availableMonths = React.useMemo(() => {
    const monthsSet = new Set<string>();
    const now = new Date();
    // Default current month
    monthsSet.add(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);

    refills.forEach((r) => {
      if (r.timestamp) {
        const d = new Date(r.timestamp);
        if (!isNaN(d.getTime())) {
          monthsSet.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
        }
      }
    });

    return Array.from(monthsSet).sort().reverse();
  }, [refills]);

  const currency = profile?.currencySymbol || '৳';

  // Compute stats for selected month
  const monthStats = React.useMemo(() => {
    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10) - 1;

    const monthRefills = refills.filter((r) => {
      const d = new Date(r.timestamp);
      return d.getFullYear() === year && d.getMonth() === month;
    });

    const totalMl = monthRefills.reduce((sum, r) => sum + (Number(r.amountMl) || 0), 0);
    const refillCount = monthRefills.length;
    const avgRefillMl = refillCount > 0 ? (totalMl / refillCount).toFixed(1) : '0';

    // Cost estimate based on bottle price per ML
    const activePrice = activeBottle?.price || 450;
    const activeCapacity = activeBottle?.sizeMl || 130;
    const costPerMl = activePrice / activeCapacity;
    const estimatedCost = Math.round(totalMl * costPerMl);

    // Days span / longevity
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const burnRatePerDay = (totalMl / daysInMonth).toFixed(1);

    const monthName = new Date(year, month, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric'
    });

    return {
      monthName,
      totalMl: Number(totalMl.toFixed(1)),
      refillCount,
      avgRefillMl,
      estimatedCost,
      burnRatePerDay,
      bottleRemaining: activeBottle?.currentLevelMl ?? 130
    };
  }, [selectedMonth, refills, activeBottle]);

  // Render High-Resolution Canvas
  useEffect(() => {
    if (!isOpen) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 1080;
    const height = 1350;
    canvas.width = width;
    canvas.height = height;

    // 1. Background deep gradient
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#090d16');
    bgGrad.addColorStop(0.5, '#0e1626');
    bgGrad.addColorStop(1, '#070a12');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle background glowing circles
    const glow1 = ctx.createRadialGradient(200, 250, 10, 200, 250, 380);
    glow1.addColorStop(0, 'rgba(245, 158, 11, 0.15)');
    glow1.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, height);

    const glow2 = ctx.createRadialGradient(880, 1000, 20, 880, 1000, 450);
    glow2.addColorStop(0, 'rgba(234, 88, 12, 0.12)');
    glow2.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, width, height);

    // Outer framing border
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(40, 40, width - 80, height - 80);

    // Inner subtle card
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.fillRect(60, 60, width - 120, height - 120);

    // 2. Header Brand
    ctx.textAlign = 'center';

    // Flame emoji or icon
    ctx.font = '64px sans-serif';
    ctx.fillText('🔥', width / 2, 160);

    ctx.font = 'bold 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#f59e0b';
    ctx.letterSpacing = '4px';
    ctx.fillText('ZIPPO REFILL TRACKER', width / 2, 220);

    ctx.font = '500 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.letterSpacing = '1px';
    ctx.fillText('MONTHLY FUEL PERFORMANCE REPORT', width / 2, 260);

    // Divider line
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 300);
    ctx.lineTo(width - 120, 300);
    ctx.stroke();

    // 3. Month Title
    ctx.font = 'bold 56px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(monthStats.monthName.toUpperCase(), width / 2, 380);

    // Active Lighter Tag
    const lighterText = `LIGHTER: ${(activeLighter?.name || 'Standard Zippo').toUpperCase()} (${activeLighter?.finish || 'BRUSHED CHROME'})`;
    ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(lighterText, width / 2, 425);

    // 4. Hero Stat: Total Fuel Consumed
    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    ctx.beginPath();
    ctx.roundRect(140, 465, width - 280, 200, 32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('TOTAL FUEL CONSUMED', width / 2, 515);

    ctx.font = 'bold 96px "JetBrains Mono", monospace, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${monthStats.totalMl} ML`, width / 2, 615);

    // 5. 2x2 Grid Stats
    const cards = [
      {
        label: 'REFILL COUNT',
        val: `${monthStats.refillCount}`,
        sub: 'Times Refilled',
        x: 140,
        y: 700
      },
      {
        label: 'ESTIMATED COST',
        val: `${currency}${monthStats.estimatedCost}`,
        sub: 'Fluid Expended',
        x: 550,
        y: 700
      },
      {
        label: 'AVG REFILL SIZE',
        val: `${monthStats.avgRefillMl} ML`,
        sub: 'Per Fill-up',
        x: 140,
        y: 890
      },
      {
        label: 'CANISTER REMAINING',
        val: `${monthStats.bottleRemaining} ML`,
        sub: 'Active Canister Level',
        x: 550,
        y: 890
      }
    ];

    cards.forEach((card) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.beginPath();
      ctx.roundRect(card.x, card.y, 390, 160, 24);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(card.label, card.x + 28, card.y + 44);

      ctx.font = 'bold 44px "JetBrains Mono", monospace, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(card.val, card.x + 28, card.y + 102);

      ctx.font = '18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText(card.sub, card.x + 28, card.y + 134);
    });

    // 6. Footer / Watermark
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 1100);
    ctx.lineTo(width - 120, 1100);
    ctx.stroke();

    ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('OFFICIAL ZIPPO FUEL REPORT', width / 2, 1160);

    ctx.font = '18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(
      `Generated on ${new Date().toLocaleDateString('en-US', { dateStyle: 'medium' })} • Personal Lighter Log`,
      width / 2,
      1200
    );

    // Export to Data URL and Blob
    canvas.toBlob((blob) => {
      if (blob) {
        setImageBlob(blob);
        const url = URL.createObjectURL(blob);
        setImageUrl(url);
      }
    }, 'image/png');
  }, [isOpen, selectedMonth, monthStats, activeLighter, currency]);

  if (!isOpen) return null;

  const handleShare = async () => {
    if (!imageBlob) return;
    const file = new File([imageBlob], `zippo-report-${selectedMonth}.png`, {
      type: 'image/png'
    });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: `Zippo Fuel Report - ${monthStats.monthName}`,
          text: `My Zippo fuel report for ${monthStats.monthName}: ${monthStats.totalMl} ML refilled across ${monthStats.refillCount} refills!`,
          files: [file]
        });
        showToast('Shared report card!', 'success');
        return;
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          handleDownload();
        }
      }
    } else {
      handleDownload();
    }
  };

  const handleDownload = () => {
    if (!imageUrl) return;
    const a = document.createElement('a');
    a.href = imageUrl;
    a.download = `zippo-report-${selectedMonth}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('Report card downloaded!', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-bold text-white">Monthly Report Card</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Month Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-amber-500" />
            <span>Select Month</span>
          </label>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-700 bg-slate-800 text-white font-medium"
          >
            {availableMonths.map((m) => {
              const [y, mon] = m.split('-');
              const name = new Date(parseInt(y, 10), parseInt(mon, 10) - 1, 1).toLocaleDateString(
                'en-US',
                { month: 'long', year: 'numeric' }
              );
              return (
                <option key={m} value={m}>
                  {name}
                </option>
              );
            })}
          </select>
        </div>

        {/* Hidden Canvas used for rendering */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Live Preview of Generated Card */}
        <div className="rounded-2xl overflow-hidden border border-amber-500/30 shadow-lg bg-black/40">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt="Monthly Report Preview"
              className="w-full h-auto object-contain max-h-72 rounded-2xl"
            />
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">
              Generating report card...
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={handleShare}
            className="flex-1 py-3 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white font-bold text-xs shadow-md shadow-orange-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Share Card</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-xs border border-slate-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download</span>
          </button>
        </div>
      </div>
    </div>
  );
}
