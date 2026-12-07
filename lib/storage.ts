import {
  ActivityKey,
  FreezerItem,
  Habit,
  HabitPeriod,
  HabitSchedule,
  IngredientUnit,
  PlannerState,
  Recipe,
  ShoppingListItem,
  StudyFormat,
  StudyGoalLog,
  StudyItem,
  StudyStatus,
} from './types';

export const STORAGE_KEY = 'caderno_planner_v1';

export function resolveAssetUrl(url?: string): string {
  if (!url) return '';
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
  if (basePath && url.startsWith('/images/')) {
    return `${basePath}${url}`;
  }
  return url;
}

export const DEFAULT_STUDY_SUBJECTS = [
  'Tecnologias',
  'Estudos da Linguagem',
  'Educação',
  'Circo',
] as const;

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const WEEKDAY_LONG = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

export const HABIT_PERIOD_LABELS: Record<HabitPeriod, string> = {
  manha: 'Manhã',
  tarde: 'Tarde',
  noite: 'Noite',
  livre: 'Outros',
};

export const HABIT_PERIOD_ORDER: HabitPeriod[] = ['manha', 'tarde', 'noite', 'livre'];

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateKey(daysOffset: number, baseDate: Date = new Date()): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + daysOffset);
  return toLocalDateKey(d);
}

export function formatHeaderDatePtBr(date: Date = new Date()): {
  weekday: string;
  dayAndMonth: string;
  year: string;
} {
  const weekdayRaw = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(date);
  const weekday = weekdayRaw.charAt(0).toUpperCase() + weekdayRaw.slice(1);
  const day = date.getDate();
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(date);
  return {
    weekday,
    dayAndMonth: `${day} de ${month}`,
    year: String(date.getFullYear()),
  };
}

export function formatShortDatePtBr(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
    .format(d)
    .replace('.', '');
}

export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function formatQuantity(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return Number(value.toFixed(1)).toLocaleString('pt-BR');
}

/** Returns Monday 00:00 and Sunday 23:59 date keys for the week containing `refDate` */
export function getWeekBoundsKeys(refDate: Date = new Date()): { start: string; end: string } {
  const day = refDate.getDay(); // 0 Sun .. 6 Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return {
    start: toLocalDateKey(monday),
    end: toLocalDateKey(sunday),
  };
}

/** Returns the 7 dates (Mon..Sun) of the week containing `refDate` */
export function getCurrentWeekDays(refDate: Date = new Date()): {
  dateKey: string;
  weekdayIndex: number;
  letter: string;
  shortLabel: string;
  isToday: boolean;
  isFuture: boolean;
}[] {
  const day = refDate.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate() + diffToMonday
  );
  const todayKey = toLocalDateKey(refDate);
  const letters = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const key = toLocalDateKey(cur);
    const wd = cur.getDay();
    return {
      dateKey: key,
      weekdayIndex: wd,
      letter: letters[wd],
      shortLabel: WEEKDAY_SHORT[wd],
      isToday: key === todayKey,
      isFuture: key > todayKey,
    };
  });
}

/**
 * Returns all YYYY-MM-DD keys in the current week when a habit was completed.
 */
export function getHabitWeekCompletionDates(
  habitId: string,
  completions: Record<string, string[]>,
  refDate: Date = new Date()
): string[] {
  const { start, end } = getWeekBoundsKeys(refDate);
  return Object.keys(completions)
    .filter((dateKey) => dateKey >= start && dateKey <= end && completions[dateKey]?.includes(habitId))
    .sort();
}

export function getHabitWeekCompletionDate(
  habitId: string,
  completions: Record<string, string[]>,
  refDate: Date = new Date()
): string | null {
  const matching = getHabitWeekCompletionDates(habitId, completions, refDate);
  return matching.length > 0 ? matching[matching.length - 1] : null;
}

export interface HabitConsistencyStat {
  habit: Habit;
  recentDone: number;
  recentTarget: number;
  recentPercent: number;
  monthDone: number;
  monthTarget: number;
  unitLabel: string;
}

