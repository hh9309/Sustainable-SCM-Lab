import React, { useState } from 'react';
import { ComputedMetrics, LabParams } from '../types/lab';
import { MetricStrip, SectionHeader, SliderControl, SlicerGroup } from '../components/ui/LabControls';
import { CarbonWaterfallSvg, HorizontalStackedBar } from '../components/charts/LabVisuals';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
  onUpdate: (patch: Partial<LabParams>) => void;
}

type GridRegion = 'north' | 'east' | 'south' | 'hydro_sw' | 'eu_clean';

const GRID_FACTORS: Record<GridRegion, { label: string; factor: number }> = {
  north: { label: '华北电网 (0.68)', factor: 0.68 },
  east: { label: '华东电网 (0.57)', factor: 0.57 },
  south: { label: '南方电网 (0.46)', factor: 0.46 },
  hydro_sw: { label: '西南水电区 (0.18)', factor: 0.18 },
  eu_clean: { label: '北欧低碳电网 (0.11)', factor: 0.11 },
};

export const Module04CarbonAccounting: React.FC<Props> = ({ params, metrics, onUpdate }) => {
  const [scopeFocus, setScopeFocus] = useState<'all' | 'scope12' | 'scope3'>('all');

  const currentGridRegion = (Object.keys(GRID_FACTORS) as GridRegion[]).find(
    (k) => Math.abs(GRID_FACTORS[k].factor - params.gridEmissionFactor) < 0.025
  ) ?? 'east';

  const allLedgerRows = [
    {
      scope: 'Scope 1',
      category: '直接燃料燃烧与工艺过程排放',
      driver: `生产端常规燃料 & 工艺 (${params.annualOutputUnits}万件)`,
      tons: metrics.scope1Tons,
      share: (metrics.scope1Tons / metrics.grossCarbonTons) * 100,
      group: 'scope12',
    },
    {
      scope: 'Scope 2',
      category: '外购电力与热力间接排放',
      driver: `单耗 ${params.energyPerUnitKwh} kWh × 因子 ${params.gridEmissionFactor.toFixed(2)} × 非绿电 ${(100 - params.cleanEnergyShare).toFixed(0)}%`,
      tons: metrics.scope2Tons,
      share: (metrics.scope2Tons / metrics.grossCarbonTons) * 100,
      group: 'scope12',
    },
    {
      scope: 'Scope 3 上游',
      category: '外购原材料与零部件隐含碳',
      driver: `绿色原料占比 ${params.greenMaterialRatio}%`,
      tons: metrics.scope3UpstreamTons,
      share: (metrics.scope3UpstreamTons / metrics.grossCarbonTons) * 100,
      group: 'scope3',
    },
    {
      scope: 'Scope 3 物流',
      category: '上下游干线运输与配送排放',
      driver: `运距 ${params.transportDistanceKm} km · 新能源/铁路联运 ${params.evRailTransportShare}%`,
      tons: metrics.scope3LogisticsTons,
      share: (metrics.scope3LogisticsTons / metrics.grossCarbonTons) * 100,
      group: 'scope3',
    },
    {
      scope: 'Scope 3 下游',
      category: '产品使用阶段能耗与生命末期处置',
      driver: `回收率 ${params.recyclingRate}%`,
      tons: metrics.scope3DownstreamAndWasteTons,
      share: (metrics.scope3DownstreamAndWasteTons / metrics.grossCarbonTons) * 100,
      group: 'scope3',
    },
  ];

  const visibleRows = allLedgerRows.filter((r) => scopeFocus === 'all' || r.group === scopeFocus);

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="04"
        title="碳排放核算与碳足迹"
        subtitle="依据 GHG Protocol 企业价值链标准与 ISO 14067 产品碳足迹规范，精细化核算 Scope 1/2/3 与循环碳抵扣。"
        rightSlot={
          <SlicerGroup
            label="区域电网切片"
            value={currentGridRegion}
            onChange={(region) => onUpdate({ gridEmissionFactor: GRID_FACTORS[region].factor })}
            size="sm"
            options={(Object.keys(GRID_FACTORS) as GridRegion[]).map((k) => ({
              value: k,
              label: GRID_FACTORS[k].label.split(' ')[0],
            }))}
          />
        }
      />

      <MetricStrip
        items={[
          {
            label: '全链总碳排 (未抵扣)',
            value: `${metrics.grossCarbonTons.toFixed(1)} t`,
            subtext: `Scope 3 占比 ${((metrics.scope3Tons / metrics.grossCarbonTons) * 100).toFixed(1)}%`,
          },
          {
            label: '净碳排放总量',
            value: `${metrics.netCarbonTons.toFixed(1)} t`,
            subtext: `循环再制造抵扣 -${metrics.circularOffsetTons.toFixed(1)} tCO2e`,
            tone: 'nominal',
          },
          {
            label: '单位产品碳足迹',
            value: `${metrics.carbonPerUnitKg.toFixed(2)} kg`,
            subtext: `行业基准 ${metrics.benchmarkCarbonKg.toFixed(1)} kgCO2e/件`,
            tone: metrics.carbonPerUnitKg <= metrics.benchmarkCarbonKg ? 'nominal' : 'alert',
          },
          {
            label: 'Scope 1 + 2 直接与能源排放',
            value: `${(metrics.scope1Tons + metrics.scope2Tons).toFixed(1)} t`,
            subtext: `占总排 ${(((metrics.scope1Tons + metrics.scope2Tons) / metrics.grossCarbonTons) * 100).toFixed(1)}%`,
            tone: 'info',
          },
        ]}
      />

      {/* Stacked Scope Composition */}
      <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#14231D]">Scope 1 / Scope 2 / Scope 3 排放结构分布</h3>
            <p className="text-xs text-[#5D6E67]">悬停色块查看各排放源吨位与结构占比</p>
          </div>
          <span className="font-mono text-xs text-[#0D7A5F] tabular-nums">
            当前电网因子: {params.gridEmissionFactor.toFixed(2)} kgCO2e/kWh
          </span>
        </div>

        <HorizontalStackedBar
          unit="tCO2e"
          segments={[
            { label: 'Scope 1 直接排放', value: metrics.scope1Tons, color: '#14231D' },
            { label: 'Scope 2 外购能源', value: metrics.scope2Tons, color: '#0284C7' },
            { label: 'Scope 3 上游原料', value: metrics.scope3UpstreamTons, color: '#0D7A5F' },
            { label: 'Scope 3 物流运输', value: metrics.scope3LogisticsTons, color: '#D97706' },
            { label: 'Scope 3 下游与处置', value: metrics.scope3DownstreamAndWasteTons, color: '#64748B' },
          ]}
        />
      </div>

      {/* Carbon Waterfall & Benchmark Comparison */}
      <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#14231D]">全链碳排放累加与循环抵扣瀑布桥梁图</h3>
            <p className="text-xs text-[#5D6E67]">直观呈现从 Scope 1/2/3 排放累加、经闭环再制造抵扣后与行业基准总量线的差距</p>
          </div>
          <span className="font-mono text-xs text-[#0D7A5F] tabular-nums">
            净碳排 {metrics.netCarbonTons.toFixed(1)} t vs 基准 {((metrics.benchmarkCarbonKg * params.annualOutputUnits * 10000) / 1000).toFixed(1)} t
          </span>
        </div>
        <CarbonWaterfallSvg
          benchmarkTons={(metrics.benchmarkCarbonKg * params.annualOutputUnits * 10000) / 1000}
          steps={[
            { label: 'Scope 1', value: metrics.scope1Tons, color: '#14231D' },
            { label: 'Scope 2', value: metrics.scope2Tons, color: '#0284C7' },
            { label: 'S3 上游', value: metrics.scope3UpstreamTons, color: '#0D7A5F' },
            { label: 'S3 物流', value: metrics.scope3LogisticsTons, color: '#D97706' },
            { label: 'S3 下游', value: metrics.scope3DownstreamAndWasteTons, color: '#64748B' },
            { label: '循环抵扣', value: -metrics.circularOffsetTons, color: '#10B981' },
            { label: '净碳排', value: metrics.netCarbonTons, isTotal: true, color: '#0D7A5F' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Accounting Parameters */}
        <div className="lg:col-span-4 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#14231D] border-b border-[#EEF2F0] pb-2.5">
            排放因子与能源结构调整
          </h3>
          <SliderControl
            label="电网基准排放因子 EF_grid"
            value={params.gridEmissionFactor}
            min={0.1}
            max={0.85}
            step={0.01}
            unit="kgCO2e/kWh"
            onChange={(v) => onUpdate({ gridEmissionFactor: v })}
          />
          <SliderControl
            label="绿电/光伏直供比例"
            value={params.cleanEnergyShare}
            min={0}
            max={100}
            step={1}
            unit="%"
            onChange={(v) => onUpdate({ cleanEnergyShare: v })}
          />
          <SliderControl
            label="单位产品电耗"
            value={params.energyPerUnitKwh}
            min={6}
            max={60}
            step={1}
            unit="kWh/件"
            onChange={(v) => onUpdate({ energyPerUnitKwh: v })}
          />
          <SliderControl
            label="绿色原料采购占比"
            value={params.greenMaterialRatio}
            min={0}
            max={100}
            step={1}
            unit="%"
            onChange={(v) => onUpdate({ greenMaterialRatio: v })}
          />
        </div>

        {/* Accounting Ledger Table */}
        <div className="lg:col-span-8 bg-white border border-[#E2E8E5] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8E5] flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-[#14231D]">GHG 碳核算明细台账</h3>
            <SlicerGroup
              value={scopeFocus}
              onChange={setScopeFocus}
              size="sm"
              options={[
                { value: 'all', label: '全范围' },
                { value: 'scope12', label: 'Scope 1 & 2' },
                { value: 'scope3', label: 'Scope 3 价值链' },
              ]}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8E5] bg-[#F7F9F8] text-xs font-medium text-[#52645D]">
                  <th className="py-2.5 px-4">核算范围</th>
                  <th className="py-2.5 px-4">排放活动源</th>
                  <th className="py-2.5 px-4">核心参数驱动</th>
                  <th className="py-2.5 px-4 text-right">排放量(tCO2e)</th>
                  <th className="py-2.5 px-4 text-right">占比</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-[13px]">
                {visibleRows.map((row) => (
                  <tr key={row.scope} className="hover:bg-[#FAFBFB]">
                    <td className="py-3 px-4 font-medium text-[#0D7A5F] whitespace-nowrap">{row.scope}</td>
                    <td className="py-3 px-4 text-[#14231D]">{row.category}</td>
                    <td className="py-3 px-4 text-xs text-[#5D6E67]">{row.driver}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#14231D]">
                      {row.tons.toFixed(1)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#52645D]">
                      {row.share.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
