'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Minus,
  Trash2,
  Pencil,
  Check,
  ShoppingBag,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Snowflake,
} from 'lucide-react';
import {
  FreezerItem,
  IngredientUnit,
  PlannerState,
  Recipe,
  RecipeIngredient,
  ShoppingListItem,
} from '@/lib/types';
import {
  buildAggregatedShoppingList,
  createId,
  formatQuantity,
  getTotalFreezerCount,
} from '@/lib/storage';
import ModalSheet from './ModalSheet';

interface MealsTabProps {
  state: PlannerState;
  onAdjustFreezerItem: (itemId: string, delta: number) => void;
  onAddFreezerItem: (name: string, quantity: number, recipeId?: string) => void;
  onDeleteFreezerItem: (itemId: string) => void;
  onSaveRecipe: (recipe: Recipe) => void;
  onDeleteRecipe: (recipeId: string) => void;
  onSetMealPlanQuantity: (recipeId: string, portions: number) => void;
  onGenerateShoppingList: (items: ShoppingListItem[]) => void;
  onToggleShoppingItem: (itemId: string) => void;
  onAddManualShoppingItem: (name: string) => void;
  onDeleteShoppingItem: (itemId: string) => void;
  onClearCheckedShopping: () => void;
  onClearAllShopping: () => void;
  onOpenSettings: () => void;
}

const UNITS: IngredientUnit[] = ['g', 'ml', 'un', 'kg', 'L', 'colher', 'xícara'];

