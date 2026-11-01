import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Flame, Lock, Cylinder, Check, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { useData } from '../context/DataContext';
import { hashPassword } from '../utils/crypto';
import { useToast } from '../context/ToastContext';

interface WelcomeWizardProps {
  isOpen: boolean;
  onFinish: () => void;
  onOpenLogRefill?: () => void;
}

export function WelcomeWizard({ isOpen, onFinish, onOpenLogRefill }: WelcomeWizardProps) {
  const { profile, addBottle, updateProfileSettings } = useData();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Password creation
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Step 2: First Bottle
  const [sizeMl, setSizeMl] = useState('130');
  const [price, setPrice] = useState('450');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    const tzOffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
  });
  const [startingFuel, setStartingFuel] = useState('130');
  const [bottleError, setBottleError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  // Step 1 Submit
  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setPasswordError('Please enter a security password.');
      return;
    }
    if (password.length < 4) {
      setPasswordError('Password must be at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    try {
      const { hashHex, saltHex } = await hashPassword(password);
      await updateProfileSettings({
        passwordHash: hashHex,
        passwordSalt: saltHex,
        bottlePassword: password // legacy backup
      });
      setPasswordError('');
      setStep(2);
    } catch (err: any) {
      setPasswordError(err?.message || 'Error generating password hash');
    }
  };

  // Step 2 Submit
  const handleStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setBottleError('Price is required.');
      return;
    }
    const parsedSize = parseFloat(sizeMl) || 130;
    const parsedFuel = parseFloat(startingFuel) || parsedSize;

    setSaving(true);
    try {
      const isoStartDate = startDate ? new Date(startDate).toISOString() : new Date().toISOString();
      await addBottle({
        name: 'Zippo Lighter Fluid 130ml',
        brand: 'Zippo',
        sizeMl: parsedSize,
        totalCapacityMl: parsedSize,
        startingFuelMl: parsedFuel,
        currentLevelMl: parsedFuel,
        price: parsedPrice,
        pricePaid: parsedPrice,
        startDate: isoStartDate,
        endDate: null
      });

      await updateProfileSettings({ setupCompleted: true });
      showToast('First bottle configured!', 'success');
      setStep(3);
    } catch (err: any) {
      setBottleError(err?.message || 'Failed to save first bottle');
    } finally {
      setSaving(false);
    }
  };

  // Step 3 Finish
  const handleFinish = (logRefill = false) => {
    onFinish();
    if (logRefill && onOpenLogRefill) {
      setTimeout(() => onOpenLogRefill(), 200);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 overflow-hidden">
        {/* Ambient Top Glow */}
        <div className="absolute -top-16 -right-16 w-36 h-36 bg-amber-500/20 rounded-full blur-2xl pointer-events-none" />

        {/* Step Progress Dots */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-white shadow-xs">
              <Flame className="w-4 h-4 fill-white" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                Welcome to Zippo Tracker
              </h3>
              <p className="text-[11px] text-slate-400 font-medium">
                Step {step} of 3: {step === 1 ? 'Security Password' : step === 2 ? 'First Fuel Bottle' : 'Ready!'}
              </p>
            </div>
          </div>

          <div className="flex gap-1.5">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`w-2.5 h-2.5 rounded-full transition-all ${
                  step === s
                    ? 'w-6 bg-amber-500'
                    : s < step
                    ? 'bg-amber-400 dark:bg-amber-600'
                    : 'bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        {/* STEP 1: CREATE PASSWORD */}
        {step === 1 && (
          <form onSubmit={handleStep1} className="space-y-4 animate-in fade-in duration-150">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                <Lock className="w-4 h-4 text-amber-500" />
                <span>Create Bottle Protection Password</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Protects your lighter fluid canisters from accidental edits or deletion. Encrypted locally with salted PBKDF2.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 4 characters"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  style={{ fontSize: '16px' }}
                />
              </div>

              {passwordError && (
                <p className="text-xs text-rose-500 font-semibold">{passwordError}</p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Continue to Bottle Setup</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* STEP 2: SETUP FIRST BOTTLE */}
        {step === 2 && (
          <form onSubmit={handleStep2} className="space-y-4 animate-in fade-in duration-150">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                <Cylinder className="w-4 h-4 text-amber-500" />
                <span>Set Up Your First Fuel Bottle</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Record your active Zippo fluid bottle to begin tracking remaining fuel accurately.
              </p>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Bottle Size (ML)
                  </label>
                  <input
                    type="number"
                    value={sizeMl}
                    onChange={(e) => {
                      setSizeMl(e.target.value);
                      if (startingFuel === sizeMl) setStartingFuel(e.target.value);
                    }}
                    placeholder="130"
                    className="w-full px-3.5 py-2.5 text-base sm:text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    style={{ fontSize: '16px' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Price ({profile?.currencySymbol || '৳'}) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="450"
                    required
                    className="w-full px-3.5 py-2.5 text-base sm:text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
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
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Current Fuel In Bottle (ML)
                </label>
                <input
                  type="number"
                  value={startingFuel}
                  onChange={(e) => setStartingFuel(e.target.value)}
                  placeholder="130"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  style={{ fontSize: '16px' }}
                />
                <p className="text-[11px] text-slate-400 mt-0.5">Full by default ({sizeMl} ML)</p>
              </div>

              {bottleError && (
                <p className="text-xs text-rose-500 font-semibold">{bottleError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Create Bottle #1</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 3: READY TO LOG */}
        {step === 3 && (
          <div className="space-y-5 py-2 text-center animate-in fade-in duration-150">
            <div className="w-16 h-16 rounded-3xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
              <ShieldCheck className="w-9 h-9" />
            </div>

            <div className="space-y-1">
              <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                You&apos;re All Set!
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                Bottle #1 is initialized with {startingFuel} ML of fuel. You can now log your refills, track evaporation, and monitor weekly lighter tune-ups.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => handleFinish(true)}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-extrabold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>⛽ Log First Refill (9 ML)</span>
              </button>

              <button
                type="button"
                onClick={() => handleFinish(false)}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Go to Home Screen
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
