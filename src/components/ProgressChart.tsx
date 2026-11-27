import { useState } from 'react';
import type { ExerciseSeriesPoint } from '../utils/ranking';

interface ProgressChartProps {
  points: ExerciseSeriesPoint[];
  unit: 'kg' | 'lb';
}

export function ProgressChart({ points, unit }: ProgressChartProps) {
  const [metric, setMetric] = useState<'maxWeight' | 'totalVolume'>('maxWeight');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="p-6 glass-card text-center space-y-1">
        <p className="text-sm font-semibold text-white">
          No logged sessions yet
        </p>
        <p className="text-xs text-[#A0A0A8]">
          Log this exercise in a workout to chart weight and volume progression over time.
        </p>
      </div>
    );
  }

  const values = points.map((p) => (metric === 'maxWeight' ? p.maxWeight : p.totalVolume));
  const maxVal = Math.max(...values, 1);
  const minVal = Math.min(...values, 0);
  const span = Math.max(maxVal - minVal, 1);

  const width = 400;
  const height = 160;
  const padX = 28;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = points.map((p, i) => {
    const val = metric === 'maxWeight' ? p.maxWeight : p.totalVolume;
    const x = points.length === 1 ? padX + plotW / 2 : padX + (i / (points.length - 1)) * plotW;
    const y = padY + plotH - ((val - minVal) / span) * plotH;
    return { x, y, val, date: p.date };
  });

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const selected = activeIndex !== null ? coords[activeIndex] : coords[coords.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/[0.14]">
          <button
            type="button"
            onClick={() => setMetric('maxWeight')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              metric === 'maxWeight'
                ? 'bg-white text-[#0A0A0B] shadow-xs'
                : 'text-[#A0A0A8] hover:text-white'
            }`}
          >
            Max Weight ({unit})
          </button>
          <button
            type="button"
            onClick={() => setMetric('totalVolume')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              metric === 'totalVolume'
                ? 'bg-white text-[#0A0A0B] shadow-xs'
                : 'text-[#A0A0A8] hover:text-white'
            }`}
          >
            Total Volume ({unit})
          </button>
        </div>

        <div className="text-right font-mono-num tabular-nums">
          <div className="text-sm font-bold tracking-tight text-white">
            {selected.val.toLocaleString()} {unit}
          </div>
          <div className="text-[11px] text-[#A0A0A8]">{selected.date}</div>
        </div>
      </div>

      <div className="glass-card p-3.5">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-40 overflow-visible"
          role="img"
          aria-label={`Progress chart showing ${metric === 'maxWeight' ? 'max weight' : 'total volume'} over ${points.length} sessions`}
        >
          {/* Translucent grey reference tracks */}
          <line
            x1={padX}
            y1={padY}
            x2={width - padX}
            y2={padY}
            stroke="rgba(255, 255, 255, 0.12)"
            strokeDasharray="3 3"
          />
          <line
            x1={padX}
            y1={padY + plotH / 2}
            x2={width - padX}
            y2={padY + plotH / 2}
            stroke="rgba(255, 255, 255, 0.08)"
            strokeDasharray="3 3"
          />
          <line
            x1={padX}
            y1={height - padY}
            x2={width - padX}
            y2={height - padY}
            stroke="rgba(255, 255, 255, 0.16)"
          />

          {coords.length > 1 && (
            <path
              d={pathD}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.map((c, idx) => {
            const isSelected = activeIndex === idx || (activeIndex === null && idx === coords.length - 1);
            return (
              <g key={`${c.date}-${idx}`}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 6 : 4.5}
                  fill="#FFFFFF"
                  stroke="#0A0A0B"
                  strokeWidth="2"
                  className="cursor-pointer"
                  onClick={() => setActiveIndex(idx)}
                />
              </g>
            );
          })}
        </svg>
        <div className="flex items-center justify-between text-[11px] font-mono-num text-[#A0A0A8] px-2">
          <span>{points[0].date}</span>
          <span className="text-[#6E6E77]">{points.length} session{points.length === 1 ? '' : 's'}</span>
          <span>{points[points.length - 1].date}</span>
        </div>
      </div>
    </div>
  );
}
