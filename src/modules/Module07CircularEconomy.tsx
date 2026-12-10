import React, { useMemo, useState } from 'react';
import { ComputedMetrics, LabParams } from '../types/lab';
import { computeSupplyChainMetrics } from '../data/supplyChainModel';
import { MetricStrip, SectionHeader, SliderControl, SlicerGroup } from '../components/ui/LabControls';
import { MultiLineChartSvg } from '../components/charts/LabVisuals';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
  onUpdate: (patch: Partial<LabParams>) => void;
}

export const Module07CircularEconomy: React.FC<Props> = ({ params, metrics, onUpdate }) => {
  const [loopStrategy, setLoopStrategy] = useState<'linear' | 'partial' | 'closed_loop'>('partial');

  const applyStrategy = (mode: 'linear' | 'partial' | 'closed_loop') => {
    setLoopStrategy(mode);
    if (mode === 'linear') onUpdate({ recyclingRate: 15, remanufacturingRate: 10 });
    if (mode === 'partial') onUpdate({ recyclingRate: 55, remanufacturingRate: 42 });
    if (mode === 'closed_loop') onUpdate({ recyclingRate: 88, remanufacturingRate: 78 });
  };

  const flows = metrics.circularFlows;

  const recycleCurve = useMemo(() => {
    const rates = ['10%', '30%', '50%', '70%', '90%'];
    const netCarbon: number[] = [];
    const savingsWan: number[] = [];
    [10, 30, 50, 70, 90].forEach((r) => {
      const m = computeSupplyChainMetrics({ ...params, recyclingRate: r });
      netCarbon.push(Number(m.netCarbonTons.toFixed(1)));
      savingsWan.push(Number((m.remanufacturingSavingsWan - m.reverseLogisticsCostWan).toFixed(1)));
    });
    return { rates, netCarbon, savingsWan };
  }, [params]);

  const virginRatioPct = (flows.virginMaterialTons / Math.max(1, flows.totalProductionTons)) * 100;
  const recycledInputRatioPct = 100 - virginRatioPct;

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="07"
        title="循环经济与逆向供应链"
        subtitle="设计从废旧回收、拆解分拣到高附加值再制造的闭环物质流网络，量化再生资源替代原生材料带来的降碳增效。"
        rightSlot={
          <SlicerGroup
            label="循环模式预设"
            value={loopStrategy}
            onChange={applyStrategy}
            size="sm"
            options={[
              { value: 'linear', label: '传统线性模式' },
              { value: 'partial', label: '部分再生回收' },
              { value: 'closed_loop', label: '高值闭环再制造' },
            ]}
          />
        }
      />

      <MetricStrip
        items={[
          {
            label: '循环经济成熟度指数',
            value: `${metrics.circularityIndex.toFixed(1)} / 100`,
            subtext: `再生原料回用占比 ${recycledInputRatioPct.toFixed(1)}%`,
            tone: metrics.circularityIndex >= 65 ? 'nominal' : 'warning',
          },
          {
            label: '闭环再制造碳抵扣',
            value: `-${metrics.circularOffsetTons.toFixed(1)} t`,
            subtext: `有效减少原生材料开采碳排`,
            tone: 'nominal',
          },
          {
            label: '再制造净经济收益',
            value: `${(metrics.remanufacturingSavingsWan - metrics.reverseLogisticsCostWan).toFixed(1)} 万元`,
            subtext: `节省原料 ${metrics.remanufacturingSavingsWan.toFixed(1)} 万 - 逆向成本 ${metrics.reverseLogisticsCostWan.toFixed(1)} 万`,
            tone: 'info',
          },
          {
            label: '年末端废弃填埋量',
            value: `${flows.landfillTons.toFixed(0)} 吨`,
            subtext: `回收分拣总量 ${flows.collectedEndOfLifeTons.toFixed(0)} 吨`,
            tone: flows.landfillTons > flows.collectedEndOfLifeTons ? 'alert' : 'nominal',
          },
        ]}
      />

      {/* Closed-loop Sankey Flow Visualization */}
      <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#14231D]">闭环供应链物质流与逆向再制造流向图</h3>
            <p className="text-xs text-[#5D6E67]">动态展示原生输入、再制造回流与末端处置的物理吨位分布</p>
          </div>
          <span className="font-mono text-xs text-[#0D7A5F] tabular-nums">
            年总物质流: {flows.totalProductionTons.toFixed(0)} 吨
          </span>
        </div>

        <div className="w-full overflow-x-auto bg-[#F8FAF9] border border-[#E6ECE9] rounded-lg p-3">
          <svg viewBox="0 0 760 260" className="w-full min-w-[580px] h-auto">
            {/* Forward flow: Virgin -> Production -> Market -> Collection */}
            <path
              d="M 110 70 C 175 70, 175 110, 240 110"
              fill="none"
              stroke="#64748B"
              strokeWidth={Math.max(3, (virginRatioPct / 100) * 22)}
              strokeOpacity={0.75}
            />
            <path
              d="M 240 110 L 420 110"
              fill="none"
              stroke="#14231D"
              strokeWidth={18}
              strokeOpacity={0.75}
            />
            <path
              d="M 420 110 C 485 110, 485 95, 550 95"
              fill="none"
              stroke="#0D7A5F"
              strokeWidth={Math.max(3, (params.recyclingRate / 100) * 18)}
              strokeOpacity={0.85}
            />
            {/* Landfill / Loss */}
            <path
              d="M 420 118 C 485 118, 485 170, 550 170"
              fill="none"
              stroke="#DC2626"
              strokeWidth={Math.max(2, ((100 - params.recyclingRate) / 100) * 14)}
              strokeOpacity={0.55}
            />
            {/* Reverse Loop: Collection -> Remanufacturing -> Back to Production */}
            <path
              d="M 550 95 C 660 95, 660 220, 390 220 C 150 220, 150 132, 240 122"
              fill="none"
              stroke="#0284C7"
              strokeWidth={Math.max(2.5, (recycledInputRatioPct / 100) * 20)}
              strokeDasharray="6 3"
              strokeOpacity={0.85}
            />

            {/* Nodes */}
            <rect x="20" y="45" width="90" height="50" rx="8" fill="#FFFFFF" stroke="#64748B" strokeWidth={1.5} />
            <text x="65" y="66" textAnchor="middle" className="fill-[#14231D] text-[11px] font-semibold">原生材料</text>
            <text x="65" y="83" textAnchor="middle" className="fill-[#52645D] text-[10px] font-mono">
              {flows.virginMaterialTons.toFixed(0)} t
            </text>

            <rect x="240" y="82" width="110" height="58" rx="8" fill="#FFFFFF" stroke="#0D7A5F" strokeWidth={2} />
            <text x="295" y="106" textAnchor="middle" className="fill-[#14231D] text-[11px] font-semibold">绿色制造中心</text>
            <text x="295" y="124" textAnchor="middle" className="fill-[#0D7A5F] text-[10px] font-mono">
              {flows.totalProductionTons.toFixed(0)} t
            </text>

            <rect x="390" y="85" width="90" height="52" rx="8" fill="#FFFFFF" stroke="#14231D" strokeWidth={1.5} />
            <text x="435" y="107" textAnchor="middle" className="fill-[#14231D] text-[11px] font-semibold">市场与使用</text>
            <text x="435" y="124" textAnchor="middle" className="fill-[#52645D] text-[10px] font-mono">
              {params.annualOutputUnits} 万件
            </text>

            <rect x="550" y="68" width="120" height="54" rx="8" fill="#FFFFFF" stroke="#0D7A5F" strokeWidth={1.8} />
            <text x="610" y="90" textAnchor="middle" className="fill-[#0D7A5F] text-[11px] font-semibold">逆向回收与再制造</text>
            <text x="610" y="107" textAnchor="middle" className="fill-[#33443D] text-[10px] font-mono">
              {flows.collectedEndOfLifeTons.toFixed(0)} t ({params.recyclingRate}%)
            </text>

            <rect x="550" y="148" width="120" height="44" rx="8" fill="#FEF2F2" stroke="#DC2626" strokeWidth={1.2} />
            <text x="610" y="167" textAnchor="middle" className="fill-[#B91C1C] text-[11px] font-medium">未回收填埋损耗</text>
            <text x="610" y="182" textAnchor="middle" className="fill-[#DC2626] text-[10px] font-mono">
              {flows.landfillTons.toFixed(0)} t
            </text>

            <text x="390" y="212" textAnchor="middle" className="fill-[#0284C7] text-[11px] font-medium">
              闭环再生回用流：{flows.recycledInputTons.toFixed(0)} t (再制造 {flows.remanufacturedTons.toFixed(0)} t + 材料再生 {flows.materialRecoveredTons.toFixed(0)} t)
            </text>
          </svg>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#14231D] border-b border-[#EEF2F0] pb-2.5">
            逆向物流与闭环参数调节
          </h3>
          <SliderControl
            label="废旧产品逆向回收率"
            value={params.recyclingRate}
            min={0}
            max={95}
            step={1}
            unit="%"
            hint="逆向物流网点覆盖与押金/以旧换新激励水平。"
            onChange={(v) => onUpdate({ recyclingRate: v })}
          />
          <SliderControl
            label="拆解再制造与资源转化率"
            value={params.remanufacturingRate}
            min={0}
            max={90}
            step={1}
            unit="%"
            hint="回收旧件中可用于高价值再制造及再生材料的比例。"
            onChange={(v) => onUpdate({ remanufacturingRate: v })}
          />
          <SliderControl
            label="绿色再生原料采购占比"
            value={params.greenMaterialRatio}
            min={0}
            max={100}
            step={1}
            unit="%"
            onChange={(v) => onUpdate({ greenMaterialRatio: v })}
          />
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#14231D]">回收率提升对净碳排放与循环收益的边际效应</h3>
            <p className="text-xs text-[#5D6E67]">横轴为废旧回收率水平，对比全链净碳排与再制造净收益的变化趋势</p>
          </div>
          <MultiLineChartSvg
            xLabels={recycleCurve.rates}
            yUnit="tCO2e / 万元"
            series={[
              { name: '净碳排放 (tCO2e)', color: '#0D7A5F', values: recycleCurve.netCarbon },
              { name: '循环净收益 (万元)', color: '#0284C7', dashed: true, values: recycleCurve.savingsWan },
            ]}
          />
        </div>
      </div>
    </div>
  );
};