export function computeHabitConsistencyStats(
  habits: Habit[],
  completions: Record<string, string[]>,
  today: Date = new Date()
): HabitConsistencyStat[] {
  const year = today.getFullYear();
  const month = today.getMonth();
  const dayOfMonth = today.getDate();

  return habits.map((habit) => {
    if (habit.schedule === 'daily') {
      let last7Done = 0;
      for (let offset = 0; offset < 7; offset++) {
        const key = getOffsetDateKey(-offset, today);
        if (completions[key]?.includes(habit.id)) last7Done += 1;
      }

      let monthDone = 0;
      for (let d = 1; d <= dayOfMonth; d++) {
        const key = toLocalDateKey(new Date(year, month, d));
        if (completions[key]?.includes(habit.id)) monthDone += 1;
      }

      return {
        habit,
        recentDone: last7Done,
        recentTarget: 7,
        recentPercent: Math.round((last7Done / 7) * 100),
        monthDone,
        monthTarget: dayOfMonth,
        unitLabel: 'dias (7d)',
      };
    }

    if (habit.schedule === 'weekly-any') {
      const targetPerWeek = Math.max(1, habit.weeklyTarget || 1);
      let last4WeeksCount = 0;
      for (let w = 0; w < 4; w++) {
        const ref = new Date(year, month, dayOfMonth - w * 7);
        const doneInWeek = getHabitWeekCompletionDates(habit.id, completions, ref).length;
        last4WeeksCount += Math.min(targetPerWeek, doneInWeek);
      }

      const monthWeekStarts = new Set<string>();
      let monthDoneCount = 0;
      for (let d = 1; d <= dayOfMonth; d++) {
        const cur = new Date(year, month, d);
        monthWeekStarts.add(getWeekBoundsKeys(cur).start);
        const key = toLocalDateKey(cur);
        if (completions[key]?.includes(habit.id)) {
          monthDoneCount += 1;
        }
      }

      const recentTarget = targetPerWeek * 4;
      const monthTarget = Math.max(1, monthWeekStarts.size) * targetPerWeek;

      return {
        habit,
        recentDone: last4WeeksCount,
        recentTarget,
        recentPercent: Math.min(100, Math.round((last4WeeksCount / recentTarget) * 100)),
        monthDone: monthDoneCount,
        monthTarget,
        unitLabel: targetPerWeek === 1 ? 'semanas (4 sem)' : 'vezes (4 sem)',
      };
    }

    // Fixed weekdays
    let last28Target = 0;
    let last28Done = 0;
    for (let offset = 0; offset < 28; offset++) {
      const cur = new Date(year, month, dayOfMonth - offset);
      if (habit.weekdays.includes(cur.getDay())) {
        last28Target += 1;
        if (completions[toLocalDateKey(cur)]?.includes(habit.id)) {
          last28Done += 1;
        }
      }
    }

    let monthTarget = 0;
    let monthDone = 0;
    for (let d = 1; d <= dayOfMonth; d++) {
      const cur = new Date(year, month, d);
      if (habit.weekdays.includes(cur.getDay())) {
        monthTarget += 1;
        if (completions[toLocalDateKey(cur)]?.includes(habit.id)) {
          monthDone += 1;
        }
      }
    }

    const safeTarget = Math.max(1, last28Target);
    return {
      habit,
      recentDone: last28Done,
      recentTarget: safeTarget,
      recentPercent: Math.min(100, Math.round((last28Done / safeTarget) * 100)),
      monthDone,
      monthTarget: Math.max(1, monthTarget),
      unitLabel: 'vezes (4 sem)',
    };
  });
}

export function countActivityInWeek(dates: string[], refDate: Date = new Date()): number {
  const { start, end } = getWeekBoundsKeys(refDate);
  return dates.filter((d) => d >= start && d <= end).length;
}

export function countActivityInMonth(dates: string[], refDate: Date = new Date()): number {
  const prefix = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}-`;
  return dates.filter((d) => d.startsWith(prefix)).length;
}

export function countActivityInYear(dates: string[], refDate: Date = new Date()): number {
  const prefix = `${refDate.getFullYear()}-`;
  return dates.filter((d) => d.startsWith(prefix)).length;
}

export function countStudyLogsInWeek(logs: StudyGoalLog[], refDate: Date = new Date()): number {
  const { start, end } = getWeekBoundsKeys(refDate);
  return logs.filter((l) => l.date >= start && l.date <= end).length;
}

export function countStudyLogsInMonth(logs: StudyGoalLog[], refDate: Date = new Date()): number {
  const prefix = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}-`;
  return logs.filter((l) => l.date.startsWith(prefix)).length;
}

export function countStudyLogsInYear(logs: StudyGoalLog[], refDate: Date = new Date()): number {
  const prefix = `${refDate.getFullYear()}-`;
  return logs.filter((l) => l.date.startsWith(prefix)).length;
}