export default function MealsTab({
  state,
  onAdjustFreezerItem,
  onAddFreezerItem,
  onDeleteFreezerItem,
  onSaveRecipe,
  onDeleteRecipe,
  onSetMealPlanQuantity,
  onGenerateShoppingList,
  onToggleShoppingItem,
  onAddManualShoppingItem,
  onDeleteShoppingItem,
  onClearCheckedShopping,
  onClearAllShopping,
  onOpenSettings,
}: MealsTabProps) {
  // Freezer add modal
  const [freezerModalOpen, setFreezerModalOpen] = useState(false);
  const [newFreezerName, setNewFreezerName] = useState('');
  const [newFreezerQty, setNewFreezerQty] = useState<number>(4);
  const [newFreezerRecipeId, setNewFreezerRecipeId] = useState<string | undefined>(undefined);
  const [stockedRecipeFlash, setStockedRecipeFlash] = useState<string | null>(null);

  // Recipe modal
  const [recipeModalOpen, setRecipeModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [recipeName, setRecipeName] = useState('');
  const [baseServings, setBaseServings] = useState<number>(1);
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);

  const [expandedRecipeIds, setExpandedRecipeIds] = useState<Record<string, boolean>>({});
  const [manualItemName, setManualItemName] = useState('');
  const [listGeneratedFlash, setListGeneratedFlash] = useState(false);

  const totalFreezer = useMemo(
    () => getTotalFreezerCount(state.freezerItems),
    [state.freezerItems]
  );

  const sortedFreezerItems: FreezerItem[] = useMemo(() => {
    return [...state.freezerItems].sort((a, b) => {
      if ((a.quantity > 0) !== (b.quantity > 0)) {
        return a.quantity > 0 ? -1 : 1;
      }
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [state.freezerItems]);

  const selectedSummary = useMemo(() => {
    let totalPortions = 0;
    let selectedRecipesCount = 0;
    for (const r of state.recipes) {
      const q = state.mealPlanQuantities[r.id] || 0;
      if (q > 0) {
        totalPortions += q;
        selectedRecipesCount += 1;
      }
    }
    return { totalPortions, selectedRecipesCount };
  }, [state.recipes, state.mealPlanQuantities]);

  const previewAggregated = useMemo(
    () => buildAggregatedShoppingList(state.recipes, state.mealPlanQuantities),
    [state.recipes, state.mealPlanQuantities]
  );

  const openFreezerModal = () => {
    setNewFreezerName('');
    setNewFreezerQty(4);
    setNewFreezerRecipeId(undefined);
    setFreezerModalOpen(true);
  };

  const handleSelectRecipeForFreezer = (recipe: Recipe) => {
    setNewFreezerName(recipe.name);
    setNewFreezerRecipeId(recipe.id);
  };

  const handleSubmitFreezerItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFreezerName.trim();
    if (!cleaned || newFreezerQty <= 0) return;
    onAddFreezerItem(cleaned, newFreezerQty, newFreezerRecipeId);
    setFreezerModalOpen(false);
  };

  const handleQuickStockFromRecipe = (recipe: Recipe, qty: number) => {
    if (qty <= 0) return;
    onAddFreezerItem(recipe.name, qty, recipe.id);
    setStockedRecipeFlash(recipe.id);
    window.setTimeout(() => setStockedRecipeFlash(null), 1800);
  };

  const openNewRecipe = () => {
    setEditingRecipe(null);
    setRecipeName('');
    setBaseServings(1);
    setIngredients([
      { id: createId('ing'), name: '', quantity: 100, unit: 'g' },
      { id: createId('ing'), name: '', quantity: 1, unit: 'un' },
    ]);
    setRecipeModalOpen(true);
  };

  const openEditRecipe = (recipe: Recipe) => {
    setEditingRecipe(recipe);
    setRecipeName(recipe.name);
    setBaseServings(recipe.baseServings || 1);
    setIngredients(recipe.ingredients.map((ing) => ({ ...ing })));
    setRecipeModalOpen(true);
  };

  const addIngredientRow = () => {
    setIngredients((prev) => [
      ...prev,
      { id: createId('ing'), name: '', quantity: 100, unit: 'g' },
    ]);
  };

  const updateIngredientRow = (
    id: string,
    patch: Partial<RecipeIngredient>
  ) => {
    setIngredients((prev) =>
      prev.map((ing) => (ing.id === id ? { ...ing, ...patch } : ing))
    );
  };

  const removeIngredientRow = (id: string) => {
    setIngredients((prev) => (prev.length > 1 ? prev.filter((i) => i.id !== id) : prev));
  };

  const handleSubmitRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = recipeName.trim();
    const validIngredients = ingredients
      .map((i) => ({ ...i, name: i.name.trim() }))
      .filter((i) => i.name.length > 0 && i.quantity > 0);
    if (!cleanedName || validIngredients.length === 0) return;

    onSaveRecipe({
      id: editingRecipe ? editingRecipe.id : createId('rec'),
      name: cleanedName,
      baseServings: Math.max(1, baseServings || 1),
      ingredients: validIngredients,
    });
    setRecipeModalOpen(false);
  };

  const handleGenerateList = () => {
    if (previewAggregated.length === 0) return;
    onGenerateShoppingList(previewAggregated);
    setListGeneratedFlash(true);
    window.setTimeout(() => setListGeneratedFlash(false), 2200);
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualItemName.trim();
    if (!cleaned) return;
    onAddManualShoppingItem(cleaned);
    setManualItemName('');
  };

  const sortedShoppingList = useMemo(
    () => [...state.shoppingList].sort((a, b) => Number(a.checked) - Number(b.checked)),
    [state.shoppingList]
  );

  const checkedCount = state.shoppingList.filter((i) => i.checked).length;

  return (
    <div className="space-y-10">
      {/* Clean Page Title without explanatory subtitle */}
      <header className="flex items-center justify-between gap-4 pt-2">
        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#262422] dark:text-[#EDE8DF]">
          Marmitas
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

      {/* SEÇÃO 1 — Freezer por sabor */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF]">
              Freezer por sabor
            </h2>
            <span className="text-xs text-[#6E685F] dark:text-[#A39D93] tabular-nums">
              {totalFreezer} {totalFreezer === 1 ? 'marmita' : 'marmitas'}
            </span>
          </div>

          <button
            type="button"
            onClick={openFreezerModal}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#3D4F3B] hover:bg-[#31402F] dark:bg-[#5A7057] dark:hover:bg-[#4E634C] text-[#FAF8F4] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar prato</span>
          </button>
        </div>

        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] overflow-hidden">
          {sortedFreezerItems.length === 0 ? (
            <div className="px-5 py-8 text-center space-y-2">
              <p className="text-sm text-[#6E685F] dark:text-[#A39D93]">
                Freezer vazio.
              </p>
              <button
                type="button"
                onClick={openFreezerModal}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#B85D43] dark:text-[#DC846A] hover:bg-[#B85D43]/10 transition-colors"
              >
                Adicionar prato
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EEE9E0] dark:divide-[#2E302C]">
              {sortedFreezerItems.map((item) => (
                <li
                  key={item.id}
                  className="group flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 min-h-[60px] hover:bg-[#F4EFE7]/60 dark:hover:bg-[#2A2C28]/60 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[15px] leading-snug ${
                        item.quantity === 0
                          ? 'text-[#8C857B] dark:text-[#7E7970]'
                          : 'text-[#262422] dark:text-[#EDE8DF] font-medium'
                      }`}
                    >
                      {item.name}
                    </p>
                    {item.quantity === 0 && (
                      <p className="text-[11px] text-[#9A9389] dark:text-[#7E7970]">
                        Zerado
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAdjustFreezerItem(item.id, -1)}
                      disabled={item.quantity <= 0}
                      aria-label={`Retirar 1 de ${item.name}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-[#D8D0C4] dark:border-[#3C3E39] bg-[#F3EFE8] dark:bg-[#1C1D1B] hover:bg-[#E7E0D5] dark:hover:bg-[#2C2E2A] disabled:opacity-35 text-[#262422] dark:text-[#EDE8DF] flex items-center justify-center transition-colors active:scale-95"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <span className="w-9 text-center font-serif text-lg font-medium tabular-nums text-[#262422] dark:text-[#EDE8DF]">
                      {item.quantity}
                    </span>

                    <button
                      type="button"
                      onClick={() => onAdjustFreezerItem(item.id, 1)}
                      aria-label={`Adicionar 1 de ${item.name}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-[#3D4F3B] hover:bg-[#31402F] dark:bg-[#5A7057] dark:hover:bg-[#4E634C] text-[#FAF8F4] flex items-center justify-center transition-colors active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteFreezerItem(item.id)}
                      aria-label={`Remover ${item.name} do estoque`}
                      className="min-h-[40px] min-w-[36px] ml-0.5 flex items-center justify-center rounded-lg text-[#8A8379] hover:text-[#B85D43] hover:bg-[#B85D43]/10 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* SEÇÃO 2 — Receitas testadas */}
      <section className="space-y-4 pt-2 border-t border-[#E5DFD4] dark:border-[#2E302C]">
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF]">
              Receitas testadas
            </h2>
            <span className="text-xs text-[#6E685F] dark:text-[#A39D93] tabular-nums">
              {state.recipes.length}
            </span>
          </div>

          <button
            type="button"
            onClick={openNewRecipe}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] dark:bg-[#C76C52] dark:hover:bg-[#B45E45] text-[#FAF8F4] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Nova receita</span>
          </button>
        </div>

        {state.recipes.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] px-5 py-10 text-center space-y-2">
            <p className="text-sm text-[#6E685F] dark:text-[#A39D93]">
              Nenhuma receita cadastrada.
            </p>
            <button
              type="button"
              onClick={openNewRecipe}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#B85D43] dark:text-[#DC846A] hover:bg-[#B85D43]/10 transition-colors"
            >
              Cadastrar receita
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state.recipes.map((recipe) => {
              const isExpanded = Boolean(expandedRecipeIds[recipe.id]);

              return (
                <article
                  key={recipe.id}
                  className="rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-serif text-[16px] font-medium text-[#262422] dark:text-[#EDE8DF] leading-snug">
                        {recipe.name}
                      </h3>
                      <p className="text-xs text-[#7A736A] dark:text-[#989287] mt-0.5 tabular-nums">
                        Base: {recipe.baseServings}{' '}
                        {recipe.baseServings === 1 ? 'porção' : 'porções'} ·{' '}
                        {recipe.ingredients.length} ingredientes
                      </p>
                    </div>

                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditRecipe(recipe)}
                        aria-label={`Editar ${recipe.name}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#7A736A] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#989287] dark:hover:text-[#EDE8DF] dark:hover:bg-[#343632] transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecipe(recipe.id)}
                        aria-label={`Excluir ${recipe.name}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#7A736A] hover:text-[#B85D43] hover:bg-[#B85D43]/10 dark:text-[#989287] dark:hover:text-[#DC846A] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRecipeIds((prev) => ({
                        ...prev,
                        [recipe.id]: !isExpanded,
                      }))
                    }
                    className="min-h-[36px] px-2.5 py-1 -ml-2.5 rounded-lg text-xs text-[#6E685F] hover:text-[#262422] hover:bg-[#EDE8DF] dark:text-[#A39D93] dark:hover:text-[#EDE8DF] dark:hover:bg-[#2F312D] flex items-center gap-1 transition-colors"
                  >
                    <span>{isExpanded ? 'Ocultar ingredientes' : 'Ver ingredientes'}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {isExpanded && (
                    <ul className="pt-2.5 border-t border-[#EEE9E0] dark:border-[#2E302C] space-y-1.5">
                      {recipe.ingredients.map((ing) => (
                        <li
                          key={ing.id}
                          className="flex items-baseline justify-between gap-2 text-xs"
                        >
                          <span className="text-[#4A453F] dark:text-[#C8C2B8] truncate">
                            {ing.name}
                          </span>
                          <span className="font-medium tabular-nums text-[#262422] dark:text-[#EDE8DF] shrink-0">
                            {formatQuantity(ing.quantity)} {ing.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SEÇÃO 3 — Mercado (Calculadora de porções/lote + Lista de compras) */}
      <section className="space-y-5 pt-2 border-t border-[#E5DFD4] dark:border-[#2E302C]">
        <div className="flex items-baseline gap-2.5 pt-4">
          <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF]">
            Mercado
          </h2>
          {state.shoppingList.length > 0 && (
            <span className="text-xs text-[#6E685F] dark:text-[#A39D93] tabular-nums">
              {checkedCount} de {state.shoppingList.length}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Calculadora de porções / lote */}
          <div className="lg:col-span-6 space-y-3">
            <p className="text-xs font-semibold text-[#5A544D] dark:text-[#B6B0A6]">
              Calculadora de porções
            </p>

            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] divide-y divide-[#EEE9E0] dark:divide-[#2E302C]">
              {state.recipes.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <p className="text-sm text-[#6E685F] dark:text-[#A39D93]">
                    Cadastre receitas acima para calcular o lote.
                  </p>
                </div>
              ) : (
                state.recipes.map((recipe) => {
                  const plannedQty = state.mealPlanQuantities[recipe.id] || 0;
                  const isSelected = plannedQty > 0;
                  const multiplier =
                    plannedQty / Math.max(1, recipe.baseServings || 1);

                  return (
                    <div key={recipe.id} className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm font-medium text-[#262422] dark:text-[#EDE8DF] min-w-0 flex-1">
                          {recipe.name}
                        </p>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onSetMealPlanQuantity(recipe.id, Math.max(0, plannedQty - 1))
                            }
                            aria-label={`Diminuir marmitas de ${recipe.name}`}
                            className="min-h-[38px] min-w-[38px] rounded-lg border border-[#D8D0C4] dark:border-[#3A3C37] bg-[#F3EFE8] dark:bg-[#1B1C1A] flex items-center justify-center text-[#262422] dark:text-[#EDE8DF] hover:bg-[#E7E0D5] dark:hover:bg-[#2C2E2A]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={99}
                            value={plannedQty}
                            onChange={(e) => {
                              const val = Math.max(
                                0,
                                Math.min(99, parseInt(e.target.value, 10) || 0)
                              );
                              onSetMealPlanQuantity(recipe.id, val);
                            }}
                            aria-label={`Quantidade de marmitas para ${recipe.name}`}
                            className="w-13 min-h-[38px] text-center rounded-lg bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#D8D0C4] dark:border-[#3A3C37] text-sm font-semibold tabular-nums text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onSetMealPlanQuantity(recipe.id, Math.min(99, plannedQty + 1))
                            }
                            aria-label={`Aumentar marmitas de ${recipe.name}`}
                            className="min-h-[38px] min-w-[38px] rounded-lg border border-[#D8D0C4] dark:border-[#3A3C37] bg-[#F3EFE8] dark:bg-[#1B1C1A] flex items-center justify-center text-[#262422] dark:text-[#EDE8DF] hover:bg-[#E7E0D5] dark:hover:bg-[#2C2E2A]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="space-y-2.5 pt-2 border-t border-[#EEE9E0] dark:border-[#2E302C]">
                          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                            {recipe.ingredients.map((ing) => (
                              <li
                                key={ing.id}
                                className="flex items-baseline justify-between gap-2 text-xs"
                              >
                                <span className="text-[#5A544D] dark:text-[#B8B2A8] truncate">
                                  {ing.name}
                                </span>
                                <span className="font-medium tabular-nums text-[#262422] dark:text-[#EDE8DF] shrink-0">
                                  {formatQuantity(ing.quantity * multiplier)} {ing.unit}
                                </span>
                              </li>
                            ))}
                          </ul>

                          <button
                            type="button"
                            onClick={() => handleQuickStockFromRecipe(recipe, plannedQty)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#3D4F3B]/10 hover:bg-[#3D4F3B]/18 dark:bg-[#668062]/20 text-[11px] font-medium text-[#3D4F3B] dark:text-[#C5DAC1] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <Snowflake className="w-3.5 h-3.5" />
                            <span>
                              {stockedRecipeFlash === recipe.id
                                ? 'Somado ao freezer'
                                : `Somar +${plannedQty} no freezer`}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={handleGenerateList}
              disabled={selectedSummary.totalPortions === 0}
              className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#B85D43] hover:bg-[#A14E37] disabled:bg-[#CFC7BA] dark:disabled:bg-[#323430] disabled:text-[#7A736A] text-[#FAF8F4] text-sm font-medium flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                {listGeneratedFlash
                  ? 'Lista de compras atualizada'
                  : selectedSummary.totalPortions > 0
                  ? `Gerar lista de compras (${selectedSummary.totalPortions} marmitas)`
                  : 'Gerar lista de compras'}
              </span>
            </button>
          </div>

          {/* Lista de compras interativa */}
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#5A544D] dark:text-[#B6B0A6]">
                Lista de compras
              </p>

              {state.shoppingList.length > 0 && (
                <div className="flex items-center gap-1">
                  {checkedCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearCheckedShopping}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs text-[#6E685F] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#2F312D] transition-colors whitespace-nowrap"
                    >
                      Limpar marcados
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClearAllShopping}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs text-[#7A736A] hover:text-[#B85D43] hover:bg-[#B85D43]/10 transition-colors whitespace-nowrap"
                  >
                    Zerar
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] overflow-hidden">
              {sortedShoppingList.length === 0 ? (
                <div className="px-5 py-9 text-center">
                  <p className="text-sm text-[#6E685F] dark:text-[#A39D93]">
                    Lista de compras vazia.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#EEE9E0] dark:divide-[#2E302C]">
                  {sortedShoppingList.map((item) => (
                    <li
                      key={item.id}
                      className="group flex items-center gap-3 px-4 py-3 min-h-[54px] hover:bg-[#F4EFE7]/60 dark:hover:bg-[#2A2C28]/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleShoppingItem(item.id)}
                        aria-pressed={item.checked}
                        className="flex-1 flex items-center gap-3 text-left min-w-0 min-h-[40px]"
                      >
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                            item.checked
                              ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#668062] dark:border-[#668062]'
                              : 'border-[#C9C0B3] dark:border-[#4B4E48]'
                          }`}
                        >
                          {item.checked && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </span>

                        <span className="min-w-0 flex-1">
                          <span
                            className={`block text-sm leading-snug ${
                              item.checked
                                ? 'line-through text-[#8C857B] dark:text-[#7E7970]'
                                : 'text-[#262422] dark:text-[#EDE8DF] font-medium'
                            }`}
                          >
                            {item.name}
                          </span>
                          {item.sourceRecipes.length > 0 && (
                            <span className="block text-[11px] text-[#8A8379] dark:text-[#8E887E] truncate">
                              {item.sourceRecipes.join(' · ')}
                            </span>
                          )}
                        </span>

                        {item.quantity > 0 && (
                          <span
                            className={`text-xs font-medium tabular-nums shrink-0 ${
                              item.checked
                                ? 'text-[#9A9389] dark:text-[#6E6961]'
                                : 'text-[#5A544D] dark:text-[#C5BFB5]'
                            }`}
                          >
                            {formatQuantity(item.quantity)} {item.unit}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteShoppingItem(item.id)}
                        aria-label={`Remover ${item.name}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#8A8379] hover:text-[#B85D43] hover:bg-[#B85D43]/10 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <form
                onSubmit={handleManualAdd}
                className="flex items-center gap-2 p-3 border-t border-[#EEE9E0] dark:border-[#2E302C] bg-[#F4EFE7]/50 dark:bg-[#1E201D]/60"
              >
                <input
                  type="text"
                  value={manualItemName}
                  onChange={(e) => setManualItemName(e.target.value)}
                  placeholder="Adicionar item avulso..."
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#DDD5C8] dark:border-[#363834] text-xs text-[#262422] dark:text-[#EDE8DF] placeholder:text-[#979086] focus:outline-none focus:border-[#B85D43]"
                />
                <button
                  type="submit"
                  aria-label="Adicionar item à lista de compras"
                  className="min-h-[42px] min-w-[42px] rounded-xl bg-[#3D4F3B] hover:bg-[#31402F] dark:bg-[#5A7057] text-[#FAF8F4] flex items-center justify-center transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Add Dish to Freezer Modal */}
      <ModalSheet
        open={freezerModalOpen}
        onClose={() => setFreezerModalOpen(false)}
        title="Adicionar prato ao freezer"
      >
        <form onSubmit={handleSubmitFreezerItem} className="space-y-4">
          {state.recipes.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
                Receitas testadas
              </span>
              <div className="flex flex-wrap gap-1.5">
                {state.recipes.map((r) => {
                  const selected = newFreezerRecipeId === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleSelectRecipeForFreezer(r)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors text-left ${
                        selected
                          ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#5A7057] dark:border-[#5A7057]'
                          : 'border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6] hover:bg-[#EDE8DF] dark:hover:bg-[#2F312D]'
                      }`}
                    >
                      {r.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="freezer-dish-name"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Prato / sabor
              </label>
              <input
                id="freezer-dish-name"
                type="text"
                required
                value={newFreezerName}
                onChange={(e) => {
                  setNewFreezerName(e.target.value);
                  setNewFreezerRecipeId(undefined);
                }}
                placeholder="Ex: Carne de panela com purê..."
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="freezer-dish-qty"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Quantidade
              </label>
              <input
                id="freezer-dish-qty"
                type="number"
                min={1}
                max={99}
                required
                value={newFreezerQty}
                onChange={(e) => setNewFreezerQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm tabular-nums text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFreezerModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#3D4F3B] hover:bg-[#31402F] text-[#FAF8F4] text-sm font-medium transition-colors"
            >
              Guardar no freezer
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Add / Edit Recipe Modal */}
      <ModalSheet
        open={recipeModalOpen}
        onClose={() => setRecipeModalOpen(false)}
        title={editingRecipe ? 'Editar receita' : 'Nova receita testada'}
        maxWidthClass="sm:max-w-xl"
      >
        <form onSubmit={handleSubmitRecipe} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="recipe-name"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Nome do prato
              </label>
              <input
                id="recipe-name"
                type="text"
                required
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="Ex: Strogonoff de grão-de-bico"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="recipe-servings"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Rendimento base
              </label>
              <div className="relative flex items-center">
                <input
                  id="recipe-servings"
                  type="number"
                  min={1}
                  max={50}
                  required
                  value={baseServings}
                  onChange={(e) => setBaseServings(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full min-h-[46px] px-3.5 pr-16 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm tabular-nums text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
                />
                <span className="absolute right-3 text-xs text-[#7A736A] dark:text-[#989287] pointer-events-none">
                  {baseServings === 1 ? 'porção' : 'porções'}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
                Ingredientes
              </span>
              <button
                type="button"
                onClick={addIngredientRow}
                className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#B85D43] dark:text-[#DC846A] hover:bg-[#B85D43]/10 flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ingrediente</span>
              </button>
            </div>

            <div className="space-y-2">
              {ingredients.map((ing) => (
                <div key={ing.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    required
                    value={ing.name}
                    onChange={(e) => updateIngredientRow(ing.id, { name: e.target.value })}
                    placeholder="Ingrediente"
                    className="col-span-6 min-h-[42px] px-3 py-2 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-xs text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
                  />
                  <input
                    type="number"
                    step="any"
                    min={0.1}
                    required
                    value={ing.quantity || ''}
                    onChange={(e) =>
                      updateIngredientRow(ing.id, {
                        quantity: parseFloat(e.target.value) || 0,
                      })
                    }
                    placeholder="Qtd"
                    className="col-span-2 min-h-[42px] px-2 py-2 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-xs tabular-nums text-center text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
                  />
                  <select
                    value={ing.unit}
                    onChange={(e) =>
                      updateIngredientRow(ing.id, {
                        unit: e.target.value as IngredientUnit,
                      })
                    }
                    className="col-span-3 min-h-[42px] px-2 py-2 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-xs text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u === 'un' ? 'un (unidades)' : u}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => removeIngredientRow(ing.id)}
                    aria-label="Remover ingrediente"
                    className="col-span-1 min-h-[40px] flex items-center justify-center rounded-lg text-[#7A736A] hover:text-[#B85D43] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setRecipeModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] text-[#FAF8F4] text-sm font-medium transition-colors"
            >
              {editingRecipe ? 'Salvar receita' : 'Cadastrar receita'}
            </button>
          </div>
        </form>
      </ModalSheet>
    </div>
  );
}
