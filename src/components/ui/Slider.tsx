"use client";

import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * Curseur : piste fine, remplissage menthe (progression), pouce large pour le pouce.
 * `marks` affiche des repères cliquables (ex. durées prédéfinies).
 */
export function Slider({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  marks,
  formatMark = (v) => String(v),
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
  marks?: number[];
  formatMark?: (v: number) => ReactNode;
  className?: string;
}) {
  const pct = ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100;
  return (
    <div className={cn("w-full", className)}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className={cn(
          "slider h-8 w-full cursor-pointer appearance-none bg-transparent",
          "[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full",
          "[&::-webkit-slider-thumb]:-mt-[9px] [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-float",
          "[&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-surface-elevated",
          "[&::-moz-range-progress]:h-1.5 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-primary",
          "[&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-4 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:bg-primary",
        )}
        style={{
          // Remplissage de la piste (WebKit)
          ["--fill" as string]: `${pct}%`,
        }}
      />
      {marks && (
        <div className="relative mt-1 h-5">
          {marks.map((m) => {
            const left = ((m - min) / (max - min)) * 100;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onChange(m)}
                className={cn(
                  "absolute -translate-x-1/2 text-overline tabular transition-colors",
                  value === m ? "font-semibold text-primary" : "text-text-tertiary hover:text-text-secondary",
                )}
                style={{ left: `calc(${left}% + ${(0.5 - left / 100) * 24}px)` }}
              >
                {formatMark(m)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
