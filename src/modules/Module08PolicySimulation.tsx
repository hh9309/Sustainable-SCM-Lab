import React, { useMemo, useState } from 'react';
import { ComputedMetrics, LabParams } from '../types/lab';
import { MetricStrip, SectionHeader, SliderControl, SlicerGroup } from '../components/ui/LabControls';
import { MultiLineChartSvg } from '../components/charts/LabVisuals';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
  onUpdate: (patch: Partial<LabParams>) => void;
}

type PolicyScenario = 'bau' | 'moderate_tax' | 'strict_ets' | 'cbam_shock';

const POLICY_PRESETS: Record<
  PolicyScenario,
  { name: string; price: number; quota: number; annualPriceGrowth: number; annualDecarb: number }
> = {
  bau: { name: '基准惯性情景 (BAU)', price: 65, quota: 90, annualPriceGrowth: 0.04, annualDecarb: 0.015 },
  moderate_tax: { name: '稳健碳税政策', price: 140, quota: 72, annualPriceGrowth: 0.08, annualDecarb: 0.045 },
  strict_ets: { name: '严格碳交易收紧', price: 240, quota: 56, annualPriceGrowth: 0.11, annualDecarb: 0.068 },
  cbam_shock: { name: '欧盟CBAM高碳价冲击', price: 480, quota: 42, annualPriceGrowth: 0.09, annualDecarb: 0.082 },
};

