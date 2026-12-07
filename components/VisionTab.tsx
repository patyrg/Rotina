'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  SlidersHorizontal,
  Upload,
  Image as ImageIcon,
  CalendarPlus,
} from 'lucide-react';
import {
  ACTIVITIES,
  ActivityKey,
  PlannerState,
  SavingsGoal,
  VisionBoardItem,
  VisionCategory,
} from '@/lib/types';
import {
  HABIT_PERIOD_LABELS,
  compressImageToBase64,
  computeHabitConsistencyStats,
  countActivityInMonth,
  countActivityInYear,
  createId,
  formatCurrencyBRL,
  resolveAssetUrl,
  toLocalDateKey,
} from '@/lib/storage';
import ModalSheet from './ModalSheet';

interface VisionTabProps {
  state: PlannerState;
  today: Date;
  onUpdateSavings: (next: SavingsGoal) => void;
  onAddSavingsDeposit: (amount: number) => void;
  onSaveVisionItem: (item: VisionBoardItem) => void;
  onDeleteVisionItem: (id: string) => void;
  onToggleActivityDate: (activity: ActivityKey, dateKey: string) => void;
  onOpenSettings: () => void;
}

const VISION_CATEGORIES: VisionCategory[] = ['Doutorado', 'Circo', 'Viagens', 'Casa'];
const QUICK_DEPOSITS = [100, 250, 500, 1000];

function VisionImage({ item }: { item: VisionBoardItem }) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveAssetUrl(item.imageUrl);

  if (failed || !resolvedSrc) {
    return (
      <div className="w-full aspect-[4/3] flex flex-col items-center justify-center gap-2 p-6 bg-gradient-to-br from-[#E7DFD2] to-[#D7CCB9] dark:from-[#2C2E2A] dark:to-[#222421] text-center">
        <ImageIcon className="w-6 h-6 text-[#8C8478]" />
        <span className="font-serif text-sm text-[#4A453F] dark:text-[#C5BFB5]">
          {item.category}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={item.caption || item.category}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-auto block object-cover"
    />
  );
}

