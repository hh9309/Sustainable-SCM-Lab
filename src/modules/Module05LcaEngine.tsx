import React, { useState } from 'react';
import { ComputedMetrics, LabParams } from '../types/lab';
import { MetricStrip, SectionHeader, SliderControl, SlicerGroup } from '../components/ui/LabControls';
import { RadarChartSvg } from '../components/charts/LabVisuals';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
  onUpdate: (patch: Partial<LabParams>) => void;
}

type ImpactCategory = 'carbonKg' | 'energyMj' | 'waterLiters' | 'acidificationG';

const IMPACT_META: Record<
  ImpactCategory,
  { label: string; unit: string; short: string; color: string }
> = {
  carbonKg: { label: '全球变暖潜值 (GWP)', unit: 'kgCO2e', short: '碳足迹', color: '#0D7A5F' },
  energyMj: { label: '累积能源需求 (CED)', unit: 'MJ', short: '累积能耗', color: '#0284C7' },
  waterLiters: { label: '水资源消耗足迹', unit: 'L', short: '水足迹', color: '#0EA5E9' },
  acidificationG: { label: '酸化潜值 (AP)', unit: 'gSO2e', short: '酸化潜值', color: '#D97706' },
};

export const Module05LcaEngine: React.FC<Props> = ({ params, metrics, onUpdate }) => {
  const [impact, setImpact] = useState<ImpactCategory>('carbonKg');
  const [boundary, setBoundary] = useState<'cradle_to_grave' | 'cradle_to_gate'>('cradle_to_grave');

  const activeStages =
    boundary === 'cradle_to_gate'
      ? metrics.lcaStages.slice(0, 3)
      : metrics.lcaStages;

  const totalImpact = activeStages.reduce((acc, s) => acc + s[impact], 0);
  const maxStageAbs = Math.max(1, ...activeStages.map((s) => Math.abs(s[impact])));
  const meta = IMPACT_META[impact];

  const dominantStage = [...activeStages].sort((a, b) => b[impact] - a[impact])[0];

  const totalEnergyMj = activeStages.reduce((acc, s) => acc + s.energyMj, 0);
  const totalWaterL = activeStages.reduce((acc, s) => acc + s.waterLiters, 0);
  const totalAcidG = activeStages.reduce((acc, s) => acc + s.acidificationG, 0);

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="05"
        title="生命周期评价引擎 (LCA)"
        subtitle="遵循 ISO 14040/14044 框架，对原材料、制造、运输、使用及回收五大阶段实施全过程多维环境影响评估。"
        rightSlot={
          <SlicerGroup
            label="评价边界"
            value={boundary}
            onChange={setBoundary}
            size="sm"
            options={[
              { value: 'cradle_to_grave', label: '从摇篮到坟墓 (全周期)' },
              { value: 'cradle_to_gate', label: '从摇篮到大门 (出厂前)' },
            ]}
          />
        }
      />

      <MetricStrip
        items={[
          {
            label: `单件 ${meta.short} (${boundary === 'cradle_to_gate' ? '出厂前' : '全周期'})`,
            value: `${totalImpact.toFixed(1)} ${meta.unit}`,
            subtext: `主要热点阶段：${dominantStage?.stage ?? '-'}`,
            tone: 'nominal',
          },
          {
            label: '单件累积能耗 CED',
            value: `${totalEnergyMj.toFixed(1)} MJ`,
            subtext: `生产清洁能源占比 ${params.cleanEnergyShare}%`,
            tone: 'info',
          },
          {
            label: '单件水资源足迹',
            value: `${totalWaterL.toFixed(1)} L`,
            subtext: `绿材替代节水优化中`,
          },
          {
            label: '单件酸化潜值 AP',
            value: `${totalAcidG.toFixed(1)} gSO2e`,
            subtext: `含运输燃料硫氮氧化物折算`,
            tone: 'warning',
          },
        ]}
      />

      <div className="bg-white border border-[#E2E8E5] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <SlicerGroup
          label="环境影响评价类别切片"
          value={impact}
          onChange={setImpact}
          size="sm"
          options={(Object.keys(IMPACT_META) as ImpactCategory[]).map((k) => ({
            value: k,
            label: IMPACT_META[k].short,
          }))}
        />
        <span className="text-xs text-[#5D6E67] font-mono tabular-nums">
          核算功能单位：1 件标准产出产品 ({meta.label})
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Stage Breakdown Bars */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-[#14231D]">
              生命周期五阶段贡献分布（{meta.label}）
            </h3>
            <p className="text-xs text-[#5D6E67]">负值代表闭环回收与再制造实现的环境负荷抵扣（Credit）</p>
          </div>

          <div className="space-y-4">
            {activeStages.map((stage, idx) => {
              const val = stage[impact];
              const pctWidth = Math.max(3, (Math.abs(val) / maxStageAbs) * 100);
              const sharePct = totalImpact !== 0 ? (val / totalImpact) * 100 : 0;
              const isCredit = val < 0;
              return (
                <div key={stage.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#14231D]">
                      0{idx + 1}. {stage.stage}
                    </span>
                    <span className="font-mono tabular-nums text-[#33443D]">
                      <span className={isCredit ? 'text-[#0D7A5F] font-semibold' : ''}>
                        {val > 0 ? val.toFixed(2) : val.toFixed(2)} {meta.unit}
                      </span>
                      <span className="text-[#6E7F78] ml-2">({sharePct.toFixed(1)}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-3.5 bg-[#F2F5F3] rounded-md overflow-hidden flex items-center">
                    <div
                      className="h-full rounded-md transition-all duration-200"
                      style={{
                        width: `${pctWidth}%`,
                        backgroundColor: isCredit ? '#10B981' : meta.color,
                        opacity: isCredit ? 0.75 : 0.88 - idx * 0.08,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Lifecycle Quick Tuners */}
          <div className="pt-4 border-t border-[#EEF2F0] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SliderControl
              label="绿色低碳原料比例"
              value={params.greenMaterialRatio}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdate({ greenMaterialRatio: v })}
            />
            <SliderControl
              label="生命末期产品回收率"
              value={params.recyclingRate}
              min={0}
              max={95}
              unit="%"
              onChange={(v) => onUpdate({ recyclingRate: v })}
            />
          </div>
        </div>

        {/* Right: Multi-Indicator Radar */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
          <div className="border-b border-[#EEF2F0] pb-3">
            <h3 className="text-sm font-semibold text-[#14231D]">多维环境影响归一化雷达</h3>
            <p className="text-xs text-[#5D6E67]">得分越高代表该维度环境友好度越优（对比行业传统基准）</p>
          </div>

          <RadarChartSvg
            size={260}
            primaryLabel="当前LCA绩效"
            baselineLabel="传统线性基准"
            axes={[
              {
                label: '低碳表现',
                value: Math.min(98, 60 + metrics.reductionVsBenchmarkPct),
                baseline: 55,
              },
              {
                label: '节能表现',
                value: Math.max(25, Math.min(98, 95 - params.energyPerUnitKwh * 1.1 + params.cleanEnergyShare * 0.2)),
                baseline: 52,
              },
              {
                label: '节水效能',
                value: Math.min(98, 52 + params.greenMaterialRatio * 0.35 + params.recyclingRate * 0.12),
                baseline: 50,
              },
              {
                label: '低酸化洁净',
                value: Math.min(98, 48 + params.evRailTransportShare * 0.4 + params.cleanEnergyShare * 0.12),
                baseline: 54,
              },
              {
                label: '末期循环抵扣',
                value: metrics.circularityIndex,
                baseline: 38,
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
};
