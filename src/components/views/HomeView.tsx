import React, { useState, useEffect } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Check,
  Plus,
  Cylinder,
  Fuel,
  Layers,
  Repeat,
  Clock,
  TrendingUp,
  Flame,
  Wallet,
  Calculator,
  Wrench,
  Sparkles,
  History,
  Columns,
  Square,
  ChevronDown,
  WifiOff,
  Calendar,
  RefreshCw
} from 'lucide-react';
import { useData, DEFAULT_LAYOUT_CONFIG } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { BottleCard } from '../BottleCard';
import { SingleSummaryCard } from '../SingleSummaryCard';
import { RefillCalculator } from '../RefillCalculator';
import { WeeklyServiceCard } from '../WeeklyServiceCard';
import { DailyTipCard } from '../DailyTipCard';
import { RefillHistory } from '../RefillHistory';
import { LogRefillModal } from '../LogRefillModal';
import { SmartAlertsBanner } from '../SmartAlertsBanner';
import { CardMotion } from '../ui/CardMotion';
import { triggerHaptic } from '../../utils/haptics';
import { useAiOfflineStatus } from '../../utils/api';
import {
  getGoogleCalendarSessionState,
  subscribeGoogleCalendarSession,
  type GoogleCalendarSessionState
} from '../../utils/googleCalendarApi';
import { ActiveView, LayoutItemConfig } from '../../types';

interface HomeViewProps {
  onNavigate: (view: ActiveView) => void;
  isLayoutMode?: boolean;
  onExitLayoutMode?: () => void;
  launchIntroActive?: boolean;
  onLaunchIntroEnd?: () => void;
}

// Helper to get corresponding icon for each layout tile
function getItemIcon(id: string) {
  switch (id) {
    case 'bottle':
      return <Cylinder className="w-4 h-4 text-amber-500" />;
    case 'refill-btn':
      return <Fuel className="w-4 h-4 text-orange-500" />;
    case 'summary-total-fuel':
      return <Layers className="w-4 h-4 text-blue-500" />;
    case 'summary-total-refills':
      return <Repeat className="w-4 h-4 text-orange-500" />;
    case 'summary-last-refill':
      return <Clock className="w-4 h-4 text-amber-500" />;
    case 'summary-burn-rate':
      return <TrendingUp className="w-4 h-4 text-emerald-500" />;
    case 'summary-refills-left':
      return <Flame className="w-4 h-4 text-purple-500" />;
    case 'summary-total-spent':
      return <Wallet className="w-4 h-4 text-emerald-600" />;
    case 'calculator':
      return <Calculator className="w-4 h-4 text-blue-600" />;
    case 'weekly-service':
      return <Wrench className="w-4 h-4 text-amber-600" />;
    case 'daily-tip':
      return <Sparkles className="w-4 h-4 text-yellow-500" />;
    case 'history':
      return <History className="w-4 h-4 text-slate-500" />;
    default:
      return <Layers className="w-4 h-4 text-slate-400" />;
  }
}

// Sortable Tile Component for layout mode
interface SortableTileProps {
  item: LayoutItemConfig;
  index: number;
  totalVisible: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleHide: () => void;
  onToggleWidth: () => void;
}

