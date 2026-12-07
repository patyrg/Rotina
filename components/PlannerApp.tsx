'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sun, BookOpen, UtensilsCrossed, Compass } from 'lucide-react';
import {
  ActivityKey,
  Book,
  Habit,
  PlannerState,
  Recipe,
  SavingsGoal,
  ShoppingListItem,
  StudyGoalConfig,
  StudyItem,
  StudyStatus,
  TabId,
  VisionBoardItem,
} from '@/lib/types';
import {
  createId,
  createInitialPlannerState,
  getWeekBoundsKeys,
  loadPlannerState,
  savePlannerState,
  toLocalDateKey,
} from '@/lib/storage';
import TodayTab from './TodayTab';
import StudiesBooksTab from './StudiesBooksTab';
import MealsTab from './MealsTab';
import VisionTab from './VisionTab';
import SettingsModal from './SettingsModal';

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] =
  [
    { id: 'hoje', label: 'Hoje', icon: Sun },
    { id: 'estudos', label: 'Estudos', icon: BookOpen },
    { id: 'marmitas', label: 'Marmitas', icon: UtensilsCrossed },
    { id: 'visao', label: 'Visão', icon: Compass },
  ];

const emptySubscribe = () => () => {};

export default function PlannerApp() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return (
      <div className="min-h-screen bg-[#F6F3EE] dark:bg-[#1C1D1B]" aria-hidden="true" />
    );
  }

  return <PlannerContent />;
}

