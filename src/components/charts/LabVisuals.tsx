import React, { useState } from 'react';

export interface BarSegment {
  label: string;
  value: number;
  color: string;
  unit?: string;
}

export const HorizontalStackedBar: React.FC<{
  segments: BarSegment[];
  height?: number;
  unit?: string;
}> = ({ segments, height = 28, unit = 'tCO2e' }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = Math.max(0.0001, segments.reduce((acc, s) => acc + Math.max(0, s.value), 0));

  return (
    <div className="space-y-3">
      <div
        className="w-full flex overflow-hidden rounded-lg bg-[#EEF2F0] border border-[#E2E8E5]"
        style={{ height }}
      >
        {segments.map((seg, idx) => {
          const pct = Math.max(0, (seg.value / total) * 100);
          return (
            <div
              key={seg.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{
                width: `${pct}%`,
                backgroundColor: seg.color,
                opacity: hoveredIdx === null || hoveredIdx === idx ? 1 : 0.45,
              }}
              className="h-full transition-all duration-150 cursor-pointer relative"
              title={`${seg.label}: ${seg.value.toFixed(1)} ${unit} (${pct.toFixed(1)}%)`}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {segments.map((seg, idx) => {
          const pct = (seg.value / total) * 100;
          const active = hoveredIdx === idx;
          return (
            <div
              key={seg.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`px-3 py-2 rounded-lg border transition-colors cursor-default ${
                active ? 'bg-[#F0F7F4] border-[#0D7A5F]/40' : 'bg-[#FAFBFB] border-[#E6ECE9]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs text-[#52645D]">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.label}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2 tabular-nums">
                <span className="font-mono text-sm font-semibold text-[#14231D]">
                  {seg.value.toFixed(1)}
                </span>
                <span className="text-[11px] text-[#6E7F78]">{pct.toFixed(1)}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface RadarAxis {
  label: string;
  value: number; // 0-100
  baseline?: number; // 0-100
}

export const RadarChartSvg: React.FC<{
  axes: RadarAxis[];
  size?: number;
  primaryColor?: string;
  baselineLabel?: string;
  primaryLabel?: string;
}> = ({
  axes,
  size = 280,
  primaryColor = '#0D7A5F',
  baselineLabel = '行业基准',
  primaryLabel = '当前方案',
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.34;
  const count = axes.length;
  const angleStep = (Math.PI * 2) / count;

  const pointAt = (idx: number, valPct: number) => {
    const angle = -Math.PI / 2 + idx * angleStep;
    const dist = (Math.max(0, Math.min(100, valPct)) / 100) * r;
    return {
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
    };
  };

  const toPolygon = (vals: number[]) =>
    vals
      .map((v, idx) => {
        const p = pointAt(idx, v);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  const rings = [25, 50, 75, 100];
  const hasBaseline = axes.some((a) => typeof a.baseline === 'number');

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
        {rings.map((ring) => (
          <polygon
            key={ring}
            points={toPolygon(axes.map(() => ring))}
            fill="none"
            stroke="#DDE5E1"
            strokeWidth={1}
            strokeDasharray={ring === 100 ? undefined : '3 3'}
          />
        ))}
        {axes.map((ax, idx) => {
          const outer = pointAt(idx, 100);
          const labelPt = pointAt(idx, 121);
          return (
            <g key={ax.label}>
              <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#DDE5E1" strokeWidth={1} />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[#43544D] text-[11px] font-medium"
              >
                {ax.label}
              </text>
            </g>
          );
        })}

        {hasBaseline && (
          <polygon
            points={toPolygon(axes.map((a) => a.baseline ?? 60))}
            fill="#94A3B8"
            fillOpacity={0.14}
            stroke="#64748B"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        )}

        <polygon
          points={toPolygon(axes.map((a) => a.value))}
          fill={primaryColor}
          fillOpacity={0.18}
          stroke={primaryColor}
          strokeWidth={2}
        />

        {axes.map((ax, idx) => {
          const pt = pointAt(idx, ax.value);
          return (
            <circle
              key={ax.label}
              cx={pt.x}
              cy={pt.y}
              r={3.5}
              fill="#FFFFFF"
              stroke={primaryColor}
              strokeWidth={2}
            />
          );
        })}
      </svg>

      <div className="flex items-center gap-5 text-xs text-[#52645D] mt-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: primaryColor }} />
          {primaryLabel}
        </span>
        {hasBaseline && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t border-dashed border-[#64748B] inline-block" />
            {baselineLabel}
          </span>
        )}
      </div>
    </div>
  );
};

export interface LineSeries {
  name: string;
  color: string;
  dashed?: boolean;
  values: number[];
}

export const MultiLineChartSvg: React.FC<{
  xLabels: string[];
  series: LineSeries[];
  yUnit?: string;
  unitPrefix?: string;
  height?: number;
}> = ({ xLabels, series, yUnit = 'tCO2e', unitPrefix = '单位', height = 240 }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 620;
  const padL = 54;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = series.flatMap((s) => s.values);
  const rawMin = Math.min(...allVals, 0);
  const rawMax = Math.max(...allVals, 10);
  const minY = rawMin < 0 ? rawMin * 1.1 : 0;
  const maxY = rawMax * 1.12;
  const spanY = Math.max(1, maxY - minY);

  const xPos = (i: number) =>
    xLabels.length <= 1 ? padL + plotW / 2 : padL + (i / (xLabels.length - 1)) * plotW;
  const yPos = (v: number) => padT + plotH - ((v - minY) / spanY) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minY + t * spanY);

  return (
    <div className="space-y-3">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[480px] h-auto select-none">
          {yTicks.map((tick, idx) => {
            const y = yPos(tick);
            return (
              <g key={idx}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E8EEEC" strokeWidth={1} />
                <text
                  x={padL - 8}
                  y={y}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-[#6E7F78] text-[10px] font-mono tabular-nums"
                >
                  {tick >= 1000 ? `${(tick / 1000).toFixed(1)}k` : tick.toFixed(0)}
                </text>
              </g>
            );
          })}

          {xLabels.map((lbl, i) => (
            <text
              key={lbl}
              x={xPos(i)}
              y={height - 12}
              textAnchor="middle"
              className="fill-[#5D6E67] text-[10px] font-mono"
            >
              {lbl}
            </text>
          ))}

          <text x={padL} y={10} className="fill-[#6E7F78] text-[10px]">
            {unitPrefix}: {yUnit}
          </text>

          {series.map((s) => {
            const pathD = s.values
              .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(v).toFixed(1)}`)
              .join(' ');
            return (
              <g key={s.name}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2.2}
                  strokeDasharray={s.dashed ? '5 4' : undefined}
                />
                {s.values.map((v, i) => (
                  <circle
                    key={i}
                    cx={xPos(i)}
                    cy={yPos(v)}
                    r={hoverIdx === i ? 4.5 : 3}
                    fill="#FFFFFF"
                    stroke={s.color}
                    strokeWidth={2}
                  />
                ))}
              </g>
            );
          })}

          {hoverIdx !== null && (
            <line
              x1={xPos(hoverIdx)}
              y1={padT}
              x2={xPos(hoverIdx)}
              y2={padT + plotH}
              stroke="#0D7A5F"
              strokeOpacity={0.35}
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          )}

          {xLabels.map((lbl, i) => {
            const colW = plotW / Math.max(1, xLabels.length);
            return (
              <rect
                key={lbl}
                x={xPos(i) - colW / 2}
                y={padT}
                width={colW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-crosshair"
              />
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5 text-[#43544D]">
              <span
                className="w-3.5 h-0.5 inline-block"
                style={{
                  backgroundColor: s.dashed ? 'transparent' : s.color,
                  borderTop: s.dashed ? `2px dashed ${s.color}` : undefined,
                }}
              />
              {s.name}
            </span>
          ))}
        </div>
        {hoverIdx !== null && (
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#14231D] bg-[#F2F6F4] px-2.5 py-1 rounded-md border border-[#E2E8E5] tabular-nums">
            <span className="font-semibold text-[#0D7A5F]">{xLabels[hoverIdx]}</span>
            {series.map((s) => (
              <span key={s.name}>
                {s.name}: {s.values[hoverIdx]?.toFixed(1)}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export interface TornadoItem {
  label: string;
  lowDelta: number; // change when parameter reduced (-20%)
  highDelta: number; // change when parameter increased (+20%)
}

export const TornadoSensitivityChart: React.FC<{
  items: TornadoItem[];
  unit?: string;
}> = ({ items, unit = '%' }) => {
  const maxAbs = Math.max(
    1,
    ...items.map((it) => Math.max(Math.abs(it.lowDelta), Math.abs(it.highDelta)))
  );

  return (
    <div className="space-y-3">
      {items.map((it) => {
        const leftVal = Math.min(it.lowDelta, it.highDelta);
        const rightVal = Math.max(it.lowDelta, it.highDelta);
        const leftPct = Math.min(48, (Math.abs(Math.min(0, leftVal)) / maxAbs) * 48);
        const rightPct = Math.min(48, (Math.max(0, rightVal) / maxAbs) * 48);
        return (
          <div key={it.label} className="grid grid-cols-12 items-center gap-3 text-xs">
            <span className="col-span-4 sm:col-span-3 text-[#33443D] font-medium truncate">
              {it.label}
            </span>
            <div className="col-span-5 sm:col-span-6 relative h-6 bg-[#F2F5F3] rounded flex items-center">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#B9C5BF]" />
              {leftPct > 0 && (
                <div
                  className="absolute right-1/2 h-3.5 bg-[#0D7A5F] rounded-l-sm transition-all duration-200"
                  style={{ width: `${leftPct}%` }}
                />
              )}
              {rightPct > 0 && (
                <div
                  className="absolute left-1/2 h-3.5 bg-[#D97706] rounded-r-sm transition-all duration-200"
                  style={{ width: `${rightPct}%` }}
                />
              )}
            </div>
            <div className="col-span-3 text-right font-mono text-[11px] tabular-nums text-[#52645D]">
              <span className="text-[#0D7A5F]">{leftVal.toFixed(1)}</span>
              {' / '}
              <span className="text-[#B45309]">+{rightVal.toFixed(1)}</span>
              {unit}
            </div>
          </div>
        );
      })}
      <div className="flex items-center justify-end gap-4 text-[11px] text-[#5D6E67] pt-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#0D7A5F]" /> 降碳/减负方向
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706]" /> 增排/增量方向
        </span>
      </div>
    </div>
  );
};

export interface QuadrantPoint {
  id: string;
  name: string;
  price: number;
  carbon: number;
  esg: number;
  selected: boolean;
  focused: boolean;
}

export const SupplierQuadrantSvg: React.FC<{
  points: QuadrantPoint[];
  onSelectPoint: (id: string) => void;
}> = ({ points, onSelectPoint }) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const width = 560;
  const height = 240;
  const padL = 52;
  const padR = 24;
  const padT = 20;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const minP = Math.min(...points.map((p) => p.price)) - 6;
  const maxP = Math.max(...points.map((p) => p.price)) + 6;
  const minC = Math.max(0, Math.min(...points.map((p) => p.carbon)) - 1.5);
  const maxC = Math.max(...points.map((p) => p.carbon)) + 2.0;

  const xPos = (p: number) => padL + ((p - minP) / Math.max(1, maxP - minP)) * plotW;
  const yPos = (c: number) => padT + plotH - ((c - minC) / Math.max(1, maxC - minC)) * plotH;

  const midP = (minP + maxP) / 2;
  const midC = (minC + maxC) / 2;

  const hovered = points.find((p) => p.id === hoveredId) ?? points.find((p) => p.focused) ?? points[0];

  return (
    <div className="space-y-3">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[440px] h-auto select-none">
          {/* Quadrant optimal highlight (low carbon, low-to-mid price) */}
          <rect
            x={padL}
            y={yPos(midC)}
            width={xPos(midP) - padL}
            height={padT + plotH - yPos(midC)}
            fill="#0D7A5F"
            fillOpacity={0.05}
          />
          <text x={padL + 8} y={padT + plotH - 8} className="fill-[#0D7A5F] text-[10px] font-medium">
            优选象限（低成本 · 低碳强）
          </text>

          {/* Threshold lines */}
          <line
            x1={xPos(midP)}
            y1={padT}
            x2={xPos(midP)}
            y2={padT + plotH}
            stroke="#CBD5E1"
            strokeDasharray="4 3"
          />
          <line
            x1={padL}
            y1={yPos(midC)}
            x2={width - padR}
            y2={yPos(midC)}
            stroke="#CBD5E1"
            strokeDasharray="4 3"
          />

          {/* Outer border */}
          <rect
            x={padL}
            y={padT}
            width={plotW}
            height={plotH}
            fill="none"
            stroke="#E2E8E5"
            strokeWidth={1}
          />

          {/* Axis labels */}
          <text x={padL + plotW / 2} y={height - 8} textAnchor="middle" className="fill-[#5D6E67] text-[10px]">
            采购单价 (元/件) →
          </text>
          <text
            x={14}
            y={padT + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90, 14, ${padT + plotH / 2})`}
            className="fill-[#5D6E67] text-[10px]"
          >
            碳强度 (kgCO2e/件) →
          </text>

          {/* Data bubbles */}
          {points.map((pt) => {
            const cx = xPos(pt.price);
            const cy = yPos(pt.carbon);
            const r = 6 + (pt.esg / 100) * 6;
            const fill = pt.selected ? '#0D7A5F' : '#94A3B8';
            return (
              <g
                key={pt.id}
                onMouseEnter={() => setHoveredId(pt.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectPoint(pt.id)}
                className="cursor-pointer"
              >
                {pt.focused && (
                  <circle cx={cx} cy={cy} r={r + 4} fill="none" stroke="#0284C7" strokeWidth={1.8} />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={fill}
                  fillOpacity={pt.selected ? 0.85 : 0.6}
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
                <text
                  x={cx}
                  y={cy - r - 4}
                  textAnchor="middle"
                  className="fill-[#14231D] text-[10px] font-medium"
                >
                  {pt.name.slice(0, 4)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52645D] bg-[#F7F9F8] px-3 py-2 rounded-lg border border-[#E6ECE9]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0D7A5F]" /> 已入选组合
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]" /> 备选池
          </span>
        </div>
        {hovered && (
          <span className="font-mono text-[11px] text-[#14231D] tabular-nums">
            {hovered.name} · ¥{hovered.price} · {hovered.carbon} kg · ESG {hovered.esg}
          </span>
        )}
      </div>
    </div>
  );
};

export interface WaterfallStep {
  label: string;
  value: number; // positive adds, negative subtracts, or total
  isTotal?: boolean;
  color: string;
}

export const CarbonWaterfallSvg: React.FC<{
  steps: WaterfallStep[];
  benchmarkTons: number;
}> = ({ steps, benchmarkTons }) => {
  const width = 660;
  const height = 240;
  const padL = 56;
  const padR = 20;
  const padT = 26;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  let running = 0;
  const bars = steps.map((st) => {
    if (st.isTotal) {
      return { ...st, start: 0, end: st.value };
    }
    const start = running;
    const end = running + st.value;
    running = end;
    return { ...st, start, end };
  });

  const maxY = Math.max(
    benchmarkTons * 1.08,
    ...bars.map((b) => Math.max(b.start, b.end))
  ) * 1.1;
  const yPos = (v: number) => padT + plotH - (Math.max(0, v) / Math.max(1, maxY)) * plotH;

  const slotW = plotW / Math.max(1, bars.length);
  const barW = Math.min(48, slotW * 0.56);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * maxY);

  return (
    <div className="space-y-2">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[500px] h-auto select-none">
          {ticks.map((tk, i) => {
            const y = yPos(tk);
            return (
              <g key={i}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#EEF2F0" strokeWidth={1} />
                <text
                  x={padL - 8}
                  y={y}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-[#6E7F78] text-[10px] font-mono tabular-nums"
                >
                  {tk >= 1000 ? `${(tk / 1000).toFixed(1)}k` : tk.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Industry Benchmark Line */}
          <line
            x1={padL}
            y1={yPos(benchmarkTons)}
            x2={width - padR}
            y2={yPos(benchmarkTons)}
            stroke="#DC2626"
            strokeWidth={1.3}
            strokeDasharray="5 3"
          />
          <text
            x={width - padR - 4}
            y={yPos(benchmarkTons) - 6}
            textAnchor="end"
            className="fill-[#DC2626] text-[10px] font-medium tabular-nums"
          >
            行业基准总量: {benchmarkTons.toFixed(0)} tCO2e
          </text>

          {bars.map((b, idx) => {
            const cx = padL + slotW * idx + slotW / 2;
            const yTop = yPos(Math.max(b.start, b.end));
            const yBot = yPos(Math.min(b.start, b.end));
            const rectH = Math.max(3, yBot - yTop);

            return (
              <g key={b.label}>
                {/* Connector from previous step */}
                {idx > 0 && !b.isTotal && (
                  <line
                    x1={padL + slotW * (idx - 1) + slotW / 2 + barW / 2}
                    y1={yPos(b.start)}
                    x2={cx - barW / 2}
                    y2={yPos(b.start)}
                    stroke="#CBD5E1"
                    strokeDasharray="2 2"
                  />
                )}
                <rect
                  x={cx - barW / 2}
                  y={yTop}
                  width={barW}
                  height={rectH}
                  rx={4}
                  fill={b.color}
                  fillOpacity={0.88}
                />
                <text
                  x={cx}
                  y={yTop - 6}
                  textAnchor="middle"
                  className="fill-[#14231D] text-[10px] font-mono font-semibold tabular-nums"
                >
                  {b.isTotal ? b.value.toFixed(0) : (b.value >= 0 ? `+${b.value.toFixed(0)}` : b.value.toFixed(0))}
                </text>
                <text
                  x={cx}
                  y={height - 16}
                  textAnchor="middle"
                  className="fill-[#43544D] text-[10px]"
                >
                  {b.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
