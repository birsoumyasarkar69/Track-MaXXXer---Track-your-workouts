import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ALL_MUSCLES, type Exercise, type MuscleGroup } from '../types';
import { useOverlayBlur } from './OverlayContext';

interface CustomExerciseModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (exercise: Exercise) => void;
}

const EQUIPMENT_OPTIONS = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Other'];

export function CustomExerciseModal({ open, onClose, onCreate }: CustomExerciseModalProps) {
  const [name, setName] = useState('');
  const [primaryMuscle, setPrimaryMuscle] = useState<MuscleGroup>('chest');
  const [equipment, setEquipment] = useState('Dumbbell');
  const [error, setError] = useState('');

  useOverlayBlur(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter an exercise name.');
      return;
    }
    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
    const id = `custom-${slug || 'ex'}-${Date.now().toString(36)}`;
    onCreate({
      id,
      name: trimmed.slice(0, 80),
      primaryMuscle,
      equipment,
      popularityRank: 120,
      isCustom: true,
    });
    setName('');
    setError('');
    onClose();
  };

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-50 glass-backdrop"
        role="presentation"
        onClick={onClose}
      />
      <div
        className="fixed inset-0 h-[100dvh] z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-none"
        role="presentation"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-ex-title"
          className="pointer-events-auto my-auto w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl glass-popup p-6 space-y-5 text-white"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="custom-ex-title" className="text-lg font-bold tracking-tight text-white">
              Add Custom Exercise
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close custom exercise dialog"
              className="min-h-[44px] min-w-[44px] -my-1.5 -mr-1 flex items-center justify-center rounded-xl btn-secondary-glass shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="custom-ex-name"
                className="block text-sm font-medium text-[#D8D8E0]"
              >
                Exercise name
              </label>
              <input
                id="custom-ex-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g., Landmine Belt Squat"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-input text-sm"
              />
              {error && <p className="text-xs text-[#F87171]">{error}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 space-y-1.5">
                <label
                  htmlFor="custom-ex-muscle"
                  className="block text-sm font-medium text-[#D8D8E0]"
                >
                  Primary muscle
                </label>
                <select
                  id="custom-ex-muscle"
                  value={primaryMuscle}
                  onChange={(e) => setPrimaryMuscle(e.target.value as MuscleGroup)}
                  className="w-full min-w-0 min-h-[44px] px-3 py-2 rounded-xl glass-input text-sm capitalize"
                >
                  {ALL_MUSCLES.map((m) => (
                    <option key={m} value={m} className="bg-[#121215] text-white capitalize">
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <label
                  htmlFor="custom-ex-equipment"
                  className="block text-sm font-medium text-[#D8D8E0]"
                >
                  Equipment
                </label>
                <select
                  id="custom-ex-equipment"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] px-3 py-2 rounded-xl glass-input text-sm"
                >
                  {EQUIPMENT_OPTIONS.map((eq) => (
                    <option key={eq} value={eq} className="bg-[#121215] text-white">
                      {eq}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl btn-secondary-glass text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 btn-primary-pill text-sm font-semibold"
              >
                Save exercise
              </button>
            </div>
          </form>
        </div>
      </div>
    </>,
    document.body
  );
}