function SortableTile({
  item,
  index,
  totalVisible,
  onMoveUp,
  onMoveDown,
  onToggleHide,
  onToggleWidth
}: SortableTileProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0.75 : 1
  };

  const supportsWidthToggle = item.id.startsWith('summary-') || item.id === 'calculator';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-2xl p-3 border transition-all flex items-center justify-between gap-2 shadow-xs ${
        isDragging
          ? 'opacity-30 border-2 border-dashed border-amber-500 bg-amber-500/10'
          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800/80'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {/* Touch-safe drag handle */}
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="p-1.5 -ml-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing touch-none focus:outline-none focus:ring-2 focus:ring-amber-500/40 rounded-lg"
          aria-label={`Drag handle for ${item.label}`}
        >
          <GripVertical className="w-5 h-5" />
        </button>

        {/* Icon */}
        <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
          {getItemIcon(item.id)}
        </div>

        {/* Label and width indicator */}
        <div className="truncate">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
            {item.label}
          </p>
          <span className="text-[10px] text-slate-400 font-mono">
            {item.id === 'refill-btn' ? 'Required' : item.width === 'half' ? 'Half width' : 'Full width'}
          </span>
        </div>
      </div>

      {/* Action buttons: Width Toggle, Show/Hide, Move Up/Down */}
      <div className="flex items-center gap-1 shrink-0">
        {supportsWidthToggle && (
          <button
            type="button"
            onClick={onToggleWidth}
            title={`Toggle width (currently ${item.width})`}
            className="px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors flex items-center gap-1 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            {item.width === 'half' ? (
              <>
                <Columns className="w-3 h-3 text-amber-500" />
                <span>Half</span>
              </>
            ) : (
              <>
                <Square className="w-3 h-3 text-blue-500" />
                <span>Full</span>
              </>
            )}
          </button>
        )}

        {/* Eye Hide Button */}
        {item.canHide !== false ? (
          <button
            type="button"
            onClick={onToggleHide}
            title="Hide card"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
            aria-label={`Hide ${item.label}`}
          >
            <Eye className="w-4 h-4" />
          </button>
        ) : (
          <div
            title="Log Refill button cannot be hidden"
            className="p-1.5 text-slate-300 dark:text-slate-700 cursor-not-allowed"
          >
            <Eye className="w-4 h-4 opacity-40" />
          </div>
        )}

        {/* Accessibility Up / Down Buttons */}
        <div className="flex flex-col gap-0.5 ml-1 border-l border-slate-100 dark:border-slate-800 pl-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={onMoveUp}
            className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20 disabled:cursor-not-allowed"
            aria-label={`Move ${item.label} up`}
          >
            <ArrowUp className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={index === totalVisible - 1}
            onClick={onMoveDown}
            className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20 disabled:cursor-not-allowed"
            aria-label={`Move ${item.label} down`}
          >
            <ArrowDown className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

// DragOverlay preview for lifted look
function TilePreview({ item }: { item: LayoutItemConfig }) {
  return (
    <div className="rounded-2xl p-3 bg-white dark:bg-slate-900 border-2 border-amber-500 shadow-2xl scale-[1.03] flex items-center justify-between gap-2 ring-4 ring-amber-500/20 cursor-grabbing">
      <div className="flex items-center gap-2 min-w-0">
        <div className="p-1.5 -ml-1 text-amber-500 rounded-lg">
          <GripVertical className="w-5 h-5" />
        </div>
        <div className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
          {getItemIcon(item.id)}
        </div>
        <div className="truncate">
          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
            {item.label}
          </p>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono font-medium">
            {item.id === 'refill-btn' ? 'Required' : item.width === 'half' ? 'Half width' : 'Full width'}
          </span>
        </div>
      </div>
      <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 px-2 py-1 bg-amber-500/10 rounded-lg">
        Reordering
      </div>
    </div>
  );
}