export function getTotalFreezerCount(items: FreezerItem[]): number {
  return items.reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function compressImageToBase64(
  file: File,
  maxWidth = 640,
  quality = 0.74
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function buildAggregatedShoppingList(
  recipes: Recipe[],
  quantities: Record<string, number>
): ShoppingListItem[] {
  interface Accumulator {
    displayName: string;
    baseQty: number;
    unitKind: 'mass' | 'volume' | 'other';
    unit: IngredientUnit;
    sourceRecipes: Set<string>;
  }

  const map = new Map<string, Accumulator>();

  for (const recipe of recipes) {
    const targetPortions = quantities[recipe.id] || 0;
    if (targetPortions <= 0) continue;
    const multiplier = targetPortions / Math.max(1, recipe.baseServings || 1);

    for (const ing of recipe.ingredients) {
      const trimmed = ing.name.trim();
      if (!trimmed || ing.quantity <= 0) continue;

      const normalizedName = trimmed
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      let unitKind: 'mass' | 'volume' | 'other' = 'other';
      let convertedQty = ing.quantity * multiplier;
      let groupKey = `${normalizedName}::${ing.unit}`;

      if (ing.unit === 'g' || ing.unit === 'kg') {
        unitKind = 'mass';
        convertedQty = ing.unit === 'kg' ? convertedQty * 1000 : convertedQty;
        groupKey = `${normalizedName}::mass`;
      } else if (ing.unit === 'ml' || ing.unit === 'L') {
        unitKind = 'volume';
        convertedQty = ing.unit === 'L' ? convertedQty * 1000 : convertedQty;
        groupKey = `${normalizedName}::volume`;
      }

      const existing = map.get(groupKey);
      if (existing) {
        existing.baseQty += convertedQty;
        existing.sourceRecipes.add(recipe.name);
      } else {
        map.set(groupKey, {
          displayName: trimmed,
          baseQty: convertedQty,
          unitKind,
          unit: ing.unit,
          sourceRecipes: new Set([recipe.name]),
        });
      }
    }
  }

  const result: ShoppingListItem[] = [];
  for (const [, entry] of map.entries()) {
    let finalQty = entry.baseQty;
    let finalUnit: IngredientUnit = entry.unit;

    if (entry.unitKind === 'mass') {
      if (finalQty >= 1000) {
        finalQty = finalQty / 1000;
        finalUnit = 'kg';
      } else {
        finalUnit = 'g';
      }
    } else if (entry.unitKind === 'volume') {
      if (finalQty >= 1000) {
        finalQty = finalQty / 1000;
        finalUnit = 'L';
      } else {
        finalUnit = 'ml';
      }
    }

    result.push({
      id: createId('shop'),
      name: entry.displayName,
      quantity: Math.round(finalQty * 100) / 100,
      unit: finalUnit,
      checked: false,
      sourceRecipes: Array.from(entry.sourceRecipes),
    });
  }

  return result.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function createInitialPlannerState(now: Date = new Date()): PlannerState {
  const y = now.getFullYear();
  const m = now.getMonth();

  const makeSafePastDate = (monthsAgo: number, dayOfMonth: number): string | null => {
    const candidate = new Date(y, m - monthsAgo, dayOfMonth);
    if (candidate.getFullYear() !== y || candidate > now) return null;
    return toLocalDateKey(candidate);
  };

  const uniqueValid = (dates: (string | null)[]): string[] =>
    Array.from(new Set(dates.filter((d): d is string => Boolean(d)))).sort();

  const circoDates = uniqueValid([
    getOffsetDateKey(-2, now),
    makeSafePastDate(0, 2),
    makeSafePastDate(1, 5),
    makeSafePastDate(1, 12),
    makeSafePastDate(1, 19),
    makeSafePastDate(1, 26),
    makeSafePastDate(2, 4),
    makeSafePastDate(2, 11),
    makeSafePastDate(2, 18),
    makeSafePastDate(3, 8),
    makeSafePastDate(3, 15),
  ]);

  const academiaDates = uniqueValid([
    getOffsetDateKey(-1, now),
    getOffsetDateKey(-3, now),
    makeSafePastDate(0, 1),
    makeSafePastDate(1, 3),
    makeSafePastDate(1, 6),
    makeSafePastDate(1, 10),
    makeSafePastDate(1, 14),
    makeSafePastDate(1, 20),
    makeSafePastDate(1, 24),
    makeSafePastDate(2, 5),
    makeSafePastDate(2, 9),
    makeSafePastDate(2, 16),
    makeSafePastDate(2, 22),
    makeSafePastDate(3, 4),
    makeSafePastDate(3, 11),
    makeSafePastDate(3, 19),
  ]);

  const iogaDates = uniqueValid([
    makeSafePastDate(0, 3),
    makeSafePastDate(1, 7),
    makeSafePastDate(1, 14),
    makeSafePastDate(1, 21),
    makeSafePastDate(2, 6),
    makeSafePastDate(2, 13),
    makeSafePastDate(3, 10),
  ]);

  const pilatesDates = uniqueValid([
    makeSafePastDate(1, 8),
    makeSafePastDate(1, 15),
    makeSafePastDate(1, 22),
    makeSafePastDate(2, 10),
    makeSafePastDate(2, 24),
  ]);

  const activityLogs: Record<ActivityKey, string[]> = {
    circo: circoDates,
    academia: academiaDates,
    ioga: iogaDates,
    pilates: pilatesDates,
  };

  const todayKey = toLocalDateKey(now);

  const habitCompletions: Record<string, string[]> = {
    [todayKey]: ['hab_sup_m'],
    [getOffsetDateKey(-1, now)]: ['hab_sup_m', 'hab_sup_t', 'hab_agua', 'hab_bancada'],
    [getOffsetDateKey(-2, now)]: ['hab_sup_m', 'hab_sup_t', 'hab_agua'],
    [getOffsetDateKey(-3, now)]: ['hab_sup_m', 'hab_agua', 'hab_bancada'],
    [getOffsetDateKey(-4, now)]: ['hab_sup_m', 'hab_sup_t', 'hab_agua', 'hab_bancada'],
    [getOffsetDateKey(-5, now)]: ['hab_sup_m', 'hab_sup_t', 'hab_bancada'],
    [getOffsetDateKey(-6, now)]: ['hab_sup_m', 'hab_agua', 'hab_bancada'],
    [getOffsetDateKey(-9, now)]: ['hab_aspirar', 'hab_plantas'],
    [getOffsetDateKey(-16, now)]: ['hab_aspirar', 'hab_plantas', 'hab_roupa_cama'],
    [getOffsetDateKey(-23, now)]: ['hab_aspirar', 'hab_roupa_cama'],
  };

  const studyLogDates = uniqueValid([
    makeSafePastDate(0, 2),
    makeSafePastDate(0, 5),
    makeSafePastDate(1, 4),
    makeSafePastDate(1, 11),
    makeSafePastDate(1, 18),
    makeSafePastDate(1, 25),
    makeSafePastDate(2, 8),
    makeSafePastDate(2, 20),
  ]);

  const studyGoalLogs: StudyGoalLog[] = studyLogDates.map((date, idx) => ({
    id: `slog_${idx + 1}`,
    date,
    studyId: idx === 0 ? 'stu_4' : undefined,
  }));

  return {
    version: 3,
    theme: 'light',
    habits: [
      {
        id: 'hab_sup_m',
        title: 'Suplementos da manhã',
        category: 'Autocuidado',
        period: 'manha',
        schedule: 'daily',
        weekdays: [],
      },
      {
        id: 'hab_sup_t',
        title: 'Suplementos da tarde',
        category: 'Autocuidado',
        period: 'tarde',
        schedule: 'daily',
        weekdays: [],
      },
      {
        id: 'hab_agua',
        title: 'Hidratação (2L de água)',
        category: 'Autocuidado',
        period: 'livre',
        schedule: 'daily',
        weekdays: [],
      },
      {
        id: 'hab_bancada',
        title: 'Organizar a bancada da cozinha',
        category: 'Casa',
        period: 'noite',
        schedule: 'daily',
        weekdays: [],
      },
      {
        id: 'hab_aspirar',
        title: 'Aspirar o chão da casa',
        category: 'Casa',
        period: 'livre',
        schedule: 'weekly-any',
        weeklyTarget: 1,
        weekdays: [],
      },
      {
        id: 'hab_plantas',
        title: 'Regar as plantas e revisar folhas',
        category: 'Casa',
        period: 'manha',
        schedule: 'weekly-any',
        weeklyTarget: 2,
        weekdays: [],
      },
      {
        id: 'hab_roupa_cama',
        title: 'Trocar roupa de cama',
        category: 'Casa',
        period: 'livre',
        schedule: 'weekly-any',
        weeklyTarget: 1,
        weekdays: [],
      },
    ],
    habitCompletions,
    activityLogs,
    studySubjects: [...DEFAULT_STUDY_SUBJECTS],
    studyGoal: {
      weeklyTarget: 2,
      label: 'fichamentos',
    },
    studyGoalLogs,
    studies: [
      {
        id: 'stu_1',
        title: 'Semiótica da IA',
        author: 'Lucia Santaella & Kalynka Cruz',
        subject: 'Estudos da Linguagem',
        format: 'Livro',
        status: 'em-andamento',
        notes:
          'Cap. 1–2: discutir como sistemas generativos reorganizam a produção de signos e o conceito de autoria.',
      },
      {
        id: 'stu_2',
        title: 'Letramentos digitais e práticas críticas em sala de aula',
        author: 'Roxane Rojo',
        subject: 'Educação',
        format: 'Artigo',
        status: 'nao-iniciada',
        notes: '',
      },
      {
        id: 'stu_3',
        title: 'Inteligência Artificial, cultura algorítmica e epistemologia',
        author: 'PUC-SP · Ciclo de Seminários',
        subject: 'Tecnologias',
        format: 'Curso',
        status: 'nao-iniciada',
        notes: '',
      },
      {
        id: 'stu_4',
        title: 'Poéticas do risco e dramaturgia do corpo no circo contemporâneo',
        author: 'Marco Antonio Coelho Bortoleto',
        subject: 'Circo',
        format: 'Podcast',
        status: 'concluido',
        notes:
          'Ótima articulação entre técnica corporal, criação artística e pesquisa qualitativa na universidade.',
        countedInGoal: true,
        completedAt: makeSafePastDate(0, 2) || todayKey,
      },
    ],
    books: [
      {
        id: 'book_1',
        title: 'A Poética do Espaço',
        author: 'Gaston Bachelard',
        coverUrl: '/images/book_cover_terra.jpg',
        status: 'quero-ler',
        takeaways: '',
      },
      {
        id: 'book_2',
        title: 'Torto Arado',
        author: 'Itamar Vieira Junior',
        coverUrl: '/images/book_cover_movimento.jpg',
        status: 'lido',
        takeaways:
          'Ritmo de oralidade envolvente, memória da terra e força silenciosa entre as irmãs Bibiana e Belonísia.',
        finishedAt: makeSafePastDate(1, 18) || todayKey,
      },
      {
        id: 'book_3',
        title: 'A Paixão Segundo G.H.',
        author: 'Clarice Lispector',
        status: 'quero-ler',
        takeaways: '',
      },
    ],
    freezerItems: [
      {
        id: 'frz_1',
        name: 'Frango ao curry com arroz integral',
        quantity: 3,
        recipeId: 'rec_curry',
      },
      {
        id: 'frz_2',
        name: 'Escondidinho de batata-doce com carne desfiada',
        quantity: 3,
        recipeId: 'rec_escondidinho',
      },
      {
        id: 'frz_3',
        name: 'Lentilha cremosa com legumes assados',
        quantity: 2,
        recipeId: 'rec_lentilha',
      },
    ],
    recipes: [
      {
        id: 'rec_curry',
        name: 'Frango ao curry com arroz integral',
        baseServings: 1,
        ingredients: [
          { id: 'i1', name: 'Peito de frango em cubos', quantity: 140, unit: 'g' },
          { id: 'i2', name: 'Arroz integral cozido', quantity: 110, unit: 'g' },
          { id: 'i3', name: 'Leite de coco', quantity: 60, unit: 'ml' },
          { id: 'i4', name: 'Cenoura em rodelas', quantity: 50, unit: 'g' },
          { id: 'i5', name: 'Cebola picada', quantity: 30, unit: 'g' },
        ],
      },
      {
        id: 'rec_escondidinho',
        name: 'Escondidinho de batata-doce com carne desfiada',
        baseServings: 1,
        ingredients: [
          { id: 'i6', name: 'Patinho desfiado', quantity: 130, unit: 'g' },
          { id: 'i7', name: 'Batata-doce cozida', quantity: 150, unit: 'g' },
          { id: 'i8', name: 'Molho de tomate natural', quantity: 50, unit: 'ml' },
          { id: 'i9', name: 'Cebola picada', quantity: 30, unit: 'g' },
        ],
      },
      {
        id: 'rec_lentilha',
        name: 'Lentilha cremosa com legumes assados',
        baseServings: 1,
        ingredients: [
          { id: 'i10', name: 'Lentilha crua', quantity: 70, unit: 'g' },
          { id: 'i11', name: 'Abóbora cabotiá', quantity: 100, unit: 'g' },
          { id: 'i12', name: 'Cenoura em rodelas', quantity: 50, unit: 'g' },
          { id: 'i13', name: 'Azeite de oliva', quantity: 10, unit: 'ml' },
        ],
      },
    ],
    mealPlanQuantities: {
      rec_curry: 5,
      rec_escondidinho: 5,
    },
    shoppingList: [],
    savings: {
      title: 'Reserva Ano de Estudos / Férias-Prêmio',
      targetAmount: 45000,
      savedAmount: 19400,
    },
    visionBoard: [
      {
        id: 'vis_1',
        imageUrl: '/images/vision_doutorado.jpg',
        caption: 'Doutorado 2028 — tempo inteiro para pesquisa e escrita tranquila',
        category: 'Doutorado',
      },
      {
        id: 'vis_2',
        imageUrl: '/images/vision_circo.jpg',
        caption: 'Circo — presença, força e fluidez nos aéreos',
        category: 'Circo',
      },
      {
        id: 'vis_3',
        imageUrl: '/images/vision_viagens.jpg',
        caption: 'Férias-prêmio devagar, à beira-mar e sem pressa',
        category: 'Viagens',
      },
      {
        id: 'vis_4',
        imageUrl: '/images/vision_casa.jpg',
        caption: 'Casa luminosa, silenciosa e cheia de verde',
        category: 'Casa',
      },
    ],
  };
}

function inferPeriodFromLegacy(rawHabit: Record<string, unknown>): HabitPeriod {
  const period = rawHabit.period;
  if (period === 'manha' || period === 'tarde' || period === 'noite' || period === 'livre') {
    return period;
  }
  const timeHint = typeof rawHabit.timeHint === 'string' ? rawHabit.timeHint : '';
  const hour = parseInt(timeHint.split(':')[0] || '', 10);
  if (!Number.isNaN(hour)) {
    if (hour < 12) return 'manha';
    if (hour < 18) return 'tarde';
    return 'noite';
  }
  const title = typeof rawHabit.title === 'string' ? rawHabit.title.toLowerCase() : '';
  if (title.includes('manhã') || title.includes('manha')) return 'manha';
  if (title.includes('tarde')) return 'tarde';
  if (title.includes('noite')) return 'noite';
  return 'livre';
}

function normalizeHabit(raw: unknown): Habit | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.title !== 'string') return null;
  const schedule: HabitSchedule =
    obj.schedule === 'daily' || obj.schedule === 'weekly-any' || obj.schedule === 'weekdays'
      ? obj.schedule
      : 'daily';
  const category =
    obj.category === 'Autocuidado' || obj.category === 'Casa' || obj.category === 'Rotina'
      ? obj.category
      : 'Rotina';
  const rawTarget = Number(obj.weeklyTarget);
  return {
    id: typeof obj.id === 'string' ? obj.id : createId('hab'),
    title: obj.title,
    category,
    period: inferPeriodFromLegacy(obj),
    schedule,
    weeklyTarget:
      schedule === 'weekly-any'
        ? Number.isFinite(rawTarget) && rawTarget >= 1
          ? Math.min(7, Math.round(rawTarget))
          : 1
        : undefined,
    weekdays: Array.isArray(obj.weekdays)
      ? obj.weekdays.filter((d): d is number => typeof d === 'number')
      : [],
  };
}

function normalizeStudyFormat(rawFormat: unknown, legacyCategory?: unknown): StudyFormat {
  if (
    rawFormat === 'Livro' ||
    rawFormat === 'Artigo' ||
    rawFormat === 'Curso' ||
    rawFormat === 'Podcast'
  ) {
    return rawFormat;
  }
  if (legacyCategory === 'Podcast' || legacyCategory === 'Podcast / Aula') return 'Podcast';
  if (legacyCategory === 'Fichamento' || legacyCategory === 'Leitura Teórica') return 'Artigo';
  return 'Livro';
}

function normalizeStudyStatus(rawStatus: unknown, legacyCompleted?: unknown): StudyStatus {
  if (
    rawStatus === 'nao-iniciada' ||
    rawStatus === 'em-andamento' ||
    rawStatus === 'concluido'
  ) {
    return rawStatus;
  }
  return legacyCompleted ? 'concluido' : 'nao-iniciada';
}

function normalizeStudy(raw: unknown): StudyItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.title !== 'string') return null;

  // Detect v3 study object vs legacy v1/v2 study object
  const hasV3Fields = typeof obj.subject === 'string' && typeof obj.status === 'string';
  if (hasV3Fields) {
    return {
      id: typeof obj.id === 'string' ? obj.id : createId('stu'),
      title: obj.title,
      author: typeof obj.author === 'string' ? obj.author : '',
      subject: obj.subject as string,
      format: normalizeStudyFormat(obj.format),
      status: normalizeStudyStatus(obj.status),
      notes: typeof obj.notes === 'string' ? obj.notes : '',
      countedInGoal: Boolean(obj.countedInGoal),
      completedAt: typeof obj.completedAt === 'string' ? obj.completedAt : undefined,
    };
  }

  // Migrate custom legacy study items gently into v3 shape
  const legacyCat = typeof obj.category === 'string' ? obj.category : '';
  const mappedSubject =
    legacyCat === 'Formação Circense'
      ? 'Circo'
      : legacyCat === 'Metodologia' || legacyCat === 'Anteprojeto'
      ? 'Educação'
      : 'Estudos da Linguagem';

  return {
    id: typeof obj.id === 'string' ? obj.id : createId('stu'),
    title: obj.title,
    author: typeof obj.author === 'string' ? obj.author : '',
    subject: mappedSubject,
    format: normalizeStudyFormat(obj.format, legacyCat),
    status: normalizeStudyStatus(obj.status, obj.completed),
    notes: typeof obj.notes === 'string' ? obj.notes : '',
    countedInGoal: Boolean(obj.completed),
  };
}

