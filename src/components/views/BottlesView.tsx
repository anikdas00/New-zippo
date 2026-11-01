import React, { useState } from 'react';
import {
  Cylinder,
  Plus,
  CheckCircle2,
  Calendar,
  Clock,
  Droplets,
  Edit2,
  Trash2,
  Sparkles,
  Lock,
  ArrowRight
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { FuelBottle } from '../../types';
import { NewBottleModal } from '../NewBottleModal';
import { TypedVerificationModal } from '../TypedVerificationModal';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, safeNumber } from '../../utils/formatters';

export function BottlesView() {
  const {
    bottles,
    activeBottle,
    refills,
    profile,
    editBottle,
    deleteBottle,
    setActiveBottle
  } = useData();
  const { showToast } = useToast();

  const [isNewBottleModalOpen, setIsNewBottleModalOpen] = useState(false);
  const [bottleToEdit, setBottleToEdit] = useState<FuelBottle | null>(null);
  const [bottleToDelete, setBottleToDelete] = useState<FuelBottle | null>(null);

  // Edit bottle form state
  const [editPrice, setEditPrice] = useState('');
  const [editSize, setEditSize] = useState('');
  const [editStartDate, setEditStartDate] = useState('');

  const currency = profile?.currencySymbol || '৳';

  const startEdit = (bottle: FuelBottle) => {
    setBottleToEdit(bottle);
    setEditPrice(String(bottle.price || 450));
    setEditSize(String(bottle.sizeMl || 130));
    if (bottle.startDate) {
      const d = new Date(bottle.startDate);
      const tzOffset = d.getTimezoneOffset() * 60000;
      setEditStartDate(new Date(d.getTime() - tzOffset).toISOString().slice(0, 16));
    } else {
      setEditStartDate('');
    }
  };

  const handleConfirmEdit = async () => {
    if (!bottleToEdit) return;
    const parsedPrice = parseFloat(editPrice) || bottleToEdit.price;
    const parsedSize = parseFloat(editSize) || bottleToEdit.sizeMl;
    const isoStart = editStartDate ? new Date(editStartDate).toISOString() : bottleToEdit.startDate;

    await editBottle(bottleToEdit.id, {
      price: parsedPrice,
      pricePaid: parsedPrice,
      sizeMl: parsedSize,
      totalCapacityMl: parsedSize,
      startDate: isoStart
    });
    setBottleToEdit(null);
  };

  return (
    <div className="space-y-4 pb-14 animate-in fade-in duration-200">
      {/* View Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <Cylinder className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
              Fuel Bottles History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Canister timeline, longevity & consumption
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsNewBottleModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>New Bottle</span>
        </button>
      </div>

      {/* Bottles List (Newest First) */}
      <div className="space-y-3">
        {bottles.length === 0 ? (
          <div className="rounded-3xl p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <Cylinder className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No Bottles Recorded</p>
            <p className="text-xs text-slate-400 mt-1 mb-4">Tap New Bottle to add your first lighter fluid canister.</p>
            <button
              type="button"
              onClick={() => setIsNewBottleModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-white shadow-xs"
            >
              Add First Bottle
            </button>
          </div>
        ) : (
          bottles.map((bottle) => {
            const isActive = !bottle.endDate && !bottle.isArchived;

            // Compute bottle statistics
            const bottleRefills = refills.filter((r) => {
              if (r.bottleId && r.bottleId === bottle.id) return true;
              if (bottle.startDate) {
                if (r.timestamp < bottle.startDate) return false;
                if (bottle.endDate && r.timestamp > bottle.endDate) return false;
                return true;
              }
              return false;
            });

            const mlUsed = bottleRefills.reduce((sum, r) => sum + (Number(r.amountMl) || 0), 0);
            const refillsCount = bottleRefills.length;

            // Format dates
            const startD = bottle.startDate ? new Date(bottle.startDate) : new Date(bottle.createdAt || 0);
            const formattedStart = formatDateTime(startD);

            let formattedEnd = 'In use';
            let durationText = '';

            if (bottle.endDate) {
              const endD = new Date(bottle.endDate);
              formattedEnd = formatDateTime(endD);
              const diffDays = Math.max(1, Math.round((endD.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24)));
              durationText = `Lasted ${diffDays} day${diffDays === 1 ? '' : 's'}`;
            } else {
              const nowDiff = Math.max(0, Math.round((Date.now() - startD.getTime()) / (1000 * 60 * 60 * 24)));
              durationText = nowDiff === 0 ? 'Started today' : `Active for ${nowDiff} day${nowDiff === 1 ? '' : 's'}`;
            }

            const capacity = bottle.sizeMl || 130;
            const remaining = Math.max(0, bottle.currentLevelMl);

            return (
              <div
                key={bottle.id}
                className={`rounded-2xl p-4 border transition-all ${
                  isActive
                    ? 'bg-amber-500/5 dark:bg-amber-950/20 border-amber-500/50 shadow-xs ring-1 ring-amber-500/30'
                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800/80'
                }`}
              >
                {/* Bottle Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-extrabold flex items-center justify-center font-mono text-sm">
                      #{bottle.bottleNumber}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                          Bottle #{bottle.bottleNumber} ({capacity} ML)
                        </h3>
                        {isActive ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                            In use
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            Archived
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-0.5">
                        {durationText}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(bottle)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit bottle (requires password)"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setBottleToDelete(bottle)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Delete bottle"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Timeline Dates */}
                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80 text-slate-500 dark:text-slate-400">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Start</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{formattedStart}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">End</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{formattedEnd}</span>
                  </div>
                </div>

                {/* Consumption Stats */}
                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-3">
                    <span>
                      <strong className="text-slate-900 dark:text-white font-mono">{mlUsed.toFixed(1)} ML</strong> used
                    </span>
                    <span>·</span>
                    <span>
                      <strong className="text-slate-900 dark:text-white font-mono">{refillsCount}</strong> refill{refillsCount === 1 ? '' : 's'}
                    </span>
                  </div>

                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                    {currency}{bottle.price}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Bottle Modal */}
      <NewBottleModal
        isOpen={isNewBottleModalOpen}
        onClose={() => setIsNewBottleModalOpen(false)}
      />

      {/* Delete Bottle Modal (Requires Password + Typed word "delete") */}
      {bottleToDelete && (
        <TypedVerificationModal
          isOpen={true}
          onClose={() => setBottleToDelete(null)}
          onConfirm={async () => {
            await deleteBottle(bottleToDelete.id);
            setBottleToDelete(null);
          }}
          actionType="delete"
          expectedWord="delete"
          summaryLine={`Delete Bottle #${bottleToDelete.bottleNumber} (${bottleToDelete.sizeMl} ML)`}
          toastMessage="Bottle deleted"
          confirmLabel="Delete Bottle"
          requirePassword={true}
        />
      )}

      {/* Edit Bottle Modal (Password Protected) */}
      {bottleToEdit && (
        <TypedVerificationModal
          isOpen={true}
          onClose={() => setBottleToEdit(null)}
          onConfirm={handleConfirmEdit}
          actionType="add"
          expectedWord="add"
          summaryLine={`Update Bottle #${bottleToEdit.bottleNumber}`}
          toastMessage="Bottle updated"
          confirmLabel="Save Changes"
          requirePassword={true}
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Size (ML)
                </label>
                <input
                  type="number"
                  value={editSize}
                  onChange={(e) => setEditSize(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Price ({currency})
                </label>
                <input
                  type="number"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Start Date & Time
              </label>
              <input
                type="datetime-local"
                value={editStartDate}
                onChange={(e) => setEditStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                style={{ fontSize: '16px' }}
              />
            </div>
          </div>
        </TypedVerificationModal>
      )}
    </div>
  );
}
