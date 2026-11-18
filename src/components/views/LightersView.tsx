import React, { useState } from 'react';
import {
  Flame,
  Plus,
  Edit2,
  Trash2,
  Check,
  Fuel,
  Sparkles,
  ArrowRightLeft,
  AlertTriangle,
  History,
  ShieldAlert
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { Lighter } from '../../types';
import { TypedVerificationModal } from '../TypedVerificationModal';
import { formatDisplayDate } from '../../utils/formatters';

const LIGHTER_FINISHES = [
  'Brushed Chrome',
  'Street Chrome',
  'High Polish Chrome',
  'Brushed Brass',
  'High Polish Brass',
  '1941 Replica',
  'Armor Case',
  'Matte Black',
  'Antique Silver',
  'Venetian Brass'
];

export function LightersView() {
  const {
    lighters,
    activeLighter,
    setActiveLighter,
    addLighter,
    editLighter,
    deleteLighter,
    refills
  } = useData();

  const { showToast } = useToast();

  // Add Modal State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newFinish, setNewFinish] = useState('Brushed Chrome');

  // Edit / Rename Modal State
  const [editingLighter, setEditingLighter] = useState<Lighter | null>(null);
  const [editName, setEditName] = useState('');
  const [editFinish, setEditFinish] = useState('Brushed Chrome');

  // Delete Modal State
  const [deletingLighter, setDeletingLighter] = useState<Lighter | null>(null);
  const [refillAction, setRefillAction] = useState<'move' | 'delete'>('move');
  const [targetLighterId, setTargetLighterId] = useState<string>('');

  const handleStartAdd = () => {
    setNewName('');
    setNewFinish('Brushed Chrome');
    setIsAddOpen(true);
  };

  const handleConfirmAdd = async () => {
    if (!newName.trim()) return;
    await addLighter(newName.trim(), newFinish);
    setIsAddOpen(false);
    showToast(`Added ${newName.trim()}!`, 'success');
  };

  const handleStartEdit = (lighter: Lighter) => {
    setEditingLighter(lighter);
    setEditName(lighter.name);
    setEditFinish(lighter.finish || 'Brushed Chrome');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLighter || !editName.trim()) return;
    await editLighter(editingLighter.id, {
      name: editName.trim(),
      finish: editFinish
    });
    setEditingLighter(null);
    showToast('Lighter updated!', 'success');
  };

  const handleStartDelete = (lighter: Lighter) => {
    setDeletingLighter(lighter);
    setRefillAction('move');
    const otherLighters = lighters.filter((l) => l.id !== lighter.id);
    if (otherLighters.length > 0) {
      setTargetLighterId(otherLighters[0].id);
    } else {
      setTargetLighterId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingLighter) return;
    await deleteLighter(deletingLighter.id, refillAction, targetLighterId);
    showToast(`Deleted ${deletingLighter.name}`, 'info');
    setDeletingLighter(null);
  };

  // Calculate refills and ML for a given lighter
  const getLighterStats = (lighterId: string) => {
    const lighterRefills = refills.filter(
      (r) => r.lighterId === lighterId || (!r.lighterId && lighterId.includes('default'))
    );
    const totalMl = lighterRefills.reduce((sum, r) => sum + (Number(r.amountMl) || 0), 0);
    const lastRefill = lighterRefills.length > 0 ? lighterRefills[0] : null;
    return {
      count: lighterRefills.length,
      totalMl: Number(totalMl.toFixed(1)),
      lastDate: lastRefill?.timestamp ? formatDisplayDate(lastRefill.timestamp) : null
    };
  };

  const deletingRefillCount = deletingLighter
    ? refills.filter(
        (r) =>
          r.lighterId === deletingLighter.id ||
          (!r.lighterId && deletingLighter.id.includes('default'))
      ).length
    : 0;

  const eligibleMoveTargets = lighters.filter((l) => l.id !== deletingLighter?.id);

  return (
    <div className="space-y-5 pb-16 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
              My Lighters
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Manage your Zippo collection and active fuel assignments
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleStartAdd}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white font-bold text-xs shadow-md shadow-orange-500/20 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Lighter</span>
        </button>
      </div>

      {/* Lighters List */}
      <div className="space-y-3">
        {lighters.map((lighter) => {
          const isActive = activeLighter?.id === lighter.id;
          const stats = getLighterStats(lighter.id);

          return (
            <div
              key={lighter.id}
              className={`rounded-3xl p-5 border transition-all ${
                isActive
                  ? 'bg-amber-500/5 dark:bg-amber-950/20 border-amber-500/40 dark:border-amber-500/30 shadow-md shadow-amber-500/5 ring-1 ring-amber-500/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800/80 shadow-xs'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Flame className="w-6 h-6" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                        {lighter.name}
                      </h3>
                      {isActive && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500 text-white shadow-xs">
                          Active
                        </span>
                      )}
                      {lighter.isDefault && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          Primary
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-0.5">
                      {lighter.finish || 'Standard Chrome'}
                    </p>
                  </div>
                </div>

                {/* Edit & Delete Action Buttons */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(lighter)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    aria-label={`Edit ${lighter.name}`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>

                  {lighters.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleStartDelete(lighter)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      aria-label={`Delete ${lighter.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Stats Bar */}
              <div className="grid grid-cols-3 gap-2 mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 text-center">
                <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl">
                  <span className="block text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                    Refills
                  </span>
                  <span className="text-sm font-extrabold font-mono text-slate-800 dark:text-slate-100">
                    {stats.count}
                  </span>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl">
                  <span className="block text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                    Total Fuel
                  </span>
                  <span className="text-sm font-extrabold font-mono text-slate-800 dark:text-slate-100">
                    {stats.totalMl} ML
                  </span>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl">
                  <span className="block text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                    Last Refill
                  </span>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate block mt-0.5">
                    {stats.lastDate || 'None yet'}
                  </span>
                </div>
              </div>

              {/* Set Active Button if Not Active */}
              {!isActive && (
                <div className="mt-3.5">
                  <button
                    type="button"
                    onClick={() => setActiveLighter(lighter.id)}
                    className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-white dark:hover:bg-amber-500 text-slate-700 dark:text-slate-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Set as Active Lighter</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Lighter Modal (with typed verification "add") */}
      <TypedVerificationModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onConfirm={handleConfirmAdd}
        actionType="add"
        expectedWord="add"
        summaryLine={`Add lighter "${newName || 'New Zippo'}" (${newFinish})`}
        toastMessage="Lighter added"
        confirmLabel="Create Lighter"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Lighter Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. 1941 Replica or Everyday Carry"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              style={{ fontSize: '16px' }}
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Case Finish / Model
            </label>
            <select
              value={newFinish}
              onChange={(e) => setNewFinish(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            >
              {LIGHTER_FINISHES.map((finish) => (
                <option key={finish} value={finish}>
                  {finish}
                </option>
              ))}
            </select>
          </div>
        </div>
      </TypedVerificationModal>

      {/* Edit Lighter Dialog */}
      {editingLighter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 safe-pt safe-pb bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4 safe-dialog-max-h overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-amber-500" />
                <span>Rename Lighter</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingLighter(null)}
                className="text-slate-400 hover:text-slate-600 text-xs font-semibold p-1"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Lighter Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Finish
                </label>
                <select
                  value={editFinish}
                  onChange={(e) => setEditFinish(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {LIGHTER_FINISHES.map((finish) => (
                    <option key={finish} value={finish}>
                      {finish}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLighter(null)}
                  className="flex-1 py-2 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editName.trim()}
                  className="flex-1 py-2 text-xs font-bold rounded-xl bg-amber-500 text-white disabled:opacity-50"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Lighter Modal (with typed verification "delete" and prompt to move/delete refills) */}
      {deletingLighter && (
        <TypedVerificationModal
          isOpen={true}
          onClose={() => setDeletingLighter(null)}
          onConfirm={handleConfirmDelete}
          actionType="delete"
          expectedWord="delete"
          summaryLine={`Delete "${deletingLighter.name}" ${
            deletingRefillCount > 0
              ? refillAction === 'move'
                ? `and reassign ${deletingRefillCount} refills`
                : `and permanently remove ${deletingRefillCount} refills`
              : ''
          }`}
          toastMessage="Lighter deleted"
          confirmLabel="Delete Lighter"
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-800 dark:text-rose-300 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                Delete Lighter Confirmation
              </p>
              <p className="text-[11px] leading-relaxed">
                You are about to delete <strong>{deletingLighter.name}</strong>.
              </p>
            </div>

            {/* If the lighter has refills, prompt to move or delete refills per Section 15a */}
            {deletingRefillCount > 0 && (
              <div className="space-y-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  This lighter has {deletingRefillCount} refill{deletingRefillCount > 1 ? 's' : ''}:
                </p>

                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="radio"
                      name="refillAction"
                      checked={refillAction === 'move'}
                      onChange={() => setRefillAction('move')}
                      className="mt-0.5 text-amber-500 focus:ring-amber-500"
                    />
                    <div>
                      <span className="font-semibold block">Move refills to another lighter</span>
                      <span className="text-[11px] text-slate-500">
                        Preserves your fuel history and links refills to the selected lighter.
                      </span>
                    </div>
                  </label>

                  {refillAction === 'move' && eligibleMoveTargets.length > 0 && (
                    <div className="pl-6 pt-1">
                      <select
                        value={targetLighterId}
                        onChange={(e) => setTargetLighterId(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        {eligibleMoveTargets.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name} ({l.finish})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                    <input
                      type="radio"
                      name="refillAction"
                      checked={refillAction === 'delete'}
                      onChange={() => setRefillAction('delete')}
                      className="mt-0.5 text-rose-500 focus:ring-rose-500"
                    />
                    <div>
                      <span className="font-semibold text-rose-600 dark:text-rose-400 block">
                        Delete these refills permanently
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Removes all {deletingRefillCount} refill records associated with this lighter.
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            )}
          </div>
        </TypedVerificationModal>
      )}
    </div>
  );
}