function normalizeFreezerItems(
  parsed: Record<string, unknown>,
  fallback: PlannerState
): FreezerItem[] {
  if (Array.isArray(parsed.freezerItems)) {
    return parsed.freezerItems
      .filter((item): item is FreezerItem =>
        Boolean(item && typeof item === 'object' && typeof (item as FreezerItem).name === 'string')
      )
      .map((item) => ({
        id: typeof item.id === 'string' ? item.id : createId('frz'),
        name: item.name,
        quantity: Math.max(0, Number(item.quantity) || 0),
        recipeId: typeof item.recipeId === 'string' ? item.recipeId : undefined,
      }));
  }
  if (typeof parsed.freezerCount === 'number' && parsed.freezerCount > 0) {
    if (parsed.freezerCount === 8) {
      return fallback.freezerItems;
    }
    return [
      {
        id: createId('frz'),
        name: 'Marmitas variadas',
        quantity: Math.max(0, Math.round(parsed.freezerCount)),
      },
    ];
  }
  return fallback.freezerItems;
}

export function loadPlannerState(): PlannerState {
  if (typeof window === 'undefined') return createInitialPlannerState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialPlannerState();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const fallback = createInitialPlannerState();
    const isLegacyVersion = Number(parsed.version || 1) < 3;

    const habits = Array.isArray(parsed.habits)
      ? parsed.habits.map(normalizeHabit).filter((h): h is Habit => Boolean(h))
      : fallback.habits;

    // If migrating from v1/v2 seed studies untouched, swap cleanly to rich v3 catalog seed; otherwise migrate user studies
    let studies: StudyItem[] = fallback.studies;
    if (Array.isArray(parsed.studies)) {
      const legacySeedIds = new Set(['stu_1', 'stu_2', 'stu_3', 'stu_4']);
      const allAreLegacySeeds =
        isLegacyVersion &&
        parsed.studies.length > 0 &&
        parsed.studies.every(
          (s) =>
            s &&
            typeof s === 'object' &&
            typeof (s as Record<string, unknown>).id === 'string' &&
            legacySeedIds.has((s as Record<string, unknown>).id as string) &&
            typeof (s as Record<string, unknown>).subject !== 'string'
        );

      studies = allAreLegacySeeds
        ? fallback.studies
        : parsed.studies.map(normalizeStudy).filter((s): s is StudyItem => Boolean(s));
    }

    const studySubjects =
      Array.isArray(parsed.studySubjects) && parsed.studySubjects.length > 0
        ? parsed.studySubjects.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        : fallback.studySubjects;

    const rawGoal = (parsed.studyGoal || {}) as Partial<PlannerState['studyGoal']>;
    const studyGoal = {
      weeklyTarget:
        typeof rawGoal.weeklyTarget === 'number' && rawGoal.weeklyTarget >= 1
          ? Math.round(rawGoal.weeklyTarget)
          : fallback.studyGoal.weeklyTarget,
      label:
        typeof rawGoal.label === 'string' && rawGoal.label.trim().length > 0
          ? rawGoal.label.trim()
          : fallback.studyGoal.label,
    };

    const studyGoalLogs = Array.isArray(parsed.studyGoalLogs)
      ? (parsed.studyGoalLogs as StudyGoalLog[]).filter(
          (l) => l && typeof l.date === 'string' && typeof l.id === 'string'
        )
      : fallback.studyGoalLogs;

    const rawLogs = (parsed.activityLogs || {}) as Partial<Record<ActivityKey, string[]>>;
    const rawSavings = (parsed.savings || {}) as Partial<PlannerState['savings']>;

    return {
      ...fallback,
      version: 3,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      habits,
      habitCompletions:
        parsed.habitCompletions && typeof parsed.habitCompletions === 'object'
          ? (parsed.habitCompletions as Record<string, string[]>)
          : fallback.habitCompletions,
      activityLogs: {
        circo: Array.isArray(rawLogs.circo) ? rawLogs.circo : fallback.activityLogs.circo,
        academia: Array.isArray(rawLogs.academia) ? rawLogs.academia : fallback.activityLogs.academia,
        ioga: Array.isArray(rawLogs.ioga) ? rawLogs.ioga : fallback.activityLogs.ioga,
        pilates: Array.isArray(rawLogs.pilates) ? rawLogs.pilates : fallback.activityLogs.pilates,
      },
      studySubjects,
      studyGoal,
      studyGoalLogs,
      studies,
      books: Array.isArray(parsed.books) ? (parsed.books as PlannerState['books']) : fallback.books,
      freezerItems: normalizeFreezerItems(parsed, fallback),
      recipes: Array.isArray(parsed.recipes)
        ? (parsed.recipes as PlannerState['recipes'])
        : fallback.recipes,
      mealPlanQuantities:
        parsed.mealPlanQuantities && typeof parsed.mealPlanQuantities === 'object'
          ? (parsed.mealPlanQuantities as Record<string, number>)
          : fallback.mealPlanQuantities,
      shoppingList: Array.isArray(parsed.shoppingList)
        ? (parsed.shoppingList as ShoppingListItem[])
        : [],
      savings: {
        title: typeof rawSavings.title === 'string' ? rawSavings.title : fallback.savings.title,
        targetAmount:
          typeof rawSavings.targetAmount === 'number'
            ? rawSavings.targetAmount
            : fallback.savings.targetAmount,
        savedAmount:
          typeof rawSavings.savedAmount === 'number'
            ? rawSavings.savedAmount
            : fallback.savings.savedAmount,
      },
      visionBoard: Array.isArray(parsed.visionBoard)
        ? (parsed.visionBoard as PlannerState['visionBoard'])
        : fallback.visionBoard,
    };
  } catch {
    return createInitialPlannerState();
  }
}