function PlannerContent() {
  const [state, setState] = useState<PlannerState>(() => loadPlannerState());
  const [activeTab, setActiveTab] = useState<TabId>('hoje');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [today] = useState<Date>(() => new Date());

  // Persist to localStorage whenever state updates
  useEffect(() => {
    savePlannerState(state);
  }, [state]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  // Habits handlers
  const handleToggleHabit = (habitId: string, dateKey: string) => {
    setState((prev) => {
      const existing = prev.habitCompletions[dateKey] || [];
      const nextList = existing.includes(habitId)
        ? existing.filter((id) => id !== habitId)
        : [...existing, habitId];
      return {
        ...prev,
        habitCompletions: {
          ...prev.habitCompletions,
          [dateKey]: nextList,
        },
      };
    });
  };

  const handleSaveHabit = (habit: Habit) => {
    setState((prev) => {
      const exists = prev.habits.some((h) => h.id === habit.id);
      return {
        ...prev,
        habits: exists
          ? prev.habits.map((h) => (h.id === habit.id ? habit : h))
          : [...prev.habits, habit],
      };
    });
  };

  const handleDeleteHabit = (habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habitId),
    }));
  };

  // Activity 1-tap check-in handler
  const handleToggleActivityDate = (activity: ActivityKey, dateKey: string) => {
    setState((prev) => {
      const current = prev.activityLogs[activity] || [];
      const nextDates = current.includes(dateKey)
        ? current.filter((d) => d !== dateKey)
        : [...current, dateKey].sort();
      return {
        ...prev,
        activityLogs: {
          ...prev.activityLogs,
          [activity]: nextDates,
        },
      };
    });
  };

  // Studies, subjects & weekly goal handlers
  const handleUpdateStudyGoal = (studyGoal: StudyGoalConfig) => {
    setState((prev) => ({ ...prev, studyGoal }));
  };

  const handleQuickLogStudyGoal = (dateKey: string) => {
    setState((prev) => ({
      ...prev,
      studyGoalLogs: [...prev.studyGoalLogs, { id: createId('slog'), date: dateKey }],
    }));
  };

  const handleUndoLatestStudyGoalThisWeek = () => {
    const { start, end } = getWeekBoundsKeys(today);
    setState((prev) => {
      const idxFromEnd = [...prev.studyGoalLogs]
        .reverse()
        .findIndex((l) => l.date >= start && l.date <= end);
      if (idxFromEnd === -1) return prev;
      const targetIndex = prev.studyGoalLogs.length - 1 - idxFromEnd;
      const removed = prev.studyGoalLogs[targetIndex];
      const nextLogs = prev.studyGoalLogs.filter((_, i) => i !== targetIndex);
      const nextStudies = removed.studyId
        ? prev.studies.map((s) =>
            s.id === removed.studyId ? { ...s, countedInGoal: false } : s
          )
        : prev.studies;
      return {
        ...prev,
        studyGoalLogs: nextLogs,
        studies: nextStudies,
      };
    });
  };

  const handleAddStudySubject = (subject: string) => {
    const cleaned = subject.trim();
    if (!cleaned) return;
    setState((prev) => {
      const exists = prev.studySubjects.some(
        (s) => s.toLowerCase() === cleaned.toLowerCase()
      );
      if (exists) return prev;
      return {
        ...prev,
        studySubjects: [...prev.studySubjects, cleaned],
      };
    });
  };

  const handleSaveStudy = (item: StudyItem, countInWeeklyGoal?: boolean) => {
    setState((prev) => {
      const existing = prev.studies.find((s) => s.id === item.id);
      const alreadyCounted = Boolean(existing?.countedInGoal);
      const shouldAppendLog =
        item.status === 'concluido' && Boolean(countInWeeklyGoal) && !alreadyCounted;

      const finalItem: StudyItem = {
        ...item,
        countedInGoal:
          item.status === 'concluido' ? alreadyCounted || shouldAppendLog : false,
      };

      const nextStudies = existing
        ? prev.studies.map((s) => (s.id === item.id ? finalItem : s))
        : [finalItem, ...prev.studies];

      const nextLogs = shouldAppendLog
        ? [
            ...prev.studyGoalLogs,
            {
              id: createId('slog'),
              date: item.completedAt || toLocalDateKey(today),
              studyId: item.id,
            },
          ]
        : prev.studyGoalLogs;

      return {
        ...prev,
        studies: nextStudies,
        studyGoalLogs: nextLogs,
      };
    });
  };

  const handleCycleStudyStatus = (id: string) => {
    const nextStatusMap: Record<StudyStatus, StudyStatus> = {
      'nao-iniciada': 'em-andamento',
      'em-andamento': 'concluido',
      concluido: 'nao-iniciada',
    };
    const todayKey = toLocalDateKey(today);

    setState((prev) => {
      const target = prev.studies.find((s) => s.id === id);
      if (!target) return prev;
      const nextStatus = nextStatusMap[target.status];
      const shouldCount = nextStatus === 'concluido' && !target.countedInGoal;

      const nextStudies = prev.studies.map((s) =>
        s.id === id
          ? {
              ...s,
              status: nextStatus,
              completedAt: nextStatus === 'concluido' ? todayKey : undefined,
              countedInGoal: nextStatus === 'concluido' ? true : s.countedInGoal,
            }
          : s
      );

      const nextLogs = shouldCount
        ? [...prev.studyGoalLogs, { id: createId('slog'), date: todayKey, studyId: id }]
        : prev.studyGoalLogs;

      return {
        ...prev,
        studies: nextStudies,
        studyGoalLogs: nextLogs,
      };
    });
  };

  const handleDeleteStudy = (id: string) => {
    setState((prev) => ({
      ...prev,
      studies: prev.studies.filter((s) => s.id !== id),
    }));
  };

  // Books handlers
  const handleSaveBook = (book: Book) => {
    setState((prev) => {
      const exists = prev.books.some((b) => b.id === book.id);
      return {
        ...prev,
        books: exists
          ? prev.books.map((b) => (b.id === book.id ? book : b))
          : [book, ...prev.books],
      };
    });
  };

  const handleDeleteBook = (id: string) => {
    setState((prev) => ({
      ...prev,
      books: prev.books.filter((b) => b.id !== id),
    }));
  };

  // Meals & Shopping handlers
  const handleAdjustFreezerItem = (itemId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      freezerItems: prev.freezerItems.map((item) =>
        item.id === itemId
          ? { ...item, quantity: Math.max(0, item.quantity + delta) }
          : item
      ),
    }));
  };

  const handleAddFreezerItem = (name: string, quantity: number, recipeId?: string) => {
    const cleaned = name.trim();
    if (!cleaned || quantity <= 0) return;
    const normalized = cleaned.toLowerCase();
    setState((prev) => {
      const existing = prev.freezerItems.find(
        (item) =>
          (recipeId && item.recipeId === recipeId) ||
          item.name.trim().toLowerCase() === normalized
      );
      if (existing) {
        return {
          ...prev,
          freezerItems: prev.freezerItems.map((item) =>
            item.id === existing.id
              ? { ...item, quantity: item.quantity + quantity }
              : item
          ),
        };
      }
      return {
        ...prev,
        freezerItems: [
          { id: createId('frz'), name: cleaned, quantity, recipeId },
          ...prev.freezerItems,
        ],
      };
    });
  };

  const handleDeleteFreezerItem = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      freezerItems: prev.freezerItems.filter((item) => item.id !== itemId),
    }));
  };

  const handleSaveRecipe = (recipe: Recipe) => {
    setState((prev) => {
      const exists = prev.recipes.some((r) => r.id === recipe.id);
      return {
        ...prev,
        recipes: exists
          ? prev.recipes.map((r) => (r.id === recipe.id ? recipe : r))
          : [...prev.recipes, recipe],
      };
    });
  };

  const handleDeleteRecipe = (recipeId: string) => {
    setState((prev) => {
      const nextQty = { ...prev.mealPlanQuantities };
      delete nextQty[recipeId];
      return {
        ...prev,
        recipes: prev.recipes.filter((r) => r.id !== recipeId),
        mealPlanQuantities: nextQty,
      };
    });
  };

  const handleSetMealPlanQuantity = (recipeId: string, portions: number) => {
    setState((prev) => ({
      ...prev,
      mealPlanQuantities: {
        ...prev.mealPlanQuantities,
        [recipeId]: Math.max(0, portions),
      },
    }));
  };

  const handleGenerateShoppingList = (items: ShoppingListItem[]) => {
    setState((prev) => ({
      ...prev,
      shoppingList: items,
    }));
  };

  const handleToggleShoppingItem = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.map((i) =>
        i.id === itemId ? { ...i, checked: !i.checked } : i
      ),
    }));
  };

  const handleAddManualShoppingItem = (name: string) => {
    setState((prev) => ({
      ...prev,
      shoppingList: [
        ...prev.shoppingList,
        {
          id: createId('shop'),
          name,
          quantity: 0,
          unit: 'un',
          checked: false,
          sourceRecipes: [],
        },
      ],
    }));
  };

  const handleDeleteShoppingItem = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((i) => i.id !== itemId),
    }));
  };

  const handleClearCheckedShopping = () => {
    setState((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((i) => !i.checked),
    }));
  };

  const handleClearAllShopping = () => {
    setState((prev) => ({ ...prev, shoppingList: [] }));
  };

  // Savings & Vision handlers
  const handleUpdateSavings = (savings: SavingsGoal) => {
    setState((prev) => ({ ...prev, savings }));
  };

  const handleAddSavingsDeposit = (amount: number) => {
    setState((prev) => ({
      ...prev,
      savings: {
        ...prev.savings,
        savedAmount: Math.round((prev.savings.savedAmount + amount) * 100) / 100,
      },
    }));
  };

  const handleSaveVisionItem = (item: VisionBoardItem) => {
    setState((prev) => {
      const exists = prev.visionBoard.some((v) => v.id === item.id);
      return {
        ...prev,
        visionBoard: exists
          ? prev.visionBoard.map((v) => (v.id === item.id ? item : v))
          : [item, ...prev.visionBoard],
      };
    });
  };

  const handleDeleteVisionItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      visionBoard: prev.visionBoard.filter((v) => v.id !== id),
    }));
  };

  const handleNavigateTab = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Main Content Container: Mobile-first comfortable margins, expands gracefully on desktop */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'hoje' && (
              <TodayTab
                state={state}
                today={today}
                onToggleHabit={handleToggleHabit}
                onSaveHabit={handleSaveHabit}
                onDeleteHabit={handleDeleteHabit}
                onToggleActivityToday={handleToggleActivityDate}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {activeTab === 'estudos' && (
              <StudiesBooksTab
                state={state}
                today={today}
                onUpdateStudyGoal={handleUpdateStudyGoal}
                onQuickLogStudyGoal={handleQuickLogStudyGoal}
                onUndoLatestStudyGoalThisWeek={handleUndoLatestStudyGoalThisWeek}
                onAddStudySubject={handleAddStudySubject}
                onSaveStudy={handleSaveStudy}
                onCycleStudyStatus={handleCycleStudyStatus}
                onDeleteStudy={handleDeleteStudy}
                onSaveBook={handleSaveBook}
                onDeleteBook={handleDeleteBook}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {activeTab === 'marmitas' && (
              <MealsTab
                state={state}
                onAdjustFreezerItem={handleAdjustFreezerItem}
                onAddFreezerItem={handleAddFreezerItem}
                onDeleteFreezerItem={handleDeleteFreezerItem}
                onSaveRecipe={handleSaveRecipe}
                onDeleteRecipe={handleDeleteRecipe}
                onSetMealPlanQuantity={handleSetMealPlanQuantity}
                onGenerateShoppingList={handleGenerateShoppingList}
                onToggleShoppingItem={handleToggleShoppingItem}
                onAddManualShoppingItem={handleAddManualShoppingItem}
                onDeleteShoppingItem={handleDeleteShoppingItem}
                onClearCheckedShopping={handleClearCheckedShopping}
                onClearAllShopping={handleClearAllShopping}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {activeTab === 'visao' && (
              <VisionTab
                state={state}
                today={today}
                onUpdateSavings={handleUpdateSavings}
                onAddSavingsDeposit={handleAddSavingsDeposit}
                onSaveVisionItem={handleSaveVisionItem}
                onDeleteVisionItem={handleDeleteVisionItem}
                onToggleActivityDate={handleToggleActivityDate}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Fixed Bottom Navigation Bar (4 Tabs, thumb-ergonomic >= 44px targets, <= 15% sticky height) */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#FAF8F4]/92 dark:bg-[#1E1F1D]/92 backdrop-blur-md border-t border-[#E4DDD2] dark:border-[#2F312D] pb-safe"
      >
        <div className="max-w-xl mx-auto grid grid-cols-4 h-16 px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigateTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                  active
                    ? 'text-[#B85D43] dark:text-[#DC846A]'
                    : 'text-[#766F66] hover:text-[#262422] dark:text-[#969086] dark:hover:text-[#EDE8DF]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#B85D43] dark:bg-[#DC846A]"
                  />
                )}
                <Icon className="w-[21px] h-[21px]" />
                <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Discreet Settings & JSON Backup Drawer */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        state={state}
        onChangeTheme={(theme) => setState((prev) => ({ ...prev, theme }))}
        onImportState={(imported) => setState(imported)}
        onResetToSample={() => setState(createInitialPlannerState())}
      />
    </div>
  );
}