export default function VisionTab({
  state,
  today,
  onUpdateSavings,
  onAddSavingsDeposit,
  onSaveVisionItem,
  onDeleteVisionItem,
  onToggleActivityDate,
  onOpenSettings,
}: VisionTabProps) {
  const [customDeposit, setCustomDeposit] = useState('');
  const [savingsModalOpen, setSavingsModalOpen] = useState(false);
  const [goalTitleDraft, setGoalTitleDraft] = useState(state.savings.title);
  const [goalTargetDraft, setGoalTargetDraft] = useState(String(state.savings.targetAmount));
  const [goalSavedDraft, setGoalSavedDraft] = useState(String(state.savings.savedAmount));

  // Vision board state
  const [visionFilter, setVisionFilter] = useState<'Todos' | VisionCategory>('Todos');
  const [visionModalOpen, setVisionModalOpen] = useState(false);
  const [editingVision, setEditingVision] = useState<VisionBoardItem | null>(null);
  const [visionImageUrl, setVisionImageUrl] = useState('');
  const [visionCaption, setVisionCaption] = useState('');
  const [visionCategory, setVisionCategory] = useState<VisionCategory>('Doutorado');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const visionFileRef = useRef<HTMLInputElement>(null);

  // Retroactive check-in modal for non-judgmental stats adjustment
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logActivity, setLogActivity] = useState<ActivityKey>('circo');
  const [logDate, setLogDate] = useState(toLocalDateKey(today));

  const currentMonthName = useMemo(() => {
    const raw = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(today);
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [today]);

  const currentYear = today.getFullYear();

  const savingsPercent =
    state.savings.targetAmount > 0
      ? Math.min(100, Math.round((state.savings.savedAmount / state.savings.targetAmount) * 100))
      : 0;
  const remainingAmount = Math.max(0, state.savings.targetAmount - state.savings.savedAmount);

  const openSavingsEditor = () => {
    setGoalTitleDraft(state.savings.title);
    setGoalTargetDraft(String(state.savings.targetAmount));
    setGoalSavedDraft(String(state.savings.savedAmount));
    setSavingsModalOpen(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Math.max(0, parseFloat(goalTargetDraft.replace(',', '.')) || 0);
    const saved = Math.max(0, parseFloat(goalSavedDraft.replace(',', '.')) || 0);
    onUpdateSavings({
      title: goalTitleDraft.trim() || 'Meta de economia',
      targetAmount: target,
      savedAmount: saved,
    });
    setSavingsModalOpen(false);
  };

  const handleCustomDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(customDeposit.replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) return;
    onAddSavingsDeposit(amount);
    setCustomDeposit('');
  };

  // Vision board handlers
  const filteredVision = useMemo(
    () =>
      visionFilter === 'Todos'
        ? state.visionBoard
        : state.visionBoard.filter((v) => v.category === visionFilter),
    [state.visionBoard, visionFilter]
  );

  const openNewVision = () => {
    setEditingVision(null);
    setVisionImageUrl('');
    setVisionCaption('');
    setVisionCategory('Doutorado');
    setUploadError('');
    setVisionModalOpen(true);
  };

  const openEditVision = (item: VisionBoardItem) => {
    setEditingVision(item);
    setVisionImageUrl(item.imageUrl);
    setVisionCaption(item.caption);
    setVisionCategory(item.category);
    setUploadError('');
    setVisionModalOpen(true);
  };

  const handleVisionUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadingImage(true);
    try {
      const base64 = await compressImageToBase64(file, 680, 0.75);
      setVisionImageUrl(base64);
    } catch {
      setUploadError('Não foi possível processar esta imagem.');
    } finally {
      setUploadingImage(false);
      if (visionFileRef.current) visionFileRef.current.value = '';
    }
  };

  const handleSubmitVision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visionImageUrl.trim()) return;
    onSaveVisionItem({
      id: editingVision ? editingVision.id : createId('vis'),
      imageUrl: visionImageUrl.trim(),
      caption: visionCaption.trim(),
      category: visionCategory,
    });
    setVisionModalOpen(false);
  };

  // Training stats
  const trainingStats = useMemo(() => {
    return ACTIVITIES.map((act) => {
      const logs = state.activityLogs[act.key] || [];
      return {
        ...act,
        monthCount: countActivityInMonth(logs, today),
        yearCount: countActivityInYear(logs, today),
      };
    });
  }, [state.activityLogs, today]);

  const totalMonthSessions = trainingStats.reduce((sum, s) => sum + s.monthCount, 0);
  const totalYearSessions = trainingStats.reduce((sum, s) => sum + s.yearCount, 0);
  const maxYearCount = Math.max(1, ...trainingStats.map((s) => s.yearCount));

  // Habit consistency stats (last 7d for daily / last 4 weeks for weekly + current month)
  const habitStats = useMemo(
    () => computeHabitConsistencyStats(state.habits, state.habitCompletions, today),
    [state.habits, state.habitCompletions, today]
  );

  const avgHabitConsistency = useMemo(() => {
    if (habitStats.length === 0) return 0;
    const sum = habitStats.reduce((acc, s) => acc + s.recentPercent, 0);
    return Math.round(sum / habitStats.length);
  }, [habitStats]);

  const logDateAlreadyChecked = (state.activityLogs[logActivity] || []).includes(logDate);

  const handleSubmitRetroactiveLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logDate) return;
    onToggleActivityDate(logActivity, logDate);
    setLogModalOpen(false);
  };

  return (
    <div className="space-y-10">
      <header className="flex items-center justify-between gap-4 pt-2">
        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#262422] dark:text-[#EDE8DF]">
          Visão
        </h1>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Configurações e backup"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6E685F] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:text-[#EDE8DF] dark:hover:bg-[#2A2C28] transition-colors shrink-0"
        >
          <SlidersHorizontal className="w-5 h-5" />
        </button>
      </header>

      {/* Top Desktop 2-column split: Meta de Economia + Estatísticas de Treinos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Meta de Economia */}
        <section className="lg:col-span-7 flex flex-col justify-between rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] p-5 sm:p-6 space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#6E685F] dark:text-[#A39D93]">
                  Meta de economia
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-medium text-[#262422] dark:text-[#EDE8DF] mt-0.5 text-balance">
                  {state.savings.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={openSavingsEditor}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DDD5C8] dark:border-[#3A3C37] text-xs font-medium text-[#5A544D] dark:text-[#C5BFB5] hover:bg-[#EDE8DF] dark:hover:bg-[#2E302C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar meta</span>
              </button>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
              <div>
                <span className="font-serif text-3xl sm:text-4xl font-medium text-[#262422] dark:text-[#EDE8DF] tabular-nums">
                  {formatCurrencyBRL(state.savings.savedAmount)}
                </span>
                <span className="text-sm text-[#7A736A] dark:text-[#989287] ml-2 tabular-nums">
                  de {formatCurrencyBRL(state.savings.targetAmount)}
                </span>
              </div>
              <span className="font-serif text-2xl font-medium text-[#B85D43] dark:text-[#DC846A] tabular-nums">
                {savingsPercent}%
              </span>
            </div>

            <div className="space-y-2">
              <div className="h-2.5 w-full rounded-full bg-[#EAE4DA] dark:bg-[#31332F] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#B85D43] dark:bg-[#CF765B] transition-all duration-300"
                  style={{ width: `${savingsPercent}%` }}
                />
              </div>
              <p className="text-xs text-[#7A736A] dark:text-[#989287] tabular-nums">
                {remainingAmount > 0
                  ? `Faltam ${formatCurrencyBRL(remainingAmount)} para completar a meta`
                  : 'Meta atingida'}
              </p>
            </div>
          </div>

          {/* Quick deposits */}
          <div className="space-y-3 pt-4 border-t border-[#EEE9E0] dark:border-[#2E302C]">
            <p className="text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Somar novo aporte
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUICK_DEPOSITS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onAddSavingsDeposit(val)}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#EDE8DF] hover:bg-[#E2DBD0] dark:bg-[#2D2F2B] dark:hover:bg-[#373934] text-xs font-semibold tabular-nums text-[#262422] dark:text-[#EDE8DF] transition-colors active:scale-[0.98] whitespace-nowrap"
                >
                  + {formatCurrencyBRL(val)}
                </button>
              ))}
            </div>

            <form onSubmit={handleCustomDepositSubmit} className="flex items-center gap-2">
              <input
                type="number"
                step="any"
                min={1}
                value={customDeposit}
                onChange={(e) => setCustomDeposit(e.target.value)}
                placeholder="Outro valor (R$)"
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm tabular-nums text-[#262422] dark:text-[#EDE8DF] placeholder:text-[#979086] focus:outline-none focus:border-[#B85D43]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3D4F3B] hover:bg-[#31402F] dark:bg-[#5A7057] text-[#FAF8F4] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Somar aporte
              </button>
            </form>
          </div>
        </section>

        {/* Estatísticas de Treinos */}
        <section className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#6E685F] dark:text-[#A39D93]">
                Estatísticas de treinos
              </p>
              <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF] mt-0.5">
                {currentMonthName} e {currentYear}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                setLogDate(toLocalDateKey(today));
                setLogModalOpen(true);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DDD5C8] dark:border-[#3A3C37] text-xs font-medium text-[#5A544D] dark:text-[#C5BFB5] hover:bg-[#EDE8DF] dark:hover:bg-[#2E302C] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Outra data</span>
            </button>
          </div>

          <div className="space-y-4">
            {trainingStats.map((item) => {
              const barWidth = Math.max(
                item.yearCount > 0 ? 8 : 0,
                Math.round((item.yearCount / maxYearCount) * 100)
              );
              return (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-[#262422] dark:text-[#EDE8DF]">
                      {item.label}
                    </span>
                    <div className="flex items-baseline gap-3 text-xs tabular-nums">
                      <span className="text-[#5A544D] dark:text-[#C5BFB5]">
                        <strong className="font-semibold text-[#262422] dark:text-[#EDE8DF]">
                          {item.monthCount}
                        </strong>{' '}
                        no mês
                      </span>
                      <span className="text-[#8E877D]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#5A544D] dark:text-[#C5BFB5]">
                        <strong className="font-semibold text-[#3D4F3B] dark:text-[#8EB089]">
                          {item.yearCount}
                        </strong>{' '}
                        no ano
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#EAE4DA] dark:bg-[#31332F] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#3D4F3B] dark:bg-[#668062] transition-all duration-300"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#EEE9E0] dark:border-[#2E302C] flex items-center justify-between text-xs text-[#6E685F] dark:text-[#A39D93] tabular-nums">
            <span>
              Total em {currentMonthName.toLowerCase()}:{' '}
              <strong className="text-[#262422] dark:text-[#EDE8DF]">
                {totalMonthSessions}
              </strong>
            </span>
            <span>
              Acumulado {currentYear}:{' '}
              <strong className="text-[#262422] dark:text-[#EDE8DF]">
                {totalYearSessions}
              </strong>
            </span>
          </div>
        </section>
      </div>

      {/* Constância de Hábitos (sem julgamentos) */}
      <section className="rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF]">
            Constância de hábitos
          </h2>

          {habitStats.length > 0 && (
            <p className="text-xs text-[#6E685F] dark:text-[#A39D93] tabular-nums">
              Ritmo recente:{' '}
              <strong className="font-serif text-base font-medium text-[#3D4F3B] dark:text-[#8EB089]">
                {avgHabitConsistency}%
              </strong>
            </p>
          )}
        </div>

        {habitStats.length === 0 ? (
          <p className="text-sm text-[#7A736A] dark:text-[#989287]">
            Adicione tarefas na aba Hoje para acompanhar sua constância por aqui.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            {habitStats.map((stat) => (
              <div key={stat.habit.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#262422] dark:text-[#EDE8DF] truncate">
                      {stat.habit.title}
                    </p>
                    <p className="text-[11px] text-[#7A736A] dark:text-[#989287]">
                      {stat.habit.category} · {HABIT_PERIOD_LABELS[stat.habit.period || 'livre']}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-xs font-medium text-[#262422] dark:text-[#EDE8DF]">
                      {stat.recentDone}/{stat.recentTarget}{' '}
                      <span className="font-normal text-[#7A736A] dark:text-[#989287]">
                        {stat.unitLabel}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#7A736A] dark:text-[#989287]">
                      {stat.monthDone}/{stat.monthTarget} em {currentMonthName.toLowerCase()}
                    </p>
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-[#EAE4DA] dark:bg-[#31332F] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      stat.recentPercent >= 70
                        ? 'bg-[#3D4F3B] dark:bg-[#6E8A6A]'
                        : 'bg-[#B85D43] dark:bg-[#CF765B]'
                    }`}
                    style={{ width: `${stat.recentPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Vision Board (Mural Visual estilo Pinterest) */}
      <section className="space-y-5 pt-2 border-t border-[#E5DFD4] dark:border-[#2E302C]">
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF]">
            Mural visual
          </h2>

          <button
            type="button"
            onClick={openNewVision}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] dark:bg-[#C76C52] dark:hover:bg-[#B45E45] text-[#FAF8F4] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar imagem</span>
          </button>
        </div>

        {/* Category filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['Todos', ...VISION_CATEGORIES] as const).map((cat) => {
            const active = visionFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setVisionFilter(cat)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#3D4F3B] text-[#FAF8F4] dark:bg-[#5A7057]'
                    : 'bg-[#EAE4DA]/80 text-[#5D574F] hover:bg-[#E1D9CC] dark:bg-[#262824] dark:text-[#A8A298] dark:hover:bg-[#31332F]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {filteredVision.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8D0C4] dark:border-[#363834] px-5 py-12 text-center space-y-2">
            <p className="text-sm text-[#7A736A] dark:text-[#989287]">
              Nenhuma imagem neste tema ainda.
            </p>
            <button
              type="button"
              onClick={openNewVision}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#B85D43] dark:text-[#DC846A] hover:bg-[#B85D43]/10 transition-colors"
            >
              Adicionar ao mural
            </button>
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
            {filteredVision.map((item) => (
              <figure
                key={item.id}
                className="group break-inside-avoid rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] overflow-hidden"
              >
                <div className="relative overflow-hidden bg-[#EAE4DA] dark:bg-[#2A2C28]">
                  <VisionImage item={item} />
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => openEditVision(item)}
                      aria-label="Editar imagem do mural"
                      className="w-9 h-9 rounded-xl bg-[#FAF8F4]/90 dark:bg-[#1E1F1D]/85 backdrop-blur-xs text-[#262422] dark:text-[#EDE8DF] flex items-center justify-center hover:bg-[#FAF8F4] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteVisionItem(item.id)}
                      aria-label="Remover imagem do mural"
                      className="w-9 h-9 rounded-xl bg-[#FAF8F4]/90 dark:bg-[#1E1F1D]/85 backdrop-blur-xs text-[#B85D43] dark:text-[#DC846A] flex items-center justify-center hover:bg-[#FAF8F4] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <figcaption className="p-3.5 space-y-1">
                  <p className="text-[11px] font-medium text-[#7A736A] dark:text-[#989287]">
                    {item.category}
                  </p>
                  {item.caption && (
                    <p className="text-sm text-[#262422] dark:text-[#EDE8DF] leading-snug">
                      {item.caption}
                    </p>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* Edit Savings Modal */}
      <ModalSheet
        open={savingsModalOpen}
        onClose={() => setSavingsModalOpen(false)}
        title="Editar meta de economia"
        subtitle="Ajuste o nome, o objetivo final ou o saldo atual guardado."
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="goal-title"
              className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
            >
              Nome da meta
            </label>
            <input
              id="goal-title"
              type="text"
              required
              value={goalTitleDraft}
              onChange={(e) => setGoalTitleDraft(e.target.value)}
              placeholder="Ex: Reserva Ano de Estudos / Férias-Prêmio"
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="goal-target"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Valor da meta (R$)
              </label>
              <input
                id="goal-target"
                type="number"
                step="any"
                min={0}
                required
                value={goalTargetDraft}
                onChange={(e) => setGoalTargetDraft(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm tabular-nums text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="goal-saved"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Valor já guardado (R$)
              </label>
              <input
                id="goal-saved"
                type="number"
                step="any"
                min={0}
                required
                value={goalSavedDraft}
                onChange={(e) => setGoalSavedDraft(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm tabular-nums text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSavingsModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] text-[#FAF8F4] text-sm font-medium transition-colors"
            >
              Salvar meta
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Add / Edit Vision Board Item Modal */}
      <ModalSheet
        open={visionModalOpen}
        onClose={() => setVisionModalOpen(false)}
        title={editingVision ? 'Editar imagem do mural' : 'Adicionar ao mural visual'}
        subtitle="Envie uma imagem do aparelho ou cole o endereço de uma foto."
      >
        <form onSubmit={handleSubmitVision} className="space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Imagem
            </span>

            {visionImageUrl && (
              <div className="rounded-xl overflow-hidden max-h-52 bg-[#EAE4DA] dark:bg-[#2A2C28] border border-[#DDD5C8] dark:border-[#363834]">
                <img
                  src={visionImageUrl}
                  alt="Prévia"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-52 object-cover"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => visionFileRef.current?.click()}
                disabled={uploadingImage}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4CCC0] dark:border-[#3E403B] text-xs font-medium text-[#262422] dark:text-[#EDE8DF] hover:bg-[#EDE8DF] dark:hover:bg-[#2F312D] flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingImage ? 'Processando...' : 'Fazer upload'}</span>
              </button>

              {visionImageUrl && (
                <button
                  type="button"
                  onClick={() => setVisionImageUrl('')}
                  className="min-h-[42px] px-3 py-2 rounded-xl text-xs text-[#7A736A] hover:text-[#B85D43]"
                >
                  Limpar
                </button>
              )}
            </div>

            <input
              type="url"
              value={visionImageUrl.startsWith('data:') ? '' : visionImageUrl}
              onChange={(e) => setVisionImageUrl(e.target.value)}
              placeholder="Ou cole o link da imagem (https://...)"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-xs text-[#262422] dark:text-[#EDE8DF] placeholder:text-[#979086] focus:outline-none focus:border-[#B85D43]"
            />

            <input
              ref={visionFileRef}
              type="file"
              accept="image/*"
              onChange={handleVisionUpload}
              className="hidden"
            />
            {uploadError && (
              <p className="text-xs text-[#B85D43] dark:text-[#DC846A]">{uploadError}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Tema
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {VISION_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setVisionCategory(cat)}
                  className={`min-h-[40px] px-2 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    visionCategory === cat
                      ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#5A7057] dark:border-[#5A7057]'
                      : 'border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="vision-caption"
              className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
            >
              Legenda curta
            </label>
            <input
              id="vision-caption"
              type="text"
              value={visionCaption}
              onChange={(e) => setVisionCaption(e.target.value)}
              placeholder="Ex: Oficina de tecido acrobático ao ar livre..."
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setVisionModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!visionImageUrl.trim()}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] disabled:bg-[#CFC7BA] dark:disabled:bg-[#323430] text-[#FAF8F4] text-sm font-medium transition-colors"
            >
              {editingVision ? 'Salvar' : 'Adicionar ao mural'}
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Register/remove another date for activity stats */}
      <ModalSheet
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="Registrar ou ajustar presença"
        subtitle="Caso tenha esquecido de marcar algum treino em outro dia."
      >
        <form onSubmit={handleSubmitRetroactiveLog} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Modalidade
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {ACTIVITIES.map((act) => (
                <button
                  key={act.key}
                  type="button"
                  onClick={() => setLogActivity(act.key)}
                  className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-medium border transition-colors ${
                    logActivity === act.key
                      ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#5A7057] dark:border-[#5A7057]'
                      : 'border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6]'
                  }`}
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="retro-date"
              className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
            >
              Data
            </label>
            <input
              id="retro-date"
              type="date"
              required
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setLogModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`min-h-[44px] px-5 py-2 rounded-xl text-[#FAF8F4] text-sm font-medium transition-colors ${
                logDateAlreadyChecked
                  ? 'bg-[#B85D43] hover:bg-[#A14E37]'
                  : 'bg-[#3D4F3B] hover:bg-[#31402F]'
              }`}
            >
              {logDateAlreadyChecked ? 'Remover presença desta data' : 'Registrar presença'}
            </button>
          </div>
        </form>
      </ModalSheet>
    </div>
  );
}
