import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search, Star } from 'lucide-react';
import { FavoriteFood, FoodDraft, FoodEntry, MealType } from '../types';
import { formatHeaderDate } from '../utils/dates';
import { formatCalories, formatCleanNumber, formatMacros } from '../utils/units';
import { normalizeKey } from '../utils/validation';
import { DateNavigator } from './DateNavigator';
import { FoodForm, FoodSubmitPayload } from './FoodForm';
import { MEAL_LABELS } from './TodayView';

interface QuickLogItem {
  key: string;
  favoriteId?: string;
  name: string;
  defaultMeal: MealType;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  isFavorite: boolean;
}

interface FoodViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  draft: FoodDraft;
  onChangeDraft: (next: FoodDraft) => void;
  editingEntry: FoodEntry | null;
  onCancelEdit: () => void;
  onSubmitFood: (payload: FoodSubmitPayload) => void;
  foods: FoodEntry[];
  favorites: FavoriteFood[];
  onQuickLog: (item: QuickLogItem, servings: number, meal: MealType) => void;
  onToggleFavorite: (item: QuickLogItem) => void;
}

export function FoodView({
  selectedDate,
  onSelectDate,
  draft,
  onChangeDraft,
  editingEntry,
  onCancelEdit,
  onSubmitFood,
  foods,
  favorites,
  onQuickLog,
  onToggleFavorite,
}: FoodViewProps) {
  const [quickTab, setQuickTab] = useState<'favorites' | 'recent'>('favorites');
  const [query, setQuery] = useState('');
  const [multipliers, setMultipliers] = useState<Record<string, number>>({});

  const { primary, secondary } = formatHeaderDate(selectedDate);

  const favoriteKeys = useMemo(() => {
    const map = new Map<string, FavoriteFood>();
    for (const fav of favorites) {
      map.set(`${normalizeKey(fav.name)}|${fav.calories}`, fav);
    }
    return map;
  }, [favorites]);

  const favoriteItems = useMemo<QuickLogItem[]>(
    () =>
      [...favorites]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((fav) => ({
          key: `fav:${fav.id}`,
          favoriteId: fav.id,
          name: fav.name,
          defaultMeal: fav.defaultMeal,
          calories: fav.calories,
          protein: fav.protein,
          carbs: fav.carbs,
          fat: fav.fat,
          isFavorite: true,
        })),
    [favorites]
  );

  // Deduplicated recent items, most recent first
  const recentItems = useMemo<QuickLogItem[]>(() => {
    const seen = new Set<string>();
    const result: QuickLogItem[] = [];
    const sorted = [...foods].sort((a, b) => b.createdAt - a.createdAt);
    for (const f of sorted) {
      const sig = `${normalizeKey(f.name)}|${f.baseCalories}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      const favMatch = favoriteKeys.get(sig);
      result.push({
        key: `rec:${sig}`,
        favoriteId: favMatch?.id,
        name: f.name,
        defaultMeal: f.meal,
        calories: f.baseCalories,
        protein: f.baseProtein,
        carbs: f.baseCarbs,
        fat: f.baseFat,
        isFavorite: Boolean(favMatch),
      });
      if (result.length >= 25) break;
    }
    return result;
  }, [foods, favoriteKeys]);

  const visibleItems = useMemo(() => {
    const source = quickTab === 'favorites' ? favoriteItems : recentItems;
    const q = query.trim().toLowerCase();
    if (!q) return source;
    return source.filter((item) => item.name.toLowerCase().includes(q));
  }, [quickTab, favoriteItems, recentItems, query]);

  const getMultiplier = (key: string) => multipliers[key] ?? 1;

  const adjustMultiplier = (key: string, delta: number) => {
    setMultipliers((prev) => {
      const cur = prev[key] ?? 1;
      const next = Math.max(0.5, Math.round((cur + delta) * 4) / 4);
      return { ...prev, [key]: next };
    });
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
            Log food for {primary}
          </h2>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {secondary}
          </span>
        </div>
        <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} compact />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Entry form */}
        <section
          aria-label={editingEntry ? 'Edit food entry' : 'Add food entry'}
          className="rounded-2xl border p-4 sm:p-5 lg:col-span-6"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <FoodForm
            draft={draft}
            onChange={onChangeDraft}
            onSubmit={onSubmitFood}
            mode={editingEntry ? 'edit' : 'create'}
            onCancelEdit={onCancelEdit}
          />
        </section>

        {/* Quick log favorites & recent */}
        <section
          aria-label="Quick log favorites and recent foods"
          className="rounded-2xl border p-4 sm:p-5 lg:col-span-6"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
              Quick log
            </h3>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Logs as {MEAL_LABELS[draft.meal]}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Quick log source"
            className="mb-3 grid grid-cols-2 gap-1 rounded-xl p-1"
            style={{ backgroundColor: 'var(--surface-subtle)' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={quickTab === 'favorites'}
              onClick={() => setQuickTab('favorites')}
              className="min-h-[40px] rounded-lg text-sm font-semibold whitespace-nowrap transition-colors"
              style={{
                backgroundColor: quickTab === 'favorites' ? 'var(--surface)' : 'transparent',
                color: quickTab === 'favorites' ? 'var(--accent-ink)' : 'var(--text-secondary)',
                boxShadow: quickTab === 'favorites' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              Favorites ({favoriteItems.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={quickTab === 'recent'}
              onClick={() => setQuickTab('recent')}
              className="min-h-[40px] rounded-lg text-sm font-semibold whitespace-nowrap transition-colors"
              style={{
                backgroundColor: quickTab === 'recent' ? 'var(--surface)' : 'transparent',
                color: quickTab === 'recent' ? 'var(--accent-ink)' : 'var(--text-secondary)',
                boxShadow: quickTab === 'recent' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              Recent ({recentItems.length})
            </button>
          </div>

          <div className="relative mb-3">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${quickTab}...`}
              aria-label={`Search ${quickTab} foods`}
              className="h-12 w-full rounded-xl border pl-10 pr-3.5 text-base transition-colors"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            />
          </div>

          {visibleItems.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                {query.trim()
                  ? 'No matching items found'
                  : quickTab === 'favorites'
                  ? 'No favorite foods yet'
                  : 'No recent items yet'}
              </p>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                {query.trim()
                  ? 'Try a different search term.'
                  : quickTab === 'favorites'
                  ? 'Check "Save to favorites" when logging or tap the star on a recent item.'
                  : 'Foods you log will appear here for one-tap reuse.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {visibleItems.map((item) => {
                const mult = getMultiplier(item.key);
                const scaledCals = item.calories * mult;
                const scaledP = item.protein !== null ? item.protein * mult : null;

                return (
                  <li
                    key={item.key}
                    className="space-y-2 py-3 first:pt-1 last:pb-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold" style={{ color: 'var(--text)' }}>
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {formatCalories(scaledCals)} kcal
                          {scaledP !== null && ` · ${formatMacros(scaledP)}g P`}
                          {mult !== 1 && ` · ${formatCleanNumber(mult, 2)}×`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item)}
                        aria-label={item.isFavorite ? `Remove ${item.name} from favorites` : `Save ${item.name} to favorites`}
                        aria-pressed={item.isFavorite}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-[var(--surface-subtle)]"
                        style={{ color: item.isFavorite ? 'var(--accent-ink)' : 'var(--text-muted)' }}
                      >
                        <Star
                          className="h-4 w-4"
                          fill={item.isFavorite ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="flex h-11 items-center rounded-xl border"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: 'var(--surface)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => adjustMultiplier(item.key, -0.5)}
                          aria-label={`Decrease serving for ${item.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-l-xl transition-colors hover:bg-[var(--surface-subtle)]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span
                          className="min-w-[44px] text-center text-xs font-semibold tabular-nums"
                          style={{ color: 'var(--text)' }}
                        >
                          {formatCleanNumber(mult, 2)}×
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustMultiplier(item.key, 0.5)}
                          aria-label={`Increase serving for ${item.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-r-xl transition-colors hover:bg-[var(--surface-subtle)]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onQuickLog(item, mult, draft.meal)}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-colors active:scale-[0.99]"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent-ink)',
                        }}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Log
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
