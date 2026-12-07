export type TabId = 'hoje' | 'estudos' | 'marmitas' | 'visao';

export type HabitCategory = 'Autocuidado' | 'Casa' | 'Rotina';

export type HabitPeriod = 'manha' | 'tarde' | 'noite' | 'livre';

export type HabitSchedule = 'daily' | 'weekly-any' | 'weekdays';

export interface Habit {
  id: string;
  title: string;
  category: HabitCategory;
  period: HabitPeriod;
  schedule: HabitSchedule;
  /** Number of times per week when schedule === 'weekly-any' (default 1) */
  weeklyTarget?: number;
  /** 0 = Domingo, 1 = Segunda, ..., 6 = Sábado (used when schedule === 'weekdays') */
  weekdays: number[];
}

export type ActivityKey = 'circo' | 'academia' | 'ioga' | 'pilates';

export interface ActivityMeta {
  key: ActivityKey;
  label: string;
  weeklyGoal: number;
}

export const ACTIVITIES: ActivityMeta[] = [
  { key: 'circo', label: 'Circo', weeklyGoal: 2 },
  { key: 'academia', label: 'Academia', weeklyGoal: 4 },
  { key: 'ioga', label: 'Ioga', weeklyGoal: 1 },
  { key: 'pilates', label: 'Pilates', weeklyGoal: 1 },
];

export type StudyStatus = 'nao-iniciada' | 'em-andamento' | 'concluido';

export type StudyFormat = 'Livro' | 'Artigo' | 'Curso' | 'Podcast';

export interface StudyItem {
  id: string;
  title: string;
  author: string;
  subject: string;
  format: StudyFormat;
  status: StudyStatus;
  notes: string; // Fichamento / Anotações
  countedInGoal?: boolean; // Whether already logged into studyGoalLogs
  completedAt?: string; // YYYY-MM-DD
}

export interface StudyGoalConfig {
  weeklyTarget: number;
  label: string; // e.g. "fichamentos"
}

export interface StudyGoalLog {
  id: string;
  date: string; // YYYY-MM-DD
  studyId?: string;
}

export type BookStatus = 'quero-ler' | 'lido';

export interface Book {
  id: string;
  title: string;
  author: string;
  coverUrl?: string; // base64 data URL, local /images/... path, or external URL
  status: BookStatus;
  takeaways: string; // "O que ficou da leitura"
  finishedAt?: string; // YYYY-MM-DD
}

export type IngredientUnit = 'g' | 'kg' | 'ml' | 'L' | 'un' | 'colher' | 'xícara';

export interface RecipeIngredient {
  id: string;
  name: string;
  quantity: number;
  unit: IngredientUnit;
}

export interface Recipe {
  id: string;
  name: string;
  baseServings: number; // Default 1 portion, configurable
  ingredients: RecipeIngredient[];
}

export interface FreezerItem {
  id: string;
  name: string;
  quantity: number;
  recipeId?: string;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  quantity: number;
  unit: IngredientUnit;
  checked: boolean;
  sourceRecipes: string[];
}

export interface SavingsGoal {
  title: string;
  targetAmount: number;
  savedAmount: number;
}

export type VisionCategory = 'Doutorado' | 'Circo' | 'Viagens' | 'Casa';

export interface VisionBoardItem {
  id: string;
  imageUrl: string;
  caption: string;
  category: VisionCategory;
}

export interface PlannerState {
  version: number;
  theme: 'light' | 'dark';
  habits: Habit[];
  /** Map of YYYY-MM-DD -> array of completed habit IDs */
  habitCompletions: Record<string, string[]>;
  /** Map of ActivityKey -> sorted unique array of YYYY-MM-DD dates attended */
  activityLogs: Record<ActivityKey, string[]>;
  studySubjects: string[];
  studyGoal: StudyGoalConfig;
  studyGoalLogs: StudyGoalLog[];
  studies: StudyItem[];
  books: Book[];
  freezerItems: FreezerItem[];
  recipes: Recipe[];
  /** Map of recipeId -> desired meal portions for calculator */
  mealPlanQuantities: Record<string, number>;
  shoppingList: ShoppingListItem[];
  savings: SavingsGoal;
  visionBoard: VisionBoardItem[];
}
