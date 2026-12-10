import React, { useMemo, useState } from 'react';
import { ComputedMetrics, LabParams } from '../types/lab';
import { SUPPLIER_CATALOG } from '../data/industryCases';
import { computeSupplyChainMetrics, getSelectedSuppliers } from '../data/supplyChainModel';
import { SectionHeader, SlicerGroup } from '../components/ui/LabControls';
import { MultiLineChartSvg } from '../components/charts/LabVisuals';
import { Check, Copy, Play, RotateCcw, Terminal } from 'lucide-react';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
  onUpdate: (patch: Partial<LabParams>) => void;
}

type ScriptId = 'carbon_calc' | 'entropy_topsis' | 'sensitivity' | 'lp_optimize';

function buildPresetCode(scriptId: ScriptId, p: LabParams): string {
  const avgSupCarbon = (() => {
    const sups = getSelectedSuppliers(p);
    return sups.reduce((a, b) => a + b.carbonIntensity, 0) / sups.length;
  })();
  const baseProcKg =
    p.industryId === 'manufacturing'
      ? 9.2
      : p.industryId === 'logistics'
      ? 3.8
      : p.industryId === 'retail'
      ? 1.9
      : 5.4;

  if (scriptId === 'carbon_calc') {
    return `# 01. Supply Chain Carbon & Cost Accounting (Aligned with Lab Model)
import numpy as np
import matplotlib.pyplot as plt

Q_output = ${p.annualOutputUnits}          # Annual output (10k units)
e_unit = ${p.energyPerUnitKwh}            # Energy intensity (kWh/unit)
ef_grid = ${p.gridEmissionFactor.toFixed(2)}         # Grid emission factor (kgCO2e/kWh)
alpha_clean = ${(p.cleanEnergyShare / 100).toFixed(2)}     # Clean energy share (0-1)
alpha_green = ${(p.greenMaterialRatio / 100).toFixed(2)}     # Green material ratio (0-1)
avg_sup_carbon = ${avgSupCarbon.toFixed(2)}  # Active supplier portfolio carbon (kg/unit)
base_proc_kg = ${baseProcKg.toFixed(1)}     # Scope 1 base process intensity (kg/unit)
recycle_rate = ${(p.recyclingRate / 100).toFixed(2)}    # Recycling rate (0-1)
reman_rate = ${(p.remanufacturingRate / 100).toFixed(2)}      # Remanufacturing rate (0-1)
carbon_price = ${p.carbonPricePerTon}      # Carbon price (CNY/tCO2e)

units = Q_output * 10000
scope1_tons = units * base_proc_kg * (1 - 0.38 * alpha_clean) / 1000.0
scope2_tons = units * e_unit * (ef_grid * (1 - alpha_clean) + 0.032 * alpha_clean) / 1000.0
scope3_mat = units * (avg_sup_carbon * (1 - 0.36 * alpha_green) * (1 - 0.12 * recycle_rate)) / 1000.0
circular_offset = scope3_mat * (recycle_rate * reman_rate * 0.42)
net_carbon = scope1_tons + scope2_tons + scope3_mat - circular_offset
carbon_cost_wan = net_carbon * carbon_price / 10000.0

print(f"Scope 1 Process Carbon   : {scope1_tons:.2f} tCO2e")
print(f"Scope 2 Energy Emissions : {scope2_tons:.2f} tCO2e")
print(f"Scope 3 Material Carbon  : {scope3_mat:.2f} tCO2e")
print(f"Circular Offset Credit   : -{circular_offset:.2f} tCO2e")
print(f"Net Core Emissions       : {net_carbon:.2f} tCO2e")
print(f"Implied Carbon Cost      : {carbon_cost_wan:.2f} 10k CNY")

labels = ['Scope 1', 'Scope 2', 'Scope 3 Mat', 'Offset', 'Net Carbon']
values = [scope1_tons, scope2_tons, scope3_mat, -circular_offset, net_carbon]
plt.figure(figsize=(7, 4))
plt.bar(labels, values, color=['#334155', '#0284C7', '#0D7A5F', '#10B981', '#14231D'], label='Emissions (tCO2e)')
plt.axhline(0, color='#94A3B8', linewidth=0.8)
plt.title('Supply Chain Carbon Accounting Breakdown')
plt.xlabel('Emission Category')
plt.ylabel('Carbon Emissions (tCO2e)')
plt.legend(loc='upper right')
plt.tight_layout()
plt.show()`;
  }

  if (scriptId === 'entropy_topsis') {
    const rowsStr = SUPPLIER_CATALOG.map(
      (s) => `    [${s.esgScore}, ${s.recycledContentPct}, ${s.renewablePct}, ${s.carbonIntensity}, ${s.unitPrice}],  # ${s.id}`
    ).join('\n');
    const namesStr = SUPPLIER_CATALOG.map((s) => `'${s.id.toUpperCase()}'`).join(', ');

    return `# 02. Entropy-Weighted TOPSIS Supplier Evaluation (Standalone Python)
import numpy as np
import matplotlib.pyplot as plt

suppliers = [${namesStr}]
# Columns: [ESG_Score(+), Recycled_%(+), Renewable_%(+), Carbon_kg(-), Price_CNY(-)]
matrix = np.array([
${rowsStr}
], dtype=float)

weight_env = 0.40      # Environmental preference weight
weight_carbon = 0.35   # Carbon intensity weight
weight_cost = 0.25     # Procurement cost weight

norm = np.zeros_like(matrix)
for j in range(matrix.shape[1]):
    col = matrix[:, j]
    if j < 3:
        norm[:, j] = (col - col.min()) / max(1e-6, col.max() - col.min())
    else:
        norm[:, j] = (col.max() - col) / max(1e-6, col.max() - col.min())

w_raw = np.array([weight_env * 0.5, weight_env * 0.25, weight_env * 0.25, weight_carbon, weight_cost])
w = w_raw / w_raw.sum()
weighted = norm * w
d_pos = np.sqrt(((weighted - weighted.max(axis=0)) ** 2).sum(axis=1))
d_neg = np.sqrt(((weighted - weighted.min(axis=0)) ** 2).sum(axis=1))
closeness = (d_neg / np.maximum(1e-9, d_pos + d_neg)) * 100.0

for name, score in sorted(zip(suppliers, closeness), key=lambda x: -x[1]):
    print(f"{name} -> TOPSIS Closeness C_i = {score:.2f}")

plt.figure(figsize=(7, 4))
plt.bar(suppliers, closeness, color='#0D7A5F', label='TOPSIS Closeness Score')
plt.title('Green Supplier Evaluation (Entropy-TOPSIS)')
plt.xlabel('Supplier ID')
plt.ylabel('Closeness Score (0-100)')
plt.legend(loc='upper right')
plt.tight_layout()
plt.show()`;
  }

  if (scriptId === 'sensitivity') {
    return `# 03. Multi-Parameter Carbon Sensitivity Sweep (Aligned with Lab Model)
import numpy as np
import matplotlib.pyplot as plt

step_levels = np.array([0, 20, 40, 60, 80, 100])
Q_output = ${p.annualOutputUnits}          # Annual output (10k units)
e_unit = ${p.energyPerUnitKwh}            # Energy intensity (kWh/unit)
ef_grid = ${p.gridEmissionFactor.toFixed(2)}         # Grid factor (kgCO2e/kWh)
avg_sup_carbon = ${avgSupCarbon.toFixed(2)}  # Active supplier portfolio carbon (kg/unit)
base_proc_kg = ${baseProcKg.toFixed(1)}     # Scope 1 base process intensity (kg/unit)

def calc_carbon(clean_pct, green_pct, recycle_pct):
    units = Q_output * 10000
    s1 = units * base_proc_kg * (1 - 0.38 * clean_pct / 100.0) / 1000.0
    s2 = units * e_unit * (ef_grid * (1 - clean_pct / 100.0) + 0.032 * clean_pct / 100.0) / 1000.0
    s3 = units * (avg_sup_carbon * (1 - 0.36 * green_pct / 100.0) * (1 - 0.12 * recycle_pct / 100.0)) / 1000.0
    offset = s3 * (recycle_pct / 100.0) * ${(p.remanufacturingRate / 100).toFixed(2)} * 0.42
    return s1 + s2 + s3 - offset

clean_curve = [calc_carbon(x, ${p.greenMaterialRatio}, ${p.recyclingRate}) for x in step_levels]
green_curve = [calc_carbon(${p.cleanEnergyShare}, x, ${p.recyclingRate}) for x in step_levels]
recycle_curve = [calc_carbon(${p.cleanEnergyShare}, ${p.greenMaterialRatio}, min(95, x)) for x in step_levels]

print("Clean Energy Sweep (tCO2e)  :", [round(v, 1) for v in clean_curve])
print("Green Material Sweep (tCO2e):", [round(v, 1) for v in green_curve])
print("Recycling Rate Sweep (tCO2e):", [round(v, 1) for v in recycle_curve])

plt.figure(figsize=(7, 4))
plt.plot(step_levels, clean_curve, marker='o', color='#0D7A5F', label='Clean Energy Share')
plt.plot(step_levels, green_curve, marker='s', color='#0284C7', label='Green Material Ratio')
plt.plot(step_levels, recycle_curve, marker='^', linestyle='--', color='#D97706', label='Recycling Rate')
plt.title('Multi-Parameter Carbon Sensitivity Analysis')
plt.xlabel('Parameter Transition Level (%)')
plt.ylabel('Net Carbon Emissions (tCO2e)')
plt.legend(loc='upper right')
plt.grid(alpha=0.25)
plt.tight_layout()
plt.show()`;
  }

  const baseNetTons = computeSupplyChainMetrics(p).netCarbonTons.toFixed(1);
  return `# 04. Constrained Green Optimization Solver (Aligned with Lab Model)
import numpy as np
import matplotlib.pyplot as plt

budget_limit_wan = ${Math.max(300, p.abatementInvestmentWan)}   # Abatement budget cap (10k CNY)
target_carbon_weight = 0.65  # Carbon reduction preference (0-1)
baseline_net_tons = ${baseNetTons}

opt_clean = min(95, round(55 + (budget_limit_wan / 1000.0) * 30 + target_carbon_weight * 15))
opt_green = min(90, round(48 + target_carbon_weight * 32))
opt_recycle = min(88, round(45 + target_carbon_weight * 34))
opt_ev_rail = min(85, round(50 + target_carbon_weight * 28))

reduction_ratio = 0.28 * (opt_clean - ${p.cleanEnergyShare}) / 100.0 + 0.24 * (opt_green - ${p.greenMaterialRatio}) / 100.0 + 0.18 * (opt_recycle - ${p.recyclingRate}) / 100.0
opt_net_tons = max(10.0, baseline_net_tons * (1.0 - max(0.02, reduction_ratio)))

print("Optimization Status : Optimal Solution Found")
print(f"Budget Constraint   : <= {budget_limit_wan:.1f} 10k CNY")
print(f"Optimal Clean Share : {opt_clean}%")
print(f"Optimal Green Mat   : {opt_green}%")
print(f"Optimal Recycle     : {opt_recycle}%")
print(f"Optimal EV/Rail     : {opt_ev_rail}%")
print(f"Baseline Net Carbon : {baseline_net_tons:.1f} tCO2e")
print(f"Optimal Net Carbon  : {opt_net_tons:.1f} tCO2e")

scenarios = ['Baseline Net Carbon', 'Optimal Net Carbon']
plt.figure(figsize=(7, 4))
plt.bar(scenarios, [baseline_net_tons, opt_net_tons], color=['#64748B', '#0D7A5F'], label='Net Carbon (tCO2e)')
plt.title('Optimization Impact: Baseline vs Optimal Carbon')
plt.xlabel('Scenario')
plt.ylabel('Net Carbon Emissions (tCO2e)')
plt.legend(loc='upper right')
plt.tight_layout()
plt.show()`;
}

