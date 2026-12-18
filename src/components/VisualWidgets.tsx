"use client";

import { useEffect, useId, useRef } from "react";
import { animate, motion } from "framer-motion";
import { formatBRL } from "@/lib/types";

interface AnimatedCurrencyProps {
  value: number;
  className?: string;
}

export function AnimatedCurrency({
  value,
  className = "",
}: AnimatedCurrencyProps) {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    const from = prevValueRef.current;
    const to = value;
    prevValueRef.current = value;

    if (Math.abs(to - from) < 0.01) {
      if (spanRef.current) {
        spanRef.current.textContent = formatBRL(to);
      }
      return;
    }

    const controls = animate(from, to, {
      duration: 0.45,
      ease: [0.16, 1, 0.3, 1],
      onUpdate(latest) {
        if (spanRef.current) {
          spanRef.current.textContent = formatBRL(latest);
        }
      },
      onComplete() {
        if (spanRef.current) {
          spanRef.current.textContent = formatBRL(to);
        }
      },
    });

    return () => controls.stop();
  }, [value]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {formatBRL(value)}
    </span>
  );
}

interface BudgetDonutProps {
  invested: number;
  estimated: number;
  limit: number;
}

export function BudgetDonut({
  invested,
  estimated,
  limit,
}: BudgetDonutProps) {
  const size = 54;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const safeLimit = limit > 0 ? limit : 1;
  const totalPct = Math.min(1, estimated / safeLimit);
  const investedPct = Math.min(totalPct, invested / safeLimit);
  const isOverBudget = estimated > limit;

  const totalDash = totalPct * circumference;
  const investedDash = investedPct * circumference;

  const displayPct = Math.round((estimated / safeLimit) * 100);

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={`Orçamento consumido: ${displayPct}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#27272a"
          strokeWidth={strokeWidth}
        />
        {/* Total estimated arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isOverBudget ? "#ef4444" : "#3b82f6"}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - totalDash }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
        {/* Already invested arc */}
        {invested > 0 && !isOverBudget && (
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#10b981"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference - investedDash }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
      </svg>
      <span
        className={`absolute text-[11px] font-bold tabular-nums ${
          isOverBudget ? "text-red-400" : "text-zinc-200"
        }`}
      >
        {displayPct}%
      </span>
    </div>
  );
}

interface PriceSparklineProps {
  /** Chronological prices from oldest -> newest (including current). */
  values: number[];
  width?: number;
  height?: number;
  showArea?: boolean;
  showDots?: boolean;
}

export function PriceSparkline({
  values,
  width = 84,
  height = 26,
  showArea = true,
  showDots = false,
}: PriceSparklineProps) {
  const gradientId = useId();

  if (values.length < 2) {
    return null;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const padX = showDots ? 4 : 2;
  const padY = showDots ? 4 : 3;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = values.map((val, idx) => {
    const x = padX + (idx / (values.length - 1)) * innerW;
    const y = padY + (1 - (val - min) / range) * innerH;
    return { x, y, val };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(
    1
  )} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(
    height - padY
  ).toFixed(1)} Z`;

  const first = values[0];
  const last = values[values.length - 1];
  const strokeColor =
    last < first - 0.01
      ? "#10b981"
      : last > first + 0.01
      ? "#f87171"
      : "#3b82f6";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
          <stop offset="100%" stopColor={strokeColor} stopOpacity={0.0} />
        </linearGradient>
      </defs>

      {showArea && <path d={areaPath} fill={`url(#${gradientId})`} />}

      <motion.path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.65, ease: "easeOut" }}
      />

      {showDots &&
        points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={i === points.length - 1 ? 3 : 2}
            fill={i === points.length - 1 ? strokeColor : "#18181b"}
            stroke={strokeColor}
            strokeWidth={1.5}
          />
        ))}
    </svg>
  );
}
