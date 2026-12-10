import React, { useMemo, useState } from 'react';
import { INDUSTRY_CASES } from '../data/industryCases';
import { computeSupplyChainMetrics } from '../data/supplyChainModel';
import { IndustryId, LabParams } from '../types/lab';
import { SectionHeader, SlicerGroup } from '../components/ui/LabControls';
import { RadarChartSvg } from '../components/charts/LabVisuals';
import { ArrowRight, Check } from 'lucide-react';

interface Props {
  activeIndustryId: IndustryId;
  onSelectCase: (params: LabParams) => void;
}

export const Module02IndustryCases: React.FC<Props> = ({ activeIndustryId, onSelectCase }) => {
  const [focusMetric, setFocusMetric] = useState<'carbon' | 'circular' | 'cost'>('carbon');
  const [inspectId, setInspectId] = useState<IndustryId>(activeIndustryId);

  const caseComparisons = useMemo(() => {
    return INDUSTRY_CASES.map((c) => {
      const m = computeSupplyChainMetrics(c.defaultParams);
      return {
        caseInfo: c,
        metrics: m,
      };
    });
  }, []);

  const inspected = caseComparisons.find((x) => x.caseInfo.id === inspectId) ?? caseComparisons[0];
  const maxBarVal = Math.max(
    1,
    ...caseComparisons.map((item) =>
      focusMetric === 'carbon'
        ? item.metrics.carbonPerUnitKg
        : focusMetric === 'circular'
        ? item.metrics.circularityIndex
        : item.metrics.costPerUnitYuan
    )
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="02"
        title="六大行业实战案例库"
        subtitle="覆盖汽车、电子、制造、零售、物流及新能源六大代表性产业场景，支持横向对标并一键载入实验台。"
        rightSlot={
          <SlicerGroup
            label="对标维度"
            value={focusMetric}
            onChange={setFocusMetric}
            size="sm"
            options={[
              { value: 'carbon', label: '单位碳足迹' },
              { value: 'circular', label: '循环经济指数' },
              { value: 'cost', label: '单件综合成本' },
            ]}
          />
        }
      />

      {/* Industry Selector Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {caseComparisons.map(({ caseInfo, metrics }) => {
          const isActiveInLab = caseInfo.id === activeIndustryId;
          const isInspected = caseInfo.id === inspectId;
          return (
            <div
              key={caseInfo.id}
              onClick={() => setInspectId(caseInfo.id)}
              className={`bg-white rounded-xl p-5 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                isInspected
                  ? 'border-[#0D7A5F] ring-1 ring-[#0D7A5F]/20'
                  : 'border-[#E2E8E5] hover:border-[#B6C7BF]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-[#5D6E67]">
                  <span>{caseInfo.shortName}</span>
                  {isActiveInLab ? (
                    <span className="inline-flex items-center gap-1 text-[#0D7A5F] font-medium">
                      <Check className="w-3.5 h-3.5" /> 当前实验场景
                    </span>
                  ) : (
                    <span>目标降碳 {caseInfo.targetReductionPct}%</span>
                  )}
                </div>
                <h3 className="text-base font-semibold text-[#14231D]">{caseInfo.name}</h3>
                <p className="text-xs text-[#52645D] leading-relaxed line-clamp-2">{caseInfo.challenge}</p>
              </div>

              <div className="pt-3 border-t border-[#EEF2F0] flex items-center justify-between gap-2">
                <div className="font-mono text-xs tabular-nums text-[#33443D]">
                  {metrics.carbonPerUnitKg.toFixed(1)} kgCO2e/件 · SDI {metrics.sustainabilityIndex.toFixed(0)}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCase(caseInfo.defaultParams);
                    setInspectId(caseInfo.id);
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActiveInLab
                      ? 'bg-[#EEF5F2] text-[#0D7A5F]'
                      : 'bg-[#0D7A5F] text-white hover:bg-[#0A624C]'
                  }`}
                >
                  {isActiveInLab ? '重置为此案例' : '载入实验台'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detailed Comparison & Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#14231D]">
              六大行业横向量化对标（
              {focusMetric === 'carbon'
                ? '单位产品碳足迹 kgCO2e'
                : focusMetric === 'circular'
                ? '循环经济成熟度指数 0-100'
                : '单件供应链净成本 元'}
              ）
            </h3>
            <p className="text-xs text-[#5D6E67]">点击任意行业条形即可切换右侧深度剖析视窗</p>
          </div>

          <div className="space-y-3 pt-1">
            {caseComparisons.map(({ caseInfo, metrics }) => {
              const val =
                focusMetric === 'carbon'
                  ? metrics.carbonPerUnitKg
                  : focusMetric === 'circular'
                  ? metrics.circularityIndex
                  : metrics.costPerUnitYuan;
              const pct = Math.max(8, (val / maxBarVal) * 100);
              const selected = caseInfo.id === inspectId;
              return (
                <button
                  key={caseInfo.id}
                  type="button"
                  onClick={() => setInspectId(caseInfo.id)}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={`font-medium ${selected ? 'text-[#0D7A5F]' : 'text-[#33443D]'}`}>
                      {caseInfo.name}
                    </span>
                    <span className="font-mono tabular-nums text-[#14231D] font-medium">
                      {val.toFixed(1)}{' '}
                      {focusMetric === 'carbon' ? 'kg' : focusMetric === 'circular' ? '分' : '元'}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-[#F1F5F3] rounded-md overflow-hidden">
                    <div
                      className="h-full rounded-md transition-all duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: selected ? '#0D7A5F' : '#8BA89C',
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-[#EEF2F0] pb-3">
            <div>
              <div className="text-xs text-[#0D7A5F] font-medium">{inspected.caseInfo.enterpriseExample}</div>
              <h3 className="text-base font-semibold text-[#14231D] mt-0.5">{inspected.caseInfo.name}</h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectCase(inspected.caseInfo.defaultParams)}
              className="px-3 py-1.5 rounded-lg bg-[#0D7A5F] text-white text-xs font-medium hover:bg-[#0A624C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              应用参数
            </button>
          </div>

          <RadarChartSvg
            size={230}
            primaryLabel={inspected.caseInfo.shortName}
            axes={[
              {
                label: '碳排表现',
                value: Math.min(99, 60 + inspected.metrics.reductionVsBenchmarkPct),
                baseline: 60,
              },
              { label: '资源效率', value: inspected.metrics.resourceEfficiencyPct, baseline: 65 },
              { label: '循环成熟度', value: inspected.metrics.circularityIndex, baseline: 50 },
              { label: 'ESG绩效', value: inspected.metrics.esgCompositeScore, baseline: 68 },
              {
                label: '清洁能源',
                value: inspected.caseInfo.defaultParams.cleanEnergyShare,
                baseline: 45,
              },
            ]}
          />

          <div className="space-y-2 pt-2 border-t border-[#EEF2F0]">
            <div className="text-xs font-medium text-[#33443D]">关键减碳抓手</div>
            <ul className="space-y-1 text-xs text-[#52645D]">
              {inspected.caseInfo.keyLevers.map((lever) => (
                <li key={lever} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0D7A5F] shrink-0" />
                  <span>{lever}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
