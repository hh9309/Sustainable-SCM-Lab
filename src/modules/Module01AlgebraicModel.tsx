import React, { useMemo, useState } from 'react';
import { ComputedMetrics, LabParams } from '../types/lab';
import { computeSupplyChainMetrics } from '../data/supplyChainModel';
import { MetricStrip, SectionHeader, SliderControl, SlicerGroup } from '../components/ui/LabControls';
import { MultiLineChartSvg, TornadoSensitivityChart } from '../components/charts/LabVisuals';
import { SupplyChainTopologySvg } from '../components/charts/SupplyChainTopologySvg';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
  onUpdate: (patch: Partial<LabParams>) => void;
}

type ObjectiveWeight = 'balanced' | 'carbon_first' | 'cost_first';

export const Module01AlgebraicModel: React.FC<Props> = ({ params, metrics, onUpdate }) => {
  const [objective, setObjective] = useState<ObjectiveWeight>('balanced');

  const weightedScore = useMemo(() => {
    const carbonScore = Math.max(0, Math.min(100, 62 + metrics.reductionVsBenchmarkPct * 0.95));
    const costEfficiency = Math.max(0, Math.min(100, 88 - (metrics.costPerUnitYuan - 140) * 0.25));
    if (objective === 'carbon_first') {
      return carbonScore * 0.65 + metrics.circularityIndex * 0.2 + costEfficiency * 0.15;
    }
    if (objective === 'cost_first') {
      return costEfficiency * 0.6 + carbonScore * 0.25 + metrics.circularityIndex * 0.15;
    }
    return metrics.sustainabilityIndex;
  }, [metrics, objective]);

  // Pareto frontier curve across cleanEnergyShare & greenMaterialRatio levels (0% to 100%)
  const frontierData = useMemo(() => {
    const levels = ['0%', '20%', '40%', '60%', '80%', '100%'];
    const carbonSeries: number[] = [];
    const costSeries: number[] = [];
    [0, 20, 40, 60, 80, 100].forEach((pct) => {
      const m = computeSupplyChainMetrics({
        ...params,
        cleanEnergyShare: pct,
        greenMaterialRatio: pct,
      });
      carbonSeries.push(Number(m.netCarbonTons.toFixed(1)));
      costSeries.push(Number(m.netTotalCostWan.toFixed(1)));
    });
    return { levels, carbonSeries, costSeries };
  }, [params]);

  // Sensitivity tornado: +/- 20 percentage points or +/- 20%
  const tornadoItems = useMemo(() => {
    const base = metrics.netCarbonTons;
    const calcDelta = (patchLow: Partial<LabParams>, patchHigh: Partial<LabParams>) => {
      const lowM = computeSupplyChainMetrics({ ...params, ...patchLow }).netCarbonTons;
      const highM = computeSupplyChainMetrics({ ...params, ...patchHigh }).netCarbonTons;
      return {
        lowDelta: ((lowM - base) / base) * 100,
        highDelta: ((highM - base) / base) * 100,
      };
    };

    return [
      {
        label: '绿色原材料比例',
        ...calcDelta(
          { greenMaterialRatio: Math.max(0, params.greenMaterialRatio - 20) },
          { greenMaterialRatio: Math.min(100, params.greenMaterialRatio + 20) }
        ),
      },
      {
        label: '清洁能源比例',
        ...calcDelta(
          { cleanEnergyShare: Math.max(0, params.cleanEnergyShare - 20) },
          { cleanEnergyShare: Math.min(100, params.cleanEnergyShare + 20) }
        ),
      },
      {
        label: '产品回收率',
        ...calcDelta(
          { recyclingRate: Math.max(0, params.recyclingRate - 20) },
          { recyclingRate: Math.min(95, params.recyclingRate + 20) }
        ),
      },
      {
        label: '新能源/铁路联运',
        ...calcDelta(
          { evRailTransportShare: Math.max(0, params.evRailTransportShare - 20) },
          { evRailTransportShare: Math.min(100, params.evRailTransportShare + 20) }
        ),
      },
      {
        label: '平均运输距离',
        ...calcDelta(
          { transportDistanceKm: Math.max(100, Math.round(params.transportDistanceKm * 0.8)) },
          { transportDistanceKm: Math.min(2000, Math.round(params.transportDistanceKm * 1.2)) }
        ),
      },
    ];
  }, [params, metrics.netCarbonTons]);

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="01"
        title="绿色供应链代数模型"
        subtitle="构建供应链经济成本、环境碳排放与循环资源效益的统一代数决策框架，实时观测目标函数响应。"
        rightSlot={
          <SlicerGroup
            label="决策权重偏好"
            value={objective}
            onChange={setObjective}
            size="sm"
            options={[
              { value: 'balanced', label: '综合均衡' },
              { value: 'carbon_first', label: '低碳优先' },
              { value: 'cost_first', label: '成本优先' },
            ]}
          />
        }
      />

      <MetricStrip
        items={[
          {
            label: '净碳排放总量 E_net',
            value: `${metrics.netCarbonTons.toFixed(1)} t`,
            subtext: `较行业基准 ${metrics.reductionVsBenchmarkPct >= 0 ? '下降' : '高出'} ${Math.abs(metrics.reductionVsBenchmarkPct).toFixed(1)}%`,
            tone: metrics.reductionVsBenchmarkPct >= 0 ? 'nominal' : 'warning',
          },
          {
            label: '供应链净总成本 C_net',
            value: `${metrics.netTotalCostWan.toFixed(1)} 万元`,
            subtext: `单件综合成本 ${metrics.costPerUnitYuan.toFixed(1)} 元`,
          },
          {
            label: '环境效益折现值 B_green',
            value: `${metrics.greenBenefitValueWan.toFixed(1)} 万元`,
            subtext: `循环再生抵扣 ${metrics.circularOffsetTons.toFixed(1)} tCO2e`,
            tone: 'info',
          },
          {
            label: '加权可持续发展指数 SDI',
            value: `${weightedScore.toFixed(1)} / 100`,
            subtext: `生态效率 ${metrics.ecoEfficiencyRatio.toFixed(2)} 万元/tCO2e`,
            tone: 'nominal',
          },
        ]}
      />

      {/* Interactive Supply Chain Carbon Flow Topology */}
      <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#14231D]">供应链网络碳排流动拓扑图</h3>
            <p className="text-xs text-[#5D6E67]">点击任意节点（供应商、制造中心、物流节点、回收站点）查看各环节碳排流向与驱动参数</p>
          </div>
          <span className="font-mono text-xs text-[#0D7A5F] tabular-nums">
            净碳流: {metrics.netCarbonTons.toFixed(1)} tCO2e/年
          </span>
        </div>
        <SupplyChainTopologySvg params={params} metrics={metrics} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Algebraic Controls */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-[#EEF2F0] pb-3">
            <h3 className="text-sm font-semibold text-[#14231D]">核心决策变量配置</h3>
            <span className="text-xs text-[#5D6E67] font-mono tabular-nums">
              规模: {params.annualOutputUnits} 万件/年
            </span>
          </div>

          <div className="space-y-4">
            <SliderControl
              label="年产出规模 Q"
              value={params.annualOutputUnits}
              min={4}
              max={60}
              step={1}
              unit="万件"
              onChange={(v) => onUpdate({ annualOutputUnits: v })}
            />
            <SliderControl
              label="绿色低碳原料比例 α_green"
              value={params.greenMaterialRatio}
              min={0}
              max={100}
              step={1}
              unit="%"
              onChange={(v) => onUpdate({ greenMaterialRatio: v })}
            />
            <SliderControl
              label="生产端清洁能源比例 α_clean"
              value={params.cleanEnergyShare}
              min={0}
              max={100}
              step={1}
              unit="%"
              onChange={(v) => onUpdate({ cleanEnergyShare: v })}
            />
            <SliderControl
              label="年度减排技术投入 I_abate"
              value={params.abatementInvestmentWan}
              min={0}
              max={1200}
              step={20}
              unit="万元"
              onChange={(v) => onUpdate({ abatementInvestmentWan: v })}
            />
            <SliderControl
              label="单位产品综合能耗 e_unit"
              value={params.energyPerUnitKwh}
              min={6}
              max={60}
              step={1}
              unit="kWh/件"
              onChange={(v) => onUpdate({ energyPerUnitKwh: v })}
            />
          </div>

          {/* Algebraic Equations Summary */}
          <div className="pt-3 border-t border-[#EEF2F0] space-y-2">
            <div className="text-xs font-medium text-[#43544D]">核心代数约束方程</div>
            <div className="bg-[#F6F8F7] border border-[#E6ECE9] rounded-lg p-3 font-mono text-[11px] leading-relaxed text-[#2D3E37] space-y-1.5 overflow-x-auto">
              <div>E_net = E_scope1 + E_scope2 + E_scope3 - ΔE_circular</div>
              <div>C_net = C_proc + C_energy + C_log + I_abate + C_tax - R_reman</div>
              <div>max SDI = w₁·Score(E_net) + w₂·η_res + w₃·CI + w₄·ESG</div>
            </div>
          </div>
        </div>

        {/* Right: Visualizations */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#14231D]">绿色转型强度与碳成本帕累托前沿</h3>
                <p className="text-xs text-[#5D6E67]">横轴为「绿材比例与清洁能源同步提升幅度」，观测净碳排放与净成本的权衡曲线</p>
              </div>
              <span className="text-xs font-mono text-[#0D7A5F] tabular-nums">
                当前均值: {((params.greenMaterialRatio + params.cleanEnergyShare) / 2).toFixed(0)}%
              </span>
            </div>
            <MultiLineChartSvg
              xLabels={frontierData.levels}
              yUnit="tCO2e / 万元"
              series={[
                { name: '净碳排放 (tCO2e)', color: '#0D7A5F', values: frontierData.carbonSeries },
                { name: '供应链净成本 (万元)', color: '#0284C7', dashed: true, values: frontierData.costSeries },
              ]}
            />
          </div>

          <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#14231D]">参数灵敏度龙卷风图 (±20 扰动对碳排的影响)</h3>
              <p className="text-xs text-[#5D6E67]">量化各关键决策变量发生波动时，总碳排放量 E_net 的弹性变化幅度</p>
            </div>
            <TornadoSensitivityChart items={tornadoItems} unit="%" />
          </div>
        </div>
      </div>
    </div>
  );
};