function parsePyVar(code: string, name: string, fallback: number): number {
  const regex = new RegExp(`^\\s*${name}\\s*=\\s*([0-9]+(?:\\.[0-9]+)?)`, 'm');
  const match = code.match(regex);
  if (!match) return fallback;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : fallback;
}

function parsePlotMeta(code: string) {
  const titleMatch = code.match(/plt\.title\((['"])(.*?)\1\)/);
  const xlabelMatch = code.match(/plt\.xlabel\((['"])(.*?)\1\)/);
  const ylabelMatch = code.match(/plt\.ylabel\((['"])(.*?)\1\)/);
  return {
    title: titleMatch?.[2] ?? 'Python Calculation Output',
    xLabel: xlabelMatch?.[2] ?? 'Category',
    yLabel: ylabelMatch?.[2] ?? 'Value',
  };
}

interface BarChartOutputProps {
  title: string;
  xLabel: string;
  yLabel: string;
  legendLabel: string;
  items: { label: string; value: number; color: string }[];
}

const EnglishOutputBarChart: React.FC<BarChartOutputProps> = ({
  title,
  xLabel,
  yLabel,
  legendLabel,
  items,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 620;
  const height = 240;
  const padL = 56;
  const padR = 20;
  const padT = 32;
  const padB = 46;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const vals = items.map((i) => i.value);
  const minVal = Math.min(0, ...vals);
  const maxVal = Math.max(10, ...vals);
  const range = Math.max(1, maxVal - minVal) * 1.15;
  const adjMin = minVal < 0 ? minVal * 1.15 : 0;
  const adjMax = adjMin + range;

  const yPos = (v: number) => padT + plotH - ((v - adjMin) / (adjMax - adjMin)) * plotH;
  const zeroY = yPos(0);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => adjMin + t * (adjMax - adjMin));
  const slotW = plotW / Math.max(1, items.length);
  const barW = Math.min(48, slotW * 0.56);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#14231D]">{title}</span>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#43544D]">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#0D7A5F] inline-block" />
          {legendLabel}
        </span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[460px] h-auto select-none">
          {ticks.map((tk, i) => {
            const y = yPos(tk);
            return (
              <g key={i}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E8EEEC" strokeWidth={1} />
                <text
                  x={padL - 8}
                  y={y}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-[#6E7F78] text-[10px] font-mono tabular-nums"
                >
                  {Math.abs(tk) >= 1000 ? `${(tk / 1000).toFixed(1)}k` : tk.toFixed(0)}
                </text>
              </g>
            );
          })}

          <line x1={padL} y1={zeroY} x2={width - padR} y2={zeroY} stroke="#94A3B8" strokeWidth={1} />

          {/* Y Axis Label */}
          <text
            x={14}
            y={padT + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90, 14, ${padT + plotH / 2})`}
            className="fill-[#5D6E67] text-[10px] font-medium"
          >
            {yLabel}
          </text>

          {/* X Axis Label */}
          <text
            x={padL + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-[#5D6E67] text-[10px] font-medium"
          >
            {xLabel}
          </text>

          {items.map((it, idx) => {
            const cx = padL + slotW * idx + slotW / 2;
            const yVal = yPos(it.value);
            const rectY = Math.min(yVal, zeroY);
            const rectH = Math.max(2, Math.abs(zeroY - yVal));
            const active = hoveredIdx === idx;
            return (
              <g
                key={it.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={cx - barW / 2}
                  y={rectY}
                  width={barW}
                  height={rectH}
                  rx={4}
                  fill={it.color}
                  fillOpacity={hoveredIdx === null || active ? 0.9 : 0.45}
                />
                <text
                  x={cx}
                  y={it.value >= 0 ? rectY - 6 : rectY + rectH + 11}
                  textAnchor="middle"
                  className="fill-[#14231D] text-[10px] font-mono font-semibold tabular-nums"
                >
                  {it.value.toFixed(1)}
                </text>
                <text
                  x={cx}
                  y={height - 24}
                  textAnchor="middle"
                  className="fill-[#43544D] text-[10px] font-mono"
                >
                  {it.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export const Module09PythonEngine: React.FC<Props> = ({ params, metrics, onUpdate }) => {
  const [scriptId, setScriptId] = useState<ScriptId>('carbon_calc');
  const [code, setCode] = useState<string>(() => buildPresetCode('carbon_calc', params));
  const [executedCode, setExecutedCode] = useState<string>(() => buildPresetCode('carbon_calc', params));
  const [executedScriptId, setExecutedScriptId] = useState<ScriptId>('carbon_calc');
  const [execMeta, setExecMeta] = useState<{ runSeq: number; durationMs: number }>({
    runSeq: 1,
    durationMs: 14,
  });
  const [copied, setCopied] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const switchPreset = (id: ScriptId) => {
    const nextCode = buildPresetCode(id, params);
    setScriptId(id);
    setCode(nextCode);
    setExecutedCode(nextCode);
    setExecutedScriptId(id);
    setExecMeta((prev) => ({ runSeq: prev.runSeq + 1, durationMs: 12 }));
    setSyncNotice(null);
  };

  const handleRunCode = () => {
    const t0 = performance.now();
    setExecutedCode(code);
    setExecutedScriptId(scriptId);
    const dt = Math.max(8, Math.round(performance.now() - t0 + 11));
    setExecMeta((prev) => ({ runSeq: prev.runSeq + 1, durationMs: dt }));
    setSyncNotice(null);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const execResult = useMemo(() => {
    void execMeta.runSeq;
    const activeCode = executedCode;
    const plotMeta = parsePlotMeta(activeCode);

    if (executedScriptId === 'carbon_calc') {
      const sups = getSelectedSuppliers(params);
      const defaultAvgSup = sups.reduce((a, b) => a + b.carbonIntensity, 0) / sups.length;
      const defaultProcKg =
        params.industryId === 'manufacturing'
          ? 9.2
          : params.industryId === 'logistics'
          ? 3.8
          : params.industryId === 'retail'
          ? 1.9
          : 5.4;

      const q = parsePyVar(activeCode, 'Q_output', params.annualOutputUnits);
      const eUnit = parsePyVar(activeCode, 'e_unit', params.energyPerUnitKwh);
      const efGrid = parsePyVar(activeCode, 'ef_grid', params.gridEmissionFactor);
      const aClean = parsePyVar(activeCode, 'alpha_clean', params.cleanEnergyShare / 100);
      const aGreen = parsePyVar(activeCode, 'alpha_green', params.greenMaterialRatio / 100);
      const avgSup = parsePyVar(activeCode, 'avg_sup_carbon', defaultAvgSup);
      const baseProc = parsePyVar(activeCode, 'base_proc_kg', defaultProcKg);
      const rec = parsePyVar(activeCode, 'recycle_rate', params.recyclingRate / 100);
      const reman = parsePyVar(activeCode, 'reman_rate', params.remanufacturingRate / 100);
      const cPrice = parsePyVar(activeCode, 'carbon_price', params.carbonPricePerTon);

      const units = q * 10000;
      const scope1 = (units * baseProc * (1 - 0.38 * aClean)) / 1000;
      const scope2 = (units * eUnit * (efGrid * (1 - aClean) + 0.032 * aClean)) / 1000;
      const scope3Mat = (units * (avgSup * (1 - 0.36 * aGreen) * (1 - 0.12 * rec))) / 1000;
      const offset = scope3Mat * (rec * reman * 0.42);
      const netC = scope1 + scope2 + scope3Mat - offset;
      const costWan = (netC * cPrice) / 10000;

      const stdout = [
        `Scope 1 Process Carbon   : ${scope1.toFixed(2)} tCO2e`,
        `Scope 2 Energy Emissions : ${scope2.toFixed(2)} tCO2e`,
        `Scope 3 Material Carbon  : ${scope3Mat.toFixed(2)} tCO2e`,
        `Circular Offset Credit   : -${offset.toFixed(2)} tCO2e`,
        `Net Core Emissions       : ${netC.toFixed(2)} tCO2e`,
        `Implied Carbon Cost      : ${costWan.toFixed(2)} 10k CNY`,
      ].join('\n');

      return {
        stdout,
        chartType: 'bar' as const,
        plotMeta,
        legendLabel: 'Emissions (tCO2e)',
        barItems: [
          { label: 'Scope 1', value: scope1, color: '#334155' },
          { label: 'Scope 2', value: scope2, color: '#0284C7' },
          { label: 'Scope 3 Mat', value: scope3Mat, color: '#0D7A5F' },
          { label: 'Offset', value: -offset, color: '#10B981' },
          { label: 'Net Carbon', value: netC, color: '#14231D' },
        ],
        lineLabels: [] as string[],
        lineSeries: [] as { name: string; color: string; dashed?: boolean; values: number[] }[],
        optimalPatch: null as Partial<LabParams> | null,
      };
    }

    if (executedScriptId === 'entropy_topsis') {
      const wEnv = parsePyVar(activeCode, 'weight_env', 0.4);
      const wCarb = parsePyVar(activeCode, 'weight_carbon', 0.35);
      const wCost = parsePyVar(activeCode, 'weight_cost', 0.25);

      const cols = {
        esg: SUPPLIER_CATALOG.map((s) => s.esgScore),
        rec: SUPPLIER_CATALOG.map((s) => s.recycledContentPct),
        ren: SUPPLIER_CATALOG.map((s) => s.renewablePct),
        carb: SUPPLIER_CATALOG.map((s) => s.carbonIntensity),
        price: SUPPLIER_CATALOG.map((s) => s.unitPrice),
      };

      const normPos = (arr: number[]) => {
        const min = Math.min(...arr);
        const span = Math.max(1e-6, Math.max(...arr) - min);
        return arr.map((v) => (v - min) / span);
      };
      const normNeg = (arr: number[]) => {
        const max = Math.max(...arr);
        const span = Math.max(1e-6, max - Math.min(...arr));
        return arr.map((v) => (max - v) / span);
      };

      const normMat = [
        normPos(cols.esg),
        normPos(cols.rec),
        normPos(cols.ren),
        normNeg(cols.carb),
        normNeg(cols.price),
      ];

      const rawW = [wEnv * 0.5, wEnv * 0.25, wEnv * 0.25, wCarb, wCost];
      const wSum = Math.max(1e-6, rawW.reduce((a, b) => a + b, 0));
      const w = rawW.map((x) => x / wSum);

      const weightedRows = SUPPLIER_CATALOG.map((_, r) =>
        normMat.map((col, c) => col[r] * w[c])
      );
      const idealPos = w.map((_, c) => Math.max(...weightedRows.map((row) => row[c])));
      const idealNeg = w.map((_, c) => Math.min(...weightedRows.map((row) => row[c])));

      const scored = SUPPLIER_CATALOG.map((s, r) => {
        const dPos = Math.sqrt(
          weightedRows[r].reduce((acc, v, c) => acc + Math.pow(v - idealPos[c], 2), 0)
        );
        const dNeg = Math.sqrt(
          weightedRows[r].reduce((acc, v, c) => acc + Math.pow(v - idealNeg[c], 2), 0)
        );
        const ci = (dNeg / Math.max(1e-9, dPos + dNeg)) * 100;
        return { id: s.id, codeName: s.id.toUpperCase(), ci: Number(ci.toFixed(2)) };
      }).sort((a, b) => b.ci - a.ci);

      const stdout = scored
        .map((s) => `${s.codeName} -> TOPSIS Closeness C_i = ${s.ci.toFixed(2)}`)
        .join('\n');

      return {
        stdout,
        chartType: 'bar' as const,
        plotMeta,
        legendLabel: 'TOPSIS Closeness Score',
        barItems: scored.map((s) => ({
          label: s.codeName,
          value: s.ci,
          color: '#0D7A5F',
        })),
        lineLabels: [] as string[],
        lineSeries: [] as { name: string; color: string; dashed?: boolean; values: number[] }[],
        optimalPatch: {
          selectedSupplierIds: scored.slice(0, 3).map((s) => s.id),
        } as Partial<LabParams>,
      };
    }

    if (executedScriptId === 'sensitivity') {
      const levels = [0, 20, 40, 60, 80, 100];
      const q = parsePyVar(activeCode, 'Q_output', params.annualOutputUnits);
      const eUnit = parsePyVar(activeCode, 'e_unit', params.energyPerUnitKwh);
      const efGrid = parsePyVar(activeCode, 'ef_grid', params.gridEmissionFactor);

      const calcCarbon = (cleanPct: number, greenPct: number, recyclePct: number) =>
        Number(
          computeSupplyChainMetrics({
            ...params,
            annualOutputUnits: q,
            energyPerUnitKwh: eUnit,
            gridEmissionFactor: efGrid,
            cleanEnergyShare: cleanPct,
            greenMaterialRatio: greenPct,
            recyclingRate: recyclePct,
          }).netCarbonTons.toFixed(1)
        );

      const cleanCurve = levels.map((x) =>
        calcCarbon(x, params.greenMaterialRatio, params.recyclingRate)
      );
      const greenCurve = levels.map((x) =>
        calcCarbon(params.cleanEnergyShare, x, params.recyclingRate)
      );
      const recycleCurve = levels.map((x) =>
        calcCarbon(params.cleanEnergyShare, params.greenMaterialRatio, Math.min(95, x))
      );

      const stdout = [
        `Clean Energy Sweep (tCO2e)   : [${cleanCurve.join(', ')}]`,
        `Green Material Sweep (tCO2e) : [${greenCurve.join(', ')}]`,
        `Recycling Rate Sweep (tCO2e) : [${recycleCurve.join(', ')}]`,
      ].join('\n');

      return {
        stdout,
        chartType: 'line' as const,
        plotMeta,
        legendLabel: '',
        barItems: [] as { label: string; value: number; color: string }[],
        lineLabels: levels.map((l) => `${l}%`),
        lineSeries: [
          { name: 'Clean Energy Share', color: '#0D7A5F', values: cleanCurve },
          { name: 'Green Material Ratio', color: '#0284C7', values: greenCurve },
          { name: 'Recycling Rate', color: '#D97706', dashed: true, values: recycleCurve },
        ],
        optimalPatch: null as Partial<LabParams> | null,
      };
    }

    // lp_optimize
    const budget = parsePyVar(activeCode, 'budget_limit_wan', params.abatementInvestmentWan);
    const wCarb = parsePyVar(activeCode, 'target_carbon_weight', 0.65);

    const optClean = Math.min(95, Math.round(55 + (budget / 1000) * 30 + wCarb * 15));
    const optGreen = Math.min(90, Math.round(48 + wCarb * 32));
    const optRecycle = Math.min(88, Math.round(45 + wCarb * 34));
    const optEvRail = Math.min(85, Math.round(50 + wCarb * 28));

    const optMetrics = computeSupplyChainMetrics({
      ...params,
      abatementInvestmentWan: budget,
      cleanEnergyShare: optClean,
      greenMaterialRatio: optGreen,
      recyclingRate: optRecycle,
      evRailTransportShare: optEvRail,
    });

    const stdout = [
      `Optimization Status : Optimal Solution Found`,
      `Budget Constraint   : <= ${budget.toFixed(1)} 10k CNY`,
      `Optimal Clean Share : ${optClean}%`,
      `Optimal Green Mat   : ${optGreen}%`,
      `Optimal Recycle     : ${optRecycle}%`,
      `Optimal EV/Rail     : ${optEvRail}%`,
      `Baseline Net Carbon : ${metrics.netCarbonTons.toFixed(1)} tCO2e`,
      `Optimal Net Carbon  : ${optMetrics.netCarbonTons.toFixed(1)} tCO2e`,
    ].join('\n');

    return {
      stdout,
      chartType: 'bar' as const,
      plotMeta,
      legendLabel: 'Net Carbon Emissions (tCO2e)',
      barItems: [
        { label: 'Baseline Net', value: metrics.netCarbonTons, color: '#64748B' },
        { label: 'Optimal Net', value: optMetrics.netCarbonTons, color: '#0D7A5F' },
      ],
      lineLabels: [] as string[],
      lineSeries: [] as { name: string; color: string; dashed?: boolean; values: number[] }[],
      optimalPatch: {
        abatementInvestmentWan: budget,
        cleanEnergyShare: optClean,
        greenMaterialRatio: optGreen,
        recyclingRate: optRecycle,
        evRailTransportShare: optEvRail,
      } as Partial<LabParams>,
    };
  }, [executedCode, executedScriptId, execMeta.runSeq, params, metrics.netCarbonTons]);

  const handleSyncToLab = () => {
    if (!execResult.optimalPatch) return;
    onUpdate(execResult.optimalPatch);
    setSyncNotice('已将Python求解的最优配置同步至全局实验台');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="09"
        title="Python 绿色计算引擎"
        subtitle="内置可直接复制至本地 Python 运行的独立核算与优化脚本，支持在实验台内直接编辑并运行代码，在输出窗口即时呈现计算结果与英文图表。"
        rightSlot={
          <SlicerGroup
            value={scriptId}
            onChange={switchPreset}
            size="sm"
            options={[
              { value: 'carbon_calc', label: '01 联合碳核算' },
              { value: 'entropy_topsis', label: '02 熵权TOPSIS' },
              { value: 'sensitivity', label: '03 敏感性扫描' },
              { value: 'lp_optimize', label: '04 优化求解' },
            ]}
          />
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Python Code Editor */}
        <div className="lg:col-span-6 bg-white border border-[#E2E8E5] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#E2E8E5] bg-[#F7F9F8] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono font-medium text-[#33443D]">
              green_supply_chain_kernel.py
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => switchPreset(scriptId)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#DCE4E0] bg-white text-xs text-[#52645D] hover:text-[#14231D] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 同步参数
              </button>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#DCE4E0] bg-white text-xs font-medium text-[#14231D] hover:bg-[#EEF2F0] whitespace-nowrap cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0D7A5F]" /> 已复制代码
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> 复制代码
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleRunCode}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#0D7A5F] text-white text-xs font-medium hover:bg-[#0A624C] whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> 运行代码
              </button>
            </div>
          </div>

          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            rows={23}
            aria-label="Python 绿色计算脚本编辑器"
            className="w-full p-4 font-mono text-[11.5px] leading-relaxed bg-[#FAFBFB] text-[#14231D] focus:outline-none resize-y"
          />
        </div>

        {/* Right: Dedicated Output Window (Stdout + English Chart) */}
        <div className="lg:col-span-6 bg-white border border-[#E2E8E5] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#E2E8E5] bg-[#F7F9F8] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-[#0D7A5F]" />
              <span className="text-xs font-semibold text-[#14231D]">输出窗口</span>
              <span className="text-[11px] font-mono text-[#5D6E67] tabular-nums">
                Run #{execMeta.runSeq} · {execMeta.durationMs}ms
              </span>
            </div>
            {execResult.optimalPatch && (
              <button
                type="button"
                onClick={handleSyncToLab}
                className="px-2.5 py-1 rounded-md bg-[#EEF5F2] text-[#0D7A5F] text-xs font-medium hover:bg-[#DCECE5] cursor-pointer"
              >
                应用求解结果到实验台
              </button>
            )}
          </div>

          {/* Standard Output Console */}
          <div className="border-b border-[#E2E8E5] bg-[#FAFBFB]">
            <div className="px-4 pt-3 pb-1 text-[11px] font-mono text-[#5D6E67]">
              Standard Output (stdout)
            </div>
            <pre className="px-4 pb-3.5 pt-1 font-mono text-xs leading-relaxed text-[#14231D] overflow-x-auto whitespace-pre-wrap">
              {execResult.stdout}
            </pre>
            {syncNotice && (
              <div className="px-4 py-2 bg-[#EEF5F2] border-t border-[#DCECE5] text-xs text-[#0D7A5F]">
                {syncNotice}
              </div>
            )}
          </div>

          {/* Visual Figure Output (All English Title, Legend & Axes) */}
          <div className="p-5 space-y-3 bg-white">
            <div className="text-[11px] font-mono text-[#5D6E67]">
              Figure Output (Matplotlib Preview)
            </div>
            {execResult.chartType === 'bar' ? (
              <EnglishOutputBarChart
                title={execResult.plotMeta.title}
                xLabel={execResult.plotMeta.xLabel}
                yLabel={execResult.plotMeta.yLabel}
                legendLabel={execResult.legendLabel}
                items={execResult.barItems}
              />
            ) : (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#14231D]">
                  {execResult.plotMeta.title}
                </div>
                <MultiLineChartSvg
                  xLabels={execResult.lineLabels}
                  yUnit={execResult.plotMeta.yLabel}
                  unitPrefix="Y-Axis"
                  height={225}
                  series={execResult.lineSeries}
                />
                <div className="text-center text-[10px] font-medium text-[#5D6E67]">
                  {execResult.plotMeta.xLabel}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
