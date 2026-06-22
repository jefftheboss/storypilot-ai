"use client";

import { cn, getScoreBgColor, getScoreColor } from "@/lib/utils";

interface ScoreRingProps {
  score: number;
  label: string;
  size?: "sm" | "md" | "lg";
}

export function ScoreRing({ score, label, size = "md" }: ScoreRingProps) {
  const sizes = {
    sm: { ring: 48, stroke: 4, text: "text-sm" },
    md: { ring: 72, stroke: 6, text: "text-lg" },
    lg: { ring: 96, stroke: 8, text: "text-2xl" },
  };

  const { ring, stroke, text } = sizes[size];
  const radius = (ring - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: ring, height: ring }}>
        <svg className="transform -rotate-90" width={ring} height={ring}>
          <circle
            cx={ring / 2}
            cy={ring / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            className="text-muted/30"
          />
          <circle
            cx={ring / 2}
            cy={ring / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className={cn(getScoreColor(score), "transition-all duration-1000")}
          />
        </svg>
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center font-bold",
            text,
            getScoreColor(score)
          )}
        >
          {score}
        </div>
      </div>
      <span className={cn("text-xs font-medium", getScoreBgColor(score), "px-2 py-0.5 rounded-full")}>
        {label}
      </span>
    </div>
  );
}
