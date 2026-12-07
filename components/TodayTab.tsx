'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Plus,
  Trash2,
  SlidersHorizontal,
  Pencil,
  CalendarDays,
} from 'lucide-react';
import {
  ACTIVITIES,
  ActivityKey,
  Habit,
  HabitCategory,
  HabitPeriod,
  HabitSchedule,
  PlannerState,
} from '@/lib/types';
import {
  HABIT_PERIOD_LABELS,
  HABIT_PERIOD_ORDER,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  countActivityInWeek,
  createId,
  formatHeaderDatePtBr,
  getCurrentWeekDays,
  getHabitWeekCompletionDates,
  toLocalDateKey,
} from '@/lib/storage';
import ModalSheet from './ModalSheet';

interface TodayTabProps {
  state: PlannerState;
  today: Date;
  onToggleHabit: (habitId: string, dateKey: string) => void;
  onSaveHabit: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
  onToggleActivityToday: (activity: ActivityKey, dateKey: string) => void;
  onOpenSettings: () => void;
}

const HABIT_CATEGORIES: HabitCategory[] = ['Autocuidado', 'Casa', 'Rotina'];
const WEEKLY_TARGET_OPTIONS = [1, 2, 3, 4, 5, 6] as const;

const PERIOD_SECTION_TITLES: Record<HabitPeriod, string> = {
  manha: 'Manhã',
  tarde: 'Tarde',
  noite: 'Noite',
  livre: 'Outros',
};