export const Module08PolicySimulation: React.FC<Props> = ({ params, metrics, onUpdate }) => {
  const [scenario, setScenario] = useState<PolicyScenario>('moderate_tax');

  const applyScenario = (s: PolicyScenario) => {
    setScenario(s);
    const p = POLICY_PRESETS[s];
    onUpdate({ carbonPricePerTon: p.price, carbonQuotaRatio: p.quota });
  };

  // 2026 - 2035 10-year trajectory simulation
  const simulation = useMemo(() => {
    const years = ['2026', '2027', '2028', '2029', '2030', '2031', '2032', '2033', '2034', '2035'];
    const bauEmissions: number[] = [];
    const activeEmissions: number[] = [];
    const complianceCostWan: number[] = [];

    const activePreset = POLICY_PRESETS[scenario];
    const baseEmissions = metrics.netCarbonTons;

    years.forEach((_, idx) => {
      const bauE = baseEmissions * Math.pow(1 - 0.012, idx);
      const activeE = baseEmissions * Math.pow(1 - activePreset.annualDecarb, idx);
      const futurePrice = params.carbonPricePerTon * Math.pow(1 + activePreset.annualPriceGrowth, idx);
      const futureQuota = Math.max(0.15, (params.carbonQuotaRatio / 100) * Math.pow(0.95, idx)) * metrics.grossCarbonTons;
      const netTaxable = activeE - futureQuota;
      const costWan = (netTaxable * futurePrice) / 10000;

      bauEmissions.push(Number(bauE.toFixed(1)));
      activeEmissions.push(Number(activeE.toFixed(1)));
      complianceCostWan.push(Number(costWan.toFixed(1)));
    });

    const cumulativeAbated = bauEmissions.reduce((acc, b, i) => acc + (b - activeEmissions[i]), 0);
    return { years, bauEmissions, activeEmissions, complianceCostWan, cumulativeAbated };
  }, [metrics.netCarbonTons, metrics.grossCarbonTons, params.carbonPricePerTon, params.carbonQuotaRatio, scenario]);

  const isQuotaSurplus = metrics.carbonTaxOrTradingCostWan < 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="08"
        title="碳减排情景与仿真沙盘"
        subtitle="模拟碳税征收、全国碳市场免费配额逐年收紧及国际碳边境调节机制（CBAM）对供应链的十年期动态冲击。"
        rightSlot={
          <SlicerGroup
            label="政策情景"
            value={scenario}
            onChange={applyScenario}
            size="sm"
            options={[
              { value: 'bau', label: '基准BAU' },
              { value: 'moderate_tax', label: '稳健碳税' },
              { value: 'strict_ets', label: '严格ETS' },
              { value: 'cbam_shock', label: 'CBAM高碳价' },
            ]}
          />
        }
      />

      <MetricStrip
        items={[
          {
            label: '当期碳价设定',
            value: `¥${params.carbonPricePerTon} / t`,
            subtext: `免费碳配额比例 ${params.carbonQuotaRatio}%`,
          },
          {
            label: isQuotaSurplus ? '年度碳配额交易收益' : '年度净碳税/履约支出',
            value: `${Math.abs(metrics.carbonTaxOrTradingCostWan).toFixed(1)} 万元`,
            subtext: isQuotaSurplus ? '富余配额出售产生正现金流' : '超出免费配额部分的碳成本',
            tone: isQuotaSurplus ? 'nominal' : 'warning',
          },
          {
            label: '2035年预期净排放',
            value: `${simulation.activeEmissions[simulation.activeEmissions.length - 1].toFixed(1)} t`,
            subtext: `较2026年下降 ${(((metrics.netCarbonTons - simulation.activeEmissions[simulation.activeEmissions.length - 1]) / metrics.netCarbonTons) * 100).toFixed(1)}%`,
            tone: 'nominal',
          },
          {
            label: '十年累计协同减排量',
            value: `${simulation.cumulativeAbated.toFixed(0)} t`,
            subtext: '对比基准惯性路径 (BAU)',
            tone: 'info',
          },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <div className="lg:col-span-4 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#14231D] border-b border-[#EEF2F0] pb-2.5">
            碳政策与技术减排沙盘参数
          </h3>
          <SliderControl
            label="碳税 / 碳交易市场价格"
            value={params.carbonPricePerTon}
            min={0}
            max={800}
            step={10}
            unit="元/tCO2e"
            hint="参考国内ETS(约90-120元)至欧盟ETS/CBAM(约500-700元)。"
            onChange={(v) => onUpdate({ carbonPricePerTon: v })}
          />
          <SliderControl
            label="行业免费碳配额比例"
            value={params.carbonQuotaRatio}
            min={20}
            max={100}
            step={2}
            unit="%"
            hint="配额逐年收紧将倒逼企业加快绿电与循环改造。"
            onChange={(v) => onUpdate({ carbonQuotaRatio: v })}
          />
          <SliderControl
            label="年度减排技术投入"
            value={params.abatementInvestmentWan}
            min={0}
            max={1200}
            step={20}
            unit="万元"
            onChange={(v) => onUpdate({ abatementInvestmentWan: v })}
          />
          <SliderControl
            label="生产清洁能源比例"
            value={params.cleanEnergyShare}
            min={0}
            max={100}
            step={1}
            unit="%"
            onChange={(v) => onUpdate({ cleanEnergyShare: v })}
          />
        </div>

        {/* Trajectory Charts */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#14231D]">2026–2035 年碳排放演进轨迹仿真</h3>
              <p className="text-xs text-[#5D6E67]">对比「基准惯性路径」与「当前政策情景路径」的十年碳排收敛曲线</p>
            </div>
            <MultiLineChartSvg
              xLabels={simulation.years}
              yUnit="tCO2e/年"
              series={[
                { name: '基准BAU路径', color: '#64748B', dashed: true, values: simulation.bauEmissions },
                { name: POLICY_PRESETS[scenario].name, color: '#0D7A5F', values: simulation.activeEmissions },
              ]}
            />
          </div>

          <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#14231D]">十年期碳履约净支出 / 配额收益预测</h3>
              <p className="text-xs text-[#5D6E67]">负值表示企业因低碳转型实现碳配额盈余并获得碳交易收益</p>
            </div>
            <MultiLineChartSvg
              xLabels={simulation.years}
              yUnit="万元/年"
              height={190}
              series={[
                { name: '年度净碳履约成本 (万元)', color: '#D97706', values: simulation.complianceCostWan },
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
