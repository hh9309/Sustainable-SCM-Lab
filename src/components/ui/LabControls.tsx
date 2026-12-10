import React from 'react';

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  hint?: string;
  onChange: (val: number) => void;
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  hint,
  onChange,
}) => {
  const displayVal = Number.isInteger(step) ? value.toFixed(0) : value.toFixed(2);
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-[13px] font-medium text-[#1F312A] truncate">{label}</label>
        <span className="font-mono text-[13px] font-semibold text-[#0D7A5F] tabular-nums shrink-0">
          {displayVal} <span className="text-[11px] font-normal text-[#5D6E67]">{unit}</span>
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="lab-slider w-full"
        aria-label={label}
      />
      {hint && <p className="text-[11px] text-[#6E7F78] leading-snug">{hint}</p>}
    </div>
  );
};

interface SlicerOption<T extends string> {
  value: T;
  label: string;
}

interface SlicerGroupProps<T extends string> {
  label?: string;
  options: SlicerOption<T>[];
  value: T;
  onChange: (val: T) => void;
  size?: 'sm' | 'md';
}

export function SlicerGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'md',
}: SlicerGroupProps<T>) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {label && <span className="text-xs font-medium text-[#5D6E67] shrink-0">{label}</span>}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg border border-[#E2E8E5]">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`whitespace-nowrap shrink-0 rounded-md font-medium transition-all duration-150 cursor-pointer ${
                size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]'
              } ${
                active
                  ? 'bg-white text-[#0D7A5F] shadow-xs border border-[#DCE4E0]'
                  : 'text-[#52645D] hover:text-[#14231D] border border-transparent'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface KpiItem {
  label: string;
  value: string;
  subtext: string;
  tone?: 'nominal' | 'info' | 'warning' | 'alert';
}

export const MetricStrip: React.FC<{ items: KpiItem[] }> = ({ items }) => {
  const toneClass = (tone?: KpiItem['tone']) => {
    switch (tone) {
      case 'nominal':
        return 'text-[#0D7A5F]';
      case 'info':
        return 'text-[#0284C7]';
      case 'warning':
        return 'text-[#B45309]';
      case 'alert':
        return 'text-[#DC2626]';
      default:
        return 'text-[#14231D]';
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-[#E2E8E5] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8E5]">
      {items.map((item) => (
        <div key={item.label} className="px-5 py-4 flex flex-col justify-between gap-1">
          <span className="text-xs font-medium text-[#5D6E67]">{item.label}</span>
          <span className={`text-2xl font-semibold tracking-tight tabular-nums ${toneClass(item.tone)}`}>
            {item.value}
          </span>
          <span className="text-xs text-[#6E7F78] tabular-nums">{item.subtext}</span>
        </div>
      ))}
    </div>
  );
};

export const SectionHeader: React.FC<{
  indexText: string;
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
}> = ({ indexText, title, subtitle, rightSlot }) => {
  return (
    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E5]">
      <div className="space-y-1 max-w-2xl">
        <div className="flex items-center gap-2 text-xs text-[#0D7A5F] font-medium">
          <span>{indexText}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#5D6E67]">实验模块</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#14231D] text-balance">
          {title}
        </h2>
        <p className="text-sm text-[#52645D] leading-relaxed">{subtitle}</p>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
};
