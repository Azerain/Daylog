import React, { useEffect, useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { AppData, DistanceUnit, ThemePreference, UserSettings, WeightUnit } from '../types';
import { parseBackupJson } from '../utils/validation';
import { parseStrictNumber } from '../utils/validation';

interface SettingsViewProps {
  data: AppData;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onExportBackup: () => void;
  onApplyImport: (incoming: AppData, mode: 'replace' | 'merge') => void;
  onClearAllData: () => void;
  onLoadSampleData: () => void;
  autoOpenImportTrigger?: number;
}

export function SettingsView({
  data,
  onUpdateSettings,
  onExportBackup,
  onApplyImport,
  onClearAllData,
  onLoadSampleData,
  autoOpenImportTrigger = 0,
}: SettingsViewProps) {
  const { settings } = data;
  const [goalInput, setGoalInput] = useState(
    settings.calorieGoal !== null ? String(settings.calorieGoal) : ''
  );
  const [goalError, setGoalError] = useState<string | null>(null);
  const [goalSavedNote, setGoalSavedNote] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmSample, setConfirmSample] = useState(false);

  useEffect(() => {
    setGoalInput(settings.calorieGoal !== null ? String(settings.calorieGoal) : '');
  }, [settings.calorieGoal]);

  useEffect(() => {
    if (autoOpenImportTrigger > 0) {
      fileInputRef.current?.click();
    }
  }, [autoOpenImportTrigger]);

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = goalInput.trim();
    if (trimmed === '') {
      setGoalError(null);
      onUpdateSettings({ calorieGoal: null });
      setGoalSavedNote(true);
      window.setTimeout(() => setGoalSavedNote(false), 2000);
      return;
    }
    const num = parseStrictNumber(trimmed);
    if (num === null || num <= 0) {
      setGoalError('Enter a positive calorie number, or leave blank to turn off.');
      return;
    }
    setGoalError(null);
    onUpdateSettings({ calorieGoal: Math.round(num) });
    setGoalSavedNote(true);
    window.setTimeout(() => setGoalSavedNote(false), 2000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Clear input so the same file can be chosen again if needed
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    setPendingImport(null);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseBackupJson(text);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      setPendingImport(result.data);
    };
    reader.onerror = () => {
      setImportError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const hasExistingData =
    data.foods.length > 0 || data.workouts.length > 0 || data.favorites.length > 0;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
          Settings
        </h2>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          All entries stay stored locally on this device.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="space-y-5">
          {/* Optional calorie goal */}
          <section
            aria-label="Daily calorie goal"
            className="rounded-2xl border p-4 sm:p-5"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
              Daily calorie goal
            </h3>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Optional reference line for Today and History. Leave blank if you prefer tracking without a target.
            </p>
            <form onSubmit={handleSaveGoal} noValidate className="mt-3.5 space-y-2.5">
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <label htmlFor="calorie-goal-input" className="sr-only">
                    Daily calorie goal in kcal
                  </label>
                  <input
                    id="calorie-goal-input"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={goalInput}
                    onChange={(e) => {
                      setGoalInput(e.target.value);
                      if (goalError) setGoalError(null);
                    }}
                    placeholder="No goal set"
                    aria-invalid={Boolean(goalError)}
                    className="h-12 w-full rounded-xl border px-3.5 text-base tabular-nums"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: goalError ? 'var(--error)' : 'var(--border-strong)',
                      color: 'var(--text)',
                    }}
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[48px] shrink-0 rounded-xl px-5 text-sm font-semibold whitespace-nowrap transition-colors"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                >
                  Save
                </button>
              </div>
              {goalError && (
                <p role="alert" className="text-xs font-medium" style={{ color: 'var(--error)' }}>
                  {goalError}
                </p>
              )}
              {goalSavedNote && !goalError && (
                <p role="status" className="text-xs font-medium" style={{ color: 'var(--accent-ink)' }}>
                  Goal updated.
                </p>
              )}
              {settings.calorieGoal !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setGoalInput('');
                    setGoalError(null);
                    onUpdateSettings({ calorieGoal: null });
                  }}
                  className="min-h-[36px] text-xs font-medium underline-offset-4 hover:underline"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Clear calorie goal
                </button>
              )}
            </form>
          </section>

          {/* Units */}
          <section
            aria-label="Measurement units"
            className="space-y-4 rounded-2xl border p-4 sm:p-5"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                Units
              </h3>
              <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Weights and distances are stored with exact metric precision so switching units never causes rounding drift.
              </p>
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text)' }}>
                Weight
              </span>
              <div
                role="group"
                aria-label="Weight unit"
                className="grid grid-cols-2 gap-1 rounded-xl p-1"
                style={{ backgroundColor: 'var(--surface-subtle)' }}
              >
                {(['lb', 'kg'] as WeightUnit[]).map((u) => {
                  const active = settings.weightUnit === u;
                  return (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ weightUnit: u })}
                      className="min-h-[42px] rounded-lg text-sm font-semibold whitespace-nowrap transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--surface)' : 'transparent',
                        color: active ? 'var(--accent-ink)' : 'var(--text-secondary)',
                        boxShadow: active ? 'var(--shadow-sm)' : 'none',
                      }}
                    >
                      {u === 'lb' ? 'Pounds (lb)' : 'Kilograms (kg)'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text)' }}>
                Distance
              </span>
              <div
                role="group"
                aria-label="Distance unit"
                className="grid grid-cols-2 gap-1 rounded-xl p-1"
                style={{ backgroundColor: 'var(--surface-subtle)' }}
              >
                {(['mi', 'km'] as DistanceUnit[]).map((u) => {
                  const active = settings.distanceUnit === u;
                  return (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ distanceUnit: u })}
                      className="min-h-[42px] rounded-lg text-sm font-semibold whitespace-nowrap transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--surface)' : 'transparent',
                        color: active ? 'var(--accent-ink)' : 'var(--text-secondary)',
                        boxShadow: active ? 'var(--shadow-sm)' : 'none',
                      }}
                    >
                      {u === 'mi' ? 'Miles (mi)' : 'Kilometers (km)'}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Theme */}
          <section
            aria-label="Appearance"
            className="rounded-2xl border p-4 sm:p-5"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
              Appearance
            </h3>
            <div
              role="group"
              aria-label="Color theme"
              className="mt-3 grid grid-cols-3 gap-1 rounded-xl p-1"
              style={{ backgroundColor: 'var(--surface-subtle)' }}
            >
              {(['system', 'light', 'dark'] as ThemePreference[]).map((theme) => {
                const active = settings.theme === theme;
                return (
                  <button
                    key={theme}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ theme })}
                    className="min-h-[42px] rounded-lg text-sm font-semibold capitalize whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--surface)' : 'transparent',
                      color: active ? 'var(--accent-ink)' : 'var(--text-secondary)',
                      boxShadow: active ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    {theme}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Backup & Data management */}
        <div className="space-y-5">
          <section
            aria-label="Data backup and restore"
            className="space-y-3.5 rounded-2xl border p-4 sm:p-5"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                Backup & restore
              </h3>
              <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Currently storing {data.foods.length} food {data.foods.length === 1 ? 'entry' : 'entries'}, {data.favorites.length} {data.favorites.length === 1 ? 'favorite' : 'favorites'}, and {data.workouts.length} {data.workouts.length === 1 ? 'workout' : 'workouts'}.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                  backgroundColor: 'var(--surface)',
                }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Export JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                  backgroundColor: 'var(--surface)',
                }}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {importError && (
              <div
                role="alert"
                className="rounded-xl border p-3 text-sm"
                style={{
                  backgroundColor: 'var(--error-soft)',
                  borderColor: 'var(--error-border)',
                  color: 'var(--error)',
                }}
              >
                {importError}
              </div>
            )}

            {pendingImport && (
              <div
                className="rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                  Backup validated
                </p>
                <p className="mt-1 text-sm tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {pendingImport.foods.length} food entries · {pendingImport.favorites.length} favorites · {pendingImport.workouts.length} workouts
                </p>
                <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Units in file: {pendingImport.settings.weightUnit} / {pendingImport.settings.distanceUnit}
                  {pendingImport.settings.calorieGoal !== null
                    ? ` · Goal ${pendingImport.settings.calorieGoal} kcal`
                    : ''}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onApplyImport(pendingImport, 'replace');
                      setPendingImport(null);
                    }}
                    className="min-h-[44px] rounded-xl px-4 text-sm font-semibold whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    Replace all
                  </button>
                  {hasExistingData && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyImport(pendingImport, 'merge');
                        setPendingImport(null);
                      }}
                      className="min-h-[44px] rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)]"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--surface)',
                        color: 'var(--text)',
                      }}
                    >
                      Merge
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPendingImport(null)}
                    className="min-h-[44px] rounded-xl px-3 text-sm font-medium whitespace-nowrap"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          <section
            aria-label="Workspace actions"
            className="space-y-3 rounded-2xl border p-4 sm:p-5"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
              Workspace
            </h3>

            {!confirmSample ? (
              <button
                type="button"
                onClick={() => {
                  if (hasExistingData) {
                    setConfirmSample(true);
                  } else {
                    onLoadSampleData();
                  }
                }}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold transition-colors hover:bg-[var(--surface-subtle)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent-ink)',
                  backgroundColor: 'var(--surface)',
                }}
              >
                Load sample week
              </button>
            ) : (
              <div
                className="rounded-xl border p-3"
                style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
              >
                <p className="text-sm" style={{ color: 'var(--text)' }}>
                  Replace current entries with sample data to explore charts?
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmSample(false);
                      onLoadSampleData();
                    }}
                    className="min-h-[44px] rounded-xl px-4 text-sm font-semibold"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                  >
                    Replace with sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmSample(false)}
                    className="min-h-[44px] rounded-xl border px-4 text-sm font-medium"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--text)' }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors hover:bg-[var(--error-soft)]"
                style={{ color: 'var(--error)' }}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Clear all data
              </button>
            ) : (
              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--error-soft)',
                  borderColor: 'var(--error-border)',
                }}
              >
                <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                  This permanently removes all saved meals, favorites, and workouts from this browser.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClear(false);
                      onClearAllData();
                    }}
                    className="min-h-[44px] rounded-xl px-4 text-sm font-semibold text-white"
                    style={{ backgroundColor: 'var(--error)' }}
                  >
                    Confirm clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[44px] rounded-xl border px-4 text-sm font-medium"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--text)',
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
