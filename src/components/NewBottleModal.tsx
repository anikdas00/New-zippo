import React, { useState, useEffect } from 'react';
import { Cylinder, AlertCircle } from 'lucide-react';
import { useData } from '../context/DataContext';
import { TypedVerificationModal } from './TypedVerificationModal';

interface NewBottleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NewBottleModal({ isOpen, onClose }: NewBottleModalProps) {
  const { profile, bottles, addBottle } = useData();

  // Determine previous bottle and minimum start date
  const latestBottle = bottles.length > 0 ? bottles[0] : null;
  const previousStartDate = latestBottle?.startDate ? new Date(latestBottle.startDate) : null;

  const [price, setPrice] = useState('450');
  const [sizeMl, setSizeMl] = useState('130');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    const tzOffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
  });
  const [dateError, setDateError] = useState('');

  const nextBottleNum = (latestBottle?.bottleNumber || bottles.length) + 1;
  const currency = profile?.currencySymbol || '৳';

  useEffect(() => {
    if (isOpen) {
      setPrice('450');
      setSizeMl('130');
      const d = new Date();
      const tzOffset = d.getTimezoneOffset() * 60000;
      setStartDate(new Date(d.getTime() - tzOffset).toISOString().slice(0, 16));
      setDateError('');
    }
  }, [isOpen]);

  const handleConfirm = async () => {
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      throw new Error('Valid price is required.');
    }

    const enteredStart = new Date(startDate);
    if (previousStartDate && enteredStart.getTime() < previousStartDate.getTime()) {
      setDateError(`Start date cannot be earlier than previous bottle start (${previousStartDate.toLocaleDateString()}).`);
      throw new Error('Start date cannot be earlier than previous bottle start.');
    }

    const parsedSize = Math.max(10, parseFloat(sizeMl) || 130);
    const isoStart = enteredStart.toISOString();

    await addBottle({
      name: `Zippo Fluid ${parsedSize}ml (#${nextBottleNum})`,
      brand: 'Zippo',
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
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <Cylinder className="w-4 h-4 text-amber-500" />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Bottle #{nextBottleNum} Specifications
          </span>
        </div>

        {/* Price & Size */}
        <div className="grid grid-cols-2 gap-3">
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
              setStartDate(e.target.value);
              setDateError('');
            }}
            className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            style={{ fontSize: '16px' }}
          />
          {dateError && (
            <p className="text-xs text-rose-500 font-semibold mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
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