export function savePlannerState(state: PlannerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded or restricted; fail gracefully without crashing UI
  }
}

export function validateImportedBackup(data: unknown): PlannerState | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  if (
    !Array.isArray(obj.habits) ||
    !Array.isArray(obj.studies) ||
    !Array.isArray(obj.books) ||
    !Array.isArray(obj.recipes) ||
    !Array.isArray(obj.visionBoard) ||
    !obj.savings ||
    typeof obj.savings !== 'object'
  ) {
    return null;
  }
  const fallback = createInitialPlannerState();
  const rawLogs = (obj.activityLogs || {}) as Partial<Record<ActivityKey, string[]>>;
  const rawSavings = obj.savings as Partial<PlannerState['savings']>;
  const rawGoal = (obj.studyGoal || {}) as Partial<PlannerState['studyGoal']>;

  return {
    ...fallback,
    version: 3,
    theme: obj.theme === 'dark' ? 'dark' : 'light',
    habits: obj.habits.map(normalizeHabit).filter((h): h is Habit => Boolean(h)),
    studySubjects:
      Array.isArray(obj.studySubjects) && obj.studySubjects.length > 0
        ? obj.studySubjects.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        : fallback.studySubjects,
    studyGoal: {
      weeklyTarget:
        typeof rawGoal.weeklyTarget === 'number' && rawGoal.weeklyTarget >= 1
          ? Math.round(rawGoal.weeklyTarget)
          : fallback.studyGoal.weeklyTarget,
      label:
        typeof rawGoal.label === 'string' && rawGoal.label.trim().length > 0
          ? rawGoal.label.trim()
          : fallback.studyGoal.label,
    },
    studyGoalLogs: Array.isArray(obj.studyGoalLogs)
      ? (obj.studyGoalLogs as StudyGoalLog[]).filter(
          (l) => l && typeof l.date === 'string' && typeof l.id === 'string'
        )
      : [],
    studies: obj.studies.map(normalizeStudy).filter((s): s is StudyItem => Boolean(s)),
    books: obj.books as PlannerState['books'],
    recipes: obj.recipes as PlannerState['recipes'],
    visionBoard: obj.visionBoard as PlannerState['visionBoard'],
    freezerItems: normalizeFreezerItems(obj, fallback),
    activityLogs: {
      circo: Array.isArray(rawLogs.circo) ? rawLogs.circo : [],
      academia: Array.isArray(rawLogs.academia) ? rawLogs.academia : [],
      ioga: Array.isArray(rawLogs.ioga) ? rawLogs.ioga : [],
      pilates: Array.isArray(rawLogs.pilates) ? rawLogs.pilates : [],
    },
    habitCompletions:
      obj.habitCompletions && typeof obj.habitCompletions === 'object'
        ? (obj.habitCompletions as Record<string, string[]>)
        : {},
    mealPlanQuantities:
      obj.mealPlanQuantities && typeof obj.mealPlanQuantities === 'object'
        ? (obj.mealPlanQuantities as Record<string, number>)
        : {},
    shoppingList: Array.isArray(obj.shoppingList)
      ? (obj.shoppingList as ShoppingListItem[])
      : [],
    savings: {
      title: typeof rawSavings.title === 'string' ? rawSavings.title : fallback.savings.title,
      targetAmount:
        typeof rawSavings.targetAmount === 'number'
          ? rawSavings.targetAmount
          : fallback.savings.targetAmount,
      savedAmount:
        typeof rawSavings.savedAmount === 'number'
          ? rawSavings.savedAmount
          : fallback.savings.savedAmount,
    },
  };
}