export function HomeView({
  onNavigate,
  isLayoutMode = false,
  onExitLayoutMode,
  launchIntroActive = false,
  onLaunchIntroEnd
}: HomeViewProps) {
  const {
    profile,
    layoutSettings,
    saveLayoutSettings,
    resetLayoutSettings,
    lighters,
    activeLighter,
    setActiveLighter,
    connectCloudGoogleCalendar
  } = useData();
  const { showToast } = useToast();
  const aiOffline = useAiOfflineStatus();
  const isAiEnabled = profile?.aiEnabled !== false;

  const [cloudSession, setCloudSession] = useState<GoogleCalendarSessionState>(() =>
    getGoogleCalendarSessionState()
  );
  const [reconnectingCalendar, setReconnectingCalendar] = useState(false);

  useEffect(() => {
    setCloudSession(getGoogleCalendarSessionState());
    return subscribeGoogleCalendarSession(() => {
      setCloudSession(getGoogleCalendarSessionState());
    });
  }, []);

  const showCalendarPausedBanner =
    Boolean(profile?.gcalCloudConnected) &&
    (!cloudSession.hasToken || cloudSession.tokenExpired);

  const handleReconnectCalendarBanner = async () => {
    if (reconnectingCalendar) return;
    setReconnectingCalendar(true);
    try {
      const res = await connectCloudGoogleCalendar();
      const parts: string[] = [];
      if (res.weeklySynced) parts.push('weekly service');
      if (res.refillsSynced > 0) parts.push(`${res.refillsSynced} refill(s)`);
      showToast(
        parts.length > 0
          ? `Calendar reconnected & re-synced (${parts.join(', ')})!`
          : 'Calendar reconnected & synced!',
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not reconnect Google Calendar.', 'error');
    } finally {
      setReconnectingCalendar(false);
    }
  };

  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isLighterPickerOpen, setIsLighterPickerOpen] = useState(false);
  const [internalLayoutMode, setInternalLayoutMode] = useState(isLayoutMode);
  const [localLayout, setLocalLayout] = useState<LayoutItemConfig[]>(layoutSettings);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Sync prop changes into internal state
  useEffect(() => {
    setInternalLayoutMode(isLayoutMode);
  }, [isLayoutMode]);

  useEffect(() => {
    setLocalLayout(layoutSettings);
  }, [layoutSettings]);

  // Setup DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 4
      }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  );

  const visibleItems = localLayout.filter((i) => i.visible);
  const hiddenItems = localLayout.filter((i) => !i.visible);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    triggerHaptic('light');
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    triggerHaptic('light');

    if (over && active.id !== over.id) {
      const oldIndex = visibleItems.findIndex((item) => item.id === active.id);
      const newIndex = visibleItems.findIndex((item) => item.id === over.id);

      if (oldIndex !== -1 && newIndex !== -1) {
        const reorderedVisible = arrayMove(visibleItems, oldIndex, newIndex);
        // Combine reordered visible with hidden items at the end
        const newFullLayout = [...reorderedVisible, ...hiddenItems];
        setLocalLayout(newFullLayout);
      }
    }
  };

  const handleDragCancel = () => {
    setActiveId(null);
  };

  const handleConfirmReset = async () => {
    setShowResetConfirm(false);
    await resetLayoutSettings();
    setLocalLayout(DEFAULT_LAYOUT_CONFIG);
    showToast('Layout reset to default!');
  };

  const moveItem = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= visibleItems.length) return;

    triggerHaptic('light');

    const reorderedVisible = arrayMove(visibleItems, index, targetIndex);
    const newFullLayout = [...reorderedVisible, ...hiddenItems];
    setLocalLayout(newFullLayout);
  };

  const toggleHide = (id: string) => {
    setLocalLayout((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          if (item.canHide === false) return item;
          return { ...item, visible: !item.visible };
        }
        return item;
      })
    );
  };

  const restoreItem = (id: string) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(15);
    }
    setLocalLayout((prev) =>
      prev.map((item) => (item.id === id ? { ...item, visible: true } : item))
    );
  };

  const toggleWidth = (id: string) => {
    setLocalLayout((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return { ...item, width: item.width === 'half' ? 'full' : 'half' };
        }
        return item;
      })
    );
  };

  const handleSaveLayout = async () => {
    await saveLayoutSettings(localLayout);
    showToast('Layout saved!');
    if (onExitLayoutMode) {
      onExitLayoutMode();
    } else {
      setInternalLayoutMode(false);
    }
  };

  const handleResetDefault = async () => {
    await resetLayoutSettings();
    setLocalLayout(DEFAULT_LAYOUT_CONFIG);
    showToast('Layout reset to default!');
  };

  // Section render dispatch for normal mode
  const renderItemContent = (item: LayoutItemConfig) => {
    if (!item.visible) return null;
    const colClass = item.width === 'half' ? 'col-span-1' : 'col-span-2';
    const itemIndex = localLayout.indexOf(item);

    switch (item.id) {
      case 'bottle':
        return (
          <CardMotion key="bottle" index={itemIndex} className="col-span-2">
            <BottleCard
              onOpenBottles={() => onNavigate('bottles')}
              isDialogOpen={internalLayoutMode}
            />
          </CardMotion>
        );

      case 'refill-btn':
        return (
          <CardMotion key="refill-btn" index={itemIndex} clickable={true} className="col-span-2 space-y-2">
            {/* Section 15a: Compact lighter chip picks the active lighter */}
            <div className="flex items-center justify-between px-1">
              <div className="relative inline-block">
                <button
                  type="button"
                  onClick={() => setIsLighterPickerOpen(!isLighterPickerOpen)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[12px] text-xs font-semibold bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/35 hover:bg-[var(--md-sys-color-surface-container-highest)] active:scale-95 transition-all shadow-xs cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5 fill-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)] shrink-0" />
                  <span className="truncate max-w-[150px]">{activeLighter?.name || 'Standard Zippo'}</span>
                  <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
                </button>

                {isLighterPickerOpen && (
                  <div className="absolute left-0 bottom-full mb-2 w-56 rounded-[20px] bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/30 shadow-xl py-2 z-40 animate-in fade-in zoom-in-95 duration-100">
                    <div className="px-3.5 py-1.5 border-b border-[var(--md-sys-color-outline-variant)]/20 text-[10px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                      Switch Active Lighter
                    </div>
                    {lighters.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setActiveLighter(l.id);
                          setIsLighterPickerOpen(false);
                          showToast(`Active lighter: ${l.name}`, 'info');
                        }}
                        className={`w-full text-left px-3.5 py-2 text-xs font-semibold flex items-center justify-between hover:bg-[var(--md-sys-color-surface-container-highest)] transition-colors ${
                          activeLighter?.id === l.id
                            ? 'text-[var(--md-sys-color-primary)] font-bold bg-[var(--md-sys-color-primary-container)]/30'
                            : 'text-[var(--md-sys-color-on-surface)]'
                        }`}
                      >
                        <span className="truncate">{l.name}</span>
                        {activeLighter?.id === l.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    ))}
                    <div className="pt-1 border-t border-[var(--md-sys-color-outline-variant)]/20">
                      <button
                        type="button"
                        onClick={() => {
                          setIsLighterPickerOpen(false);
                          onNavigate('lighters');
                        }}
                        className="w-full text-left px-3.5 py-1.5 text-[11px] font-bold text-[var(--md-sys-color-primary)] hover:underline"
                      >
                        + Manage Lighters...
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onNavigate('lighters')}
                className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
              >
                {lighters.length} {lighters.length === 1 ? 'lighter' : 'lighters'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsLogModalOpen(true)}
              className="w-full py-4 px-6 rounded-[24px] bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-105 active:scale-[0.98] transition-all font-bold text-base shadow-md hover:shadow-lg flex items-center justify-center gap-2.5 cursor-pointer focus:outline-none focus:ring-4 focus:ring-[var(--md-sys-color-primary)]/30"
            >
              <Fuel className="w-5 h-5" />
              <span>Log Refill</span>
              <span className="text-xs bg-[var(--md-sys-color-on-primary)]/20 px-2.5 py-0.5 rounded-full font-mono font-semibold ml-1">
                {profile?.defaultRefillAmount || 9} ML
              </span>
            </button>
          </CardMotion>
        );

      case 'summary-total-fuel':
      case 'summary-total-refills':
      case 'summary-last-refill':
      case 'summary-burn-rate':
      case 'summary-refills-left':
      case 'summary-total-spent':
        return (
          <CardMotion key={item.id} index={itemIndex} className={colClass}>
            <SingleSummaryCard id={item.id} width={item.width} />
          </CardMotion>
        );

      case 'calculator':
        return (
          <CardMotion key="calculator" index={itemIndex} className={colClass}>
            <RefillCalculator />
          </CardMotion>
        );

      case 'weekly-service':
        return (
          <CardMotion key="weekly-service" index={itemIndex} className="col-span-2">
            <WeeklyServiceCard onOpenService={() => onNavigate('service')} />
          </CardMotion>
        );

      case 'daily-tip':
        if (!isAiEnabled || aiOffline) return null;
        return (
          <CardMotion key="daily-tip" index={itemIndex} className="col-span-2">
            <DailyTipCard />
          </CardMotion>
        );

      case 'history':
        return (
          <CardMotion key="history" index={itemIndex} className="col-span-2">
            <RefillHistory />
          </CardMotion>
        );

      default:
        return null;
    }
  };

  // LAYOUT MODE: Interactive reordering in place
  if (internalLayoutMode) {
    return (
      <div className="space-y-4 pb-16 animate-in fade-in duration-150">
        {/* Sticky top action bar */}
        <div className="sticky safe-sticky-subbar z-30 py-2.5 -mx-4 px-4 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-2 shadow-xs">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
              Customize Home Layout
            </h2>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Drag ⠿ to reorder · Toggle Half/Full or Eye
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 active:scale-95 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={handleSaveLayout}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-white text-xs font-bold transition-all flex items-center gap-1 shadow-sm cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>Done</span>
            </button>
          </div>
        </div>

        {/* Sortable List of Visible Cards */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
          autoScroll={{
            threshold: { x: 0.15, y: 0.15 },
            acceleration: 10
          }}
        >
          <SortableContext
            items={visibleItems.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Active Sections ({visibleItems.length})
              </span>
              {visibleItems.map((item, idx) => (
                <SortableTile
                  key={item.id}
                  item={item}
                  index={idx}
                  totalVisible={visibleItems.length}
                  onMoveUp={() => moveItem(idx, 'up')}
                  onMoveDown={() => moveItem(idx, 'down')}
                  onToggleHide={() => toggleHide(item.id)}
                  onToggleWidth={() => toggleWidth(item.id)}
                />
              ))}
            </div>
          </SortableContext>

          <DragOverlay>
            {activeId ? (
              <TilePreview
                item={visibleItems.find((i) => i.id === activeId) || localLayout.find((i) => i.id === activeId)!}
              />
            ) : null}
          </DragOverlay>
        </DndContext>

        {/* Hidden Cards Section at the bottom */}
        {hiddenItems.length > 0 && (
          <div className="rounded-3xl p-4 bg-slate-200/50 dark:bg-slate-900/40 border border-dashed border-slate-300 dark:border-slate-800 space-y-2.5 mt-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Hidden Cards ({hiddenItems.length})
              </span>
              <span className="text-[10px] text-slate-400">Tap + Show to restore</span>
            </div>

            <div className="space-y-1.5">
              {hiddenItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl p-2.5 bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <EyeOff className="w-4 h-4 text-slate-400" />
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {item.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => restoreItem(item.id)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 text-xs font-bold border border-amber-500/20 transition-all cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Show</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reset Confirmation Modal */}
        {showResetConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4 safe-pt safe-pb bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4 safe-dialog-max-h overflow-y-auto">
              <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
                <RotateCcw className="w-5 h-5" />
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Reset layout to default?
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                All card positions, widths, and hidden states will be restored to their initial arrangement. Your logged refills and canisters will not be changed.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white shadow-xs transition-all cursor-pointer"
                >
                  Reset layout
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const handleLaunchAnimationEnd = (e: React.AnimationEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && e.animationName === 'zippoLaunchSharpen') {
      e.currentTarget.classList.remove('zippo-launch-sharpen');
      onLaunchIntroEnd?.();
    }
  };

  // NORMAL MODE: 2-column responsive grid with smart alerts banner at the top
  return (
    <div className="pb-16 animate-in fade-in duration-200">
      <div
        onAnimationEnd={handleLaunchAnimationEnd}
        className={`space-y-3.5 ${launchIntroActive ? 'zippo-launch-sharpen' : ''}`}
      >
        <SmartAlertsBanner />

        {showCalendarPausedBanner && (
          <button
            type="button"
            onClick={handleReconnectCalendarBanner}
            disabled={reconnectingCalendar}
            className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/80 dark:border-amber-800/70 text-xs font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-950/50 transition-colors cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="truncate">
                {reconnectingCalendar
                  ? 'Reconnecting and syncing calendar...'
                  : 'Calendar sync paused. Tap to reconnect'}
              </span>
            </div>
            <RefreshCw
              className={`w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 ${
                reconnectingCalendar ? 'animate-spin' : ''
              }`}
            />
          </button>
        )}

        {isAiEnabled && aiOffline && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-200/60 dark:bg-slate-800/70 border border-slate-300/60 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300">
            <WifiOff className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span>AI is offline — fuel tracking continues normally.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3.5">
          {localLayout.map((item) => renderItemContent(item))}
        </div>
      </div>

      {/* Log Refill Modal with typed verification ("add") — outside blur wrapper */}
      <LogRefillModal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
      />
    </div>
  );
}