export default function TodayTab({
  state,
  today,
  onToggleHabit,
  onSaveHabit,
  onDeleteHabit,
  onToggleActivityToday,
  onOpenSettings,
}: TodayTabProps) {
  const todayKey = toLocalDateKey(today);
  const todayWeekday = today.getDay();
  const formattedDate = useMemo(() => formatHeaderDatePtBr(today), [today]);
  const weekDays = useMemo(() => getCurrentWeekDays(today), [today]);

  const [habitScope, setHabitScope] = useState<'today' | 'all'>('today');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [weekAdjustOpen, setWeekAdjustOpen] = useState(false);

  // Habit form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('Autocuidado');
  const [period, setPeriod] = useState<HabitPeriod>('manha');
  const [schedule, setSchedule] = useState<HabitSchedule>('daily');
  const [weeklyTarget, setWeeklyTarget] = useState<number>(1);
  const [weekdays, setWeekdays] = useState<number[]>([todayWeekday]);

  const completedTodayIds = useMemo(
    () => new Set(state.habitCompletions[todayKey] || []),
    [state.habitCompletions, todayKey]
  );

  // Map of habitId -> all YYYY-MM-DD dates completed this week
  const weeklyDatesMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const h of state.habits) {
      if (h.schedule === 'weekly-any') {
        map[h.id] = getHabitWeekCompletionDates(h.id, state.habitCompletions, today);
      }
    }
    return map;
  }, [state.habits, state.habitCompletions, today]);

  const todayHabits = useMemo(() => {
    return state.habits.filter((h) => {
      if (h.schedule === 'daily') return true;
      if (h.schedule === 'weekdays') return h.weekdays.includes(todayWeekday);
      // weekly-any: appears every day until completed weeklyTarget times in the current week.
      // If the final completion happened today, keep it visible today (checked) so the user can undo an accidental tap.
      const target = Math.max(1, h.weeklyTarget || 1);
      const dates = weeklyDatesMap[h.id] || [];
      if (dates.length < target) return true;
      return dates.includes(todayKey);
    });
  }, [state.habits, todayWeekday, weeklyDatesMap, todayKey]);

  const visibleHabits = habitScope === 'today' ? todayHabits : state.habits;

  const groupedHabits = useMemo(() => {
    return HABIT_PERIOD_ORDER.map((p) => ({
      period: p,
      label: PERIOD_SECTION_TITLES[p],
      items: visibleHabits.filter((h) => (h.period || 'livre') === p),
    })).filter((group) => group.items.length > 0);
  }, [visibleHabits]);

  const doneTodayCount = todayHabits.filter((h) => completedTodayIds.has(h.id)).length;

  const openNewHabit = () => {
    setEditingHabit(null);
    setTitle('');
    setCategory('Autocuidado');
    setPeriod('manha');
    setSchedule('daily');
    setWeeklyTarget(1);
    setWeekdays([todayWeekday]);
    setModalOpen(true);
  };

  const openEditHabit = (habit: Habit) => {
    setEditingHabit(habit);
    setTitle(habit.title);
    setCategory(habit.category);
    setPeriod(habit.period || 'livre');
    setSchedule(habit.schedule);
    setWeeklyTarget(Math.max(1, habit.weeklyTarget || 1));
    setWeekdays(habit.weekdays.length > 0 ? habit.weekdays : [todayWeekday]);
    setModalOpen(true);
  };

  const toggleWeekdaySelection = (dayIdx: number) => {
    setWeekdays((prev) =>
      prev.includes(dayIdx)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayIdx)
          : prev
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleSubmitHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;
    const habit: Habit = {
      id: editingHabit ? editingHabit.id : createId('hab'),
      title: cleaned,
      category,
      period,
      schedule,
      weeklyTarget: schedule === 'weekly-any' ? Math.max(1, Math.min(7, weeklyTarget)) : undefined,
      weekdays: schedule === 'weekdays' ? weekdays : [],
    };
    onSaveHabit(habit);
    setModalOpen(false);
  };

  const formatScheduleLabel = (habit: Habit): string => {
    if (habit.schedule === 'daily') return 'Diário';
    if (habit.schedule === 'weekly-any') {
      const target = Math.max(1, habit.weeklyTarget || 1);
      return `${target}x por semana`;
    }
    if (habit.weekdays.length === 1) {
      return `${WEEKDAY_LONG[habit.weekdays[0]]}`;
    }
    return habit.weekdays.map((d) => WEEKDAY_SHORT[d]).join(', ');
  };

  return (
    <div className="space-y-8">
      {/* Minimal non-editable current date header + discreet settings icon */}
      <header className="flex items-start justify-between gap-4 pt-2">
        <div>
          <p className="text-sm text-[#6E685F] dark:text-[#A39D93]">
            {formattedDate.weekday} · {formattedDate.year}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#262422] dark:text-[#EDE8DF] mt-0.5 text-balance">
            {formattedDate.dayAndMonth}
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Configurações e backup"
          title="Configurações e backup"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6E685F] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:text-[#EDE8DF] dark:hover:bg-[#2A2C28] transition-colors shrink-0"
        >
          <SlidersHorizontal className="w-5 h-5" />
        </button>
      </header>

      {/* Responsive Desktop 2-column grid / Mobile clean vertical flow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* BLOCO 1 — Hábitos (Autocuidado, Casa & Rotina) */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF]">
                Hábitos
              </h2>
              <span className="text-xs text-[#6E685F] dark:text-[#A39D93] tabular-nums">
                {doneTodayCount} de {todayHabits.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center p-0.5 rounded-lg bg-[#EAE4DA] dark:bg-[#262824]">
                <button
                  type="button"
                  onClick={() => setHabitScope('today')}
                  className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    habitScope === 'today'
                      ? 'bg-[#FAF8F4] text-[#262422] shadow-2xs dark:bg-[#353732] dark:text-[#EDE8DF]'
                      : 'text-[#6E685F] hover:text-[#262422] dark:text-[#9E988E] dark:hover:text-[#EDE8DF]'
                  }`}
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={() => setHabitScope('all')}
                  className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    habitScope === 'all'
                      ? 'bg-[#FAF8F4] text-[#262422] shadow-2xs dark:bg-[#353732] dark:text-[#EDE8DF]'
                      : 'text-[#6E685F] hover:text-[#262422] dark:text-[#9E988E] dark:hover:text-[#EDE8DF]'
                  }`}
                >
                  Todos ({state.habits.length})
                </button>
              </div>

              <button
                type="button"
                onClick={openNewHabit}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] dark:bg-[#C76C52] dark:hover:bg-[#B45E45] text-[#FAF8F4] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Novo</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] overflow-hidden">
            {visibleHabits.length === 0 ? (
              <div className="px-5 py-10 text-center space-y-2">
                <p className="text-sm text-[#6E685F] dark:text-[#A39D93]">
                  Nenhuma tarefa pendente para hoje.
                </p>
                <button
                  type="button"
                  onClick={openNewHabit}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#B85D43] dark:text-[#DC846A] hover:bg-[#B85D43]/10 transition-colors"
                >
                  Adicionar tarefa
                </button>
              </div>
            ) : (
              groupedHabits.map((group, groupIndex) => (
                <div
                  key={group.period}
                  className={
                    groupIndex > 0 ? 'border-t border-[#E6E0D5] dark:border-[#31332F]' : ''
                  }
                >
                  <div className="px-4 pt-3 pb-1.5 bg-[#F4EFE7]/55 dark:bg-[#1E201D]/60">
                    <p className="text-[11px] font-semibold text-[#7A736A] dark:text-[#9A948A]">
                      {group.label}
                    </p>
                  </div>

                  <div className="divide-y divide-[#EEE9E0] dark:divide-[#2E302C]">
                    {group.items.map((habit) => {
                      const weeklyDates =
                        habit.schedule === 'weekly-any' ? weeklyDatesMap[habit.id] || [] : [];
                      const target = Math.max(1, habit.weeklyTarget || 1);
                      const weeklyMet =
                        habit.schedule === 'weekly-any' && weeklyDates.length >= target;
                      const doneToday = completedTodayIds.has(habit.id);
                      const isCheckedVisual =
                        doneToday || (habitScope === 'all' && weeklyMet);
                      const isTodayApplicable =
                        habit.schedule === 'daily' ||
                        habit.schedule === 'weekly-any' ||
                        habit.weekdays.includes(todayWeekday);

                      return (
                        <div
                          key={habit.id}
                          className="group flex items-center gap-3 px-4 py-3 min-h-[58px] transition-colors hover:bg-[#F4EFE7]/60 dark:hover:bg-[#2A2C28]/60"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                habit.schedule === 'weekly-any' &&
                                !doneToday &&
                                weeklyMet &&
                                weeklyDates.length > 0
                              ) {
                                // In "Todos" view, untoggle the latest completion of this week
                                onToggleHabit(habit.id, weeklyDates[weeklyDates.length - 1]);
                              } else {
                                onToggleHabit(habit.id, todayKey);
                              }
                            }}
                            disabled={!isTodayApplicable && habitScope === 'all'}
                            aria-pressed={isCheckedVisual}
                            className="flex-1 flex items-center gap-3.5 text-left min-w-0 min-h-[44px] disabled:opacity-60"
                          >
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors border ${
                                isCheckedVisual
                                  ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#668062] dark:border-[#668062]'
                                  : 'border-[#C9C0B3] dark:border-[#4B4E48] bg-transparent'
                              }`}
                            >
                              {isCheckedVisual && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                            </span>

                            <span className="min-w-0 flex-1">
                              <span
                                className={`block text-[15px] leading-snug transition-colors ${
                                  isCheckedVisual
                                    ? 'line-through text-[#8C857B] dark:text-[#7E7970]'
                                    : 'text-[#262422] dark:text-[#EDE8DF] font-medium'
                                }`}
                              >
                                {habit.title}
                              </span>
                              <span className="block text-xs text-[#7A736A] dark:text-[#989287] mt-0.5 tabular-nums">
                                {habit.category} · {formatScheduleLabel(habit)}
                                {habit.schedule === 'weekly-any' && (
                                  <>
                                    {' · '}
                                    {weeklyMet
                                      ? target === 1
                                        ? 'Feito esta semana'
                                        : `${weeklyDates.length}/${target} · Concluído na semana`
                                      : `${weeklyDates.length}/${target} esta semana`}
                                  </>
                                )}
                              </span>
                            </span>
                          </button>

                          <div className="flex items-center shrink-0 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => openEditHabit(habit)}
                              aria-label={`Editar ${habit.title}`}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7A736A] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#989287] dark:hover:text-[#EDE8DF] dark:hover:bg-[#343632] transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteHabit(habit.id)}
                              aria-label={`Remover ${habit.title}`}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#7A736A] hover:text-[#B85D43] hover:bg-[#B85D43]/10 dark:text-[#989287] dark:hover:text-[#DC846A] transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Right Column on Desktop: Movimento */}
        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF]">
              Movimento
            </h2>

            <button
              type="button"
              onClick={() => setWeekAdjustOpen(true)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#6E685F] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:text-[#EDE8DF] dark:hover:bg-[#2A2C28] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Semana</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {ACTIVITIES.map((act) => {
              const logs = state.activityLogs[act.key] || [];
              const logSet = new Set(logs);
              const doneToday = logSet.has(todayKey);
              const weekCount = countActivityInWeek(logs, today);
              const registeredDaysThisWeek = weekDays
                .filter((d) => logSet.has(d.dateKey))
                .map((d) => (d.isToday ? 'Hoje' : d.shortLabel));

              return (
                <button
                  key={act.key}
                  type="button"
                  onClick={() => onToggleActivityToday(act.key, todayKey)}
                  aria-pressed={doneToday}
                  className={`group relative flex flex-col justify-between p-4 min-h-[132px] rounded-2xl border text-left transition-all active:scale-[0.98] ${
                    doneToday
                      ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#495F46] dark:border-[#5D7559]'
                      : 'bg-[#FAF8F4] border-[#E5DFD4] text-[#262422] hover:border-[#C8BFAF] dark:bg-[#232522] dark:border-[#323430] dark:text-[#EDE8DF] dark:hover:border-[#4B4E48]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-[15px] font-semibold tracking-tight">
                      {act.label}
                    </span>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        doneToday
                          ? 'bg-[#FAF8F4]/20 text-[#FAF8F4]'
                          : 'border border-[#CFC7BA] dark:border-[#494C46] text-transparent group-hover:border-[#B85D43]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  </div>

                  <div className="w-full space-y-2.5 mt-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-lg font-serif font-medium tabular-nums ${
                          doneToday
                            ? 'text-[#FAF8F4]'
                            : 'text-[#262422] dark:text-[#EDE8DF]'
                        }`}
                      >
                        {weekCount}
                        <span
                          className={`text-xs font-sans font-normal ${
                            doneToday
                              ? 'text-[#DCE5DA]'
                              : 'text-[#7A736A] dark:text-[#989287]'
                          }`}
                        >
                          /{act.weeklyGoal} sem
                        </span>
                      </span>
                    </div>

                    {/* 7-day visual strip (Seg..Dom) so you always know which days are logged */}
                    <div className="grid grid-cols-7 gap-1" aria-hidden="true">
                      {weekDays.map((d) => {
                        const marked = logSet.has(d.dateKey);
                        return (
                          <span
                            key={d.dateKey}
                            className={`h-5 rounded-md flex items-center justify-center text-[10px] font-medium transition-colors ${
                              marked
                                ? doneToday
                                  ? 'bg-[#FAF8F4] text-[#2E3D2C] font-semibold'
                                  : 'bg-[#3D4F3B] text-[#FAF8F4] dark:bg-[#668062] font-semibold'
                                : d.isToday
                                ? doneToday
                                  ? 'border border-[#FAF8F4]/50 text-[#FAF8F4]'
                                  : 'border border-[#B85D43]/70 text-[#B85D43] dark:border-[#DC846A]/70 dark:text-[#DC846A]'
                                : doneToday
                                ? 'bg-[#FAF8F4]/10 text-[#DCE5DA]/75'
                                : 'bg-[#EFEAE1] text-[#8E877D] dark:bg-[#2C2E2A] dark:text-[#7E7970]'
                            }`}
                          >
                            {d.letter}
                          </span>
                        );
                      })}
                    </div>

                    <p
                      className={`text-[11px] truncate ${
                        doneToday
                          ? 'text-[#DCE5DA]'
                          : 'text-[#7A736A] dark:text-[#989287]'
                      }`}
                    >
                      {registeredDaysThisWeek.length > 0
                        ? `Feito: ${registeredDaysThisWeek.join(', ')}`
                        : 'Nenhum dia esta semana'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Adjust This Week's Activity Check-ins Sheet */}
      <ModalSheet
        open={weekAdjustOpen}
        onClose={() => setWeekAdjustOpen(false)}
        title="Registros desta semana"
        subtitle="Toque em qualquer dia para conferir, marcar ou desmarcar um treino."
      >
        <div className="space-y-4">
          {ACTIVITIES.map((act) => {
            const logSet = new Set(state.activityLogs[act.key] || []);
            const weekCount = countActivityInWeek(state.activityLogs[act.key] || [], today);
            return (
              <div
                key={act.key}
                className="p-3.5 rounded-2xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#E5DFD4] dark:border-[#323430] space-y-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-[#262422] dark:text-[#EDE8DF]">
                    {act.label}
                  </span>
                  <span className="text-xs text-[#6E685F] dark:text-[#A39D93] tabular-nums">
                    {weekCount}/{act.weeklyGoal} esta semana
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {weekDays.map((d) => {
                    const marked = logSet.has(d.dateKey);
                    return (
                      <button
                        key={d.dateKey}
                        type="button"
                        disabled={d.isFuture}
                        onClick={() => onToggleActivityToday(act.key, d.dateKey)}
                        aria-pressed={marked}
                        aria-label={`${act.label} em ${d.shortLabel}`}
                        className={`min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors border disabled:opacity-35 ${
                          marked
                            ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#5A7057] dark:border-[#5A7057]'
                            : d.isToday
                            ? 'bg-[#FAF8F4] dark:bg-[#242622] border-[#B85D43] text-[#B85D43] dark:text-[#DC846A]'
                            : 'bg-[#FAF8F4] dark:bg-[#242622] border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6]'
                        }`}
                      >
                        <span className="text-[11px]">{d.shortLabel}</span>
                        {marked && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </ModalSheet>

      {/* Add / Edit Habit Sheet */}
      <ModalSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Editar tarefa' : 'Nova tarefa'}
        subtitle="Escolha o período do dia e a frequência que faz sentido para você."
      >
        <form onSubmit={handleSubmitHabit} className="space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="habit-title"
              className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
            >
              Tarefa
            </label>
            <input
              id="habit-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Suplementos, Aspirar o chão, Regar plantas..."
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] placeholder:text-[#979086] focus:outline-none focus:border-[#B85D43] dark:focus:border-[#CF765B]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Categoria
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {HABIT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-medium transition-colors border whitespace-nowrap ${
                    category === cat
                      ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#5A7057] dark:border-[#5A7057]'
                      : 'bg-transparent border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Período
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {HABIT_PERIOD_ORDER.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-medium transition-colors border whitespace-nowrap ${
                    period === p
                      ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#5A7057] dark:border-[#5A7057]'
                      : 'bg-transparent border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6]'
                  }`}
                >
                  {HABIT_PERIOD_LABELS[p]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Frequência
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EDE8DF] dark:bg-[#1B1C1A]">
              <button
                type="button"
                onClick={() => setSchedule('daily')}
                className={`min-h-[42px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  schedule === 'daily'
                    ? 'bg-[#FAF8F4] text-[#262422] shadow-2xs dark:bg-[#2F312D] dark:text-[#EDE8DF]'
                    : 'text-[#6E685F] dark:text-[#9E988E]'
                }`}
              >
                Todo dia
              </button>
              <button
                type="button"
                onClick={() => setSchedule('weekly-any')}
                className={`min-h-[42px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  schedule === 'weekly-any'
                    ? 'bg-[#FAF8F4] text-[#262422] shadow-2xs dark:bg-[#2F312D] dark:text-[#EDE8DF]'
                    : 'text-[#6E685F] dark:text-[#9E988E]'
                }`}
              >
                Por semana
              </button>
              <button
                type="button"
                onClick={() => setSchedule('weekdays')}
                className={`min-h-[42px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  schedule === 'weekdays'
                    ? 'bg-[#FAF8F4] text-[#262422] shadow-2xs dark:bg-[#2F312D] dark:text-[#EDE8DF]'
                    : 'text-[#6E685F] dark:text-[#9E988E]'
                }`}
              >
                Dias fixos
              </button>
            </div>

            {schedule === 'weekly-any' && (
              <div className="space-y-2 pt-1">
                <span className="block text-xs text-[#5A544D] dark:text-[#B6B0A6]">
                  Quantas vezes na semana?
                </span>
                <div className="grid grid-cols-6 gap-1.5">
                  {WEEKLY_TARGET_OPTIONS.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setWeeklyTarget(num)}
                      className={`min-h-[44px] rounded-xl text-xs font-semibold tabular-nums transition-colors border ${
                        weeklyTarget === num
                          ? 'bg-[#B85D43] border-[#B85D43] text-[#FAF8F4] dark:bg-[#C76C52] dark:border-[#C76C52]'
                          : 'bg-transparent border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6]'
                      }`}
                    >
                      {num}x
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#6E685F] dark:text-[#A39D93] leading-relaxed">
                  Aparece todos os dias até você completar {weeklyTarget}x na semana; depois não aparece mais até a próxima semana.
                </p>
              </div>
            )}

            {schedule === 'weekdays' && (
              <div className="grid grid-cols-7 gap-1.5 pt-1">
                {WEEKDAY_SHORT.map((label, idx) => {
                  const selected = weekdays.includes(idx);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleWeekdaySelection(idx)}
                      className={`min-h-[44px] rounded-xl text-xs font-medium transition-colors border ${
                        selected
                          ? 'bg-[#B85D43] border-[#B85D43] text-[#FAF8F4] dark:bg-[#C76C52] dark:border-[#C76C52]'
                          : 'bg-transparent border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] text-[#FAF8F4] text-sm font-medium transition-colors"
            >
              {editingHabit ? 'Salvar alterações' : 'Adicionar tarefa'}
            </button>
          </div>
        </form>
      </ModalSheet>
    </div>
  );
}
