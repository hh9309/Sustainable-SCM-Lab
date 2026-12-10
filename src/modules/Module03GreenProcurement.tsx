import React, { useMemo, useState } from 'react';
import { SUPPLIER_CATALOG } from '../data/industryCases';
import { ComputedMetrics, LabParams, SupplierItem } from '../types/lab';
import { MetricStrip, SectionHeader, SliderControl, SlicerGroup } from '../components/ui/LabControls';
import { RadarChartSvg, SupplierQuadrantSvg } from '../components/charts/LabVisuals';
import { Check } from 'lucide-react';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
  onUpdate: (patch: Partial<LabParams>) => void;
}

export const Module03GreenProcurement: React.FC<Props> = ({ params, metrics, onUpdate }) => {
  const [tierFilter, setTierFilter] = useState<'all' | 'Tier 1' | 'Tier 2' | 'iso'>('all');
  const [sortBy, setSortBy] = useState<'esg' | 'carbon' | 'price'>('esg');
  const [focusedSupplierId, setFocusedSupplierId] = useState<string>(SUPPLIER_CATALOG[0].id);

  const filteredSuppliers = useMemo(() => {
    return SUPPLIER_CATALOG.filter((s) => {
      if (tierFilter === 'Tier 1') return s.tier === 'Tier 1';
      if (tierFilter === 'Tier 2') return s.tier === 'Tier 2';
      if (tierFilter === 'iso') return s.iso14001;
      return true;
    }).sort((a, b) => {
      if (sortBy === 'esg') return b.esgScore - a.esgScore;
      if (sortBy === 'carbon') return a.carbonIntensity - b.carbonIntensity;
      return a.unitPrice - b.unitPrice;
    });
  }, [tierFilter, sortBy]);

  const activeSuppliers = useMemo(
    () => SUPPLIER_CATALOG.filter((s) => params.selectedSupplierIds.includes(s.id)),
    [params.selectedSupplierIds]
  );

  const focusedSupplier: SupplierItem =
    SUPPLIER_CATALOG.find((s) => s.id === focusedSupplierId) ?? SUPPLIER_CATALOG[0];

  const avgEsg =
    activeSuppliers.length > 0
      ? activeSuppliers.reduce((a, b) => a + b.esgScore, 0) / activeSuppliers.length
      : 0;
  const avgCarbon =
    activeSuppliers.length > 0
      ? activeSuppliers.reduce((a, b) => a + b.carbonIntensity, 0) / activeSuppliers.length
      : 0;
  const avgRenewable =
    activeSuppliers.length > 0
      ? activeSuppliers.reduce((a, b) => a + b.renewablePct, 0) / activeSuppliers.length
      : 0;

  const toggleSupplier = (id: string) => {
    const exists = params.selectedSupplierIds.includes(id);
    if (exists && params.selectedSupplierIds.length <= 1) {
      return; // Maintain at least 1 supplier in active portfolio
    }
    const next = exists
      ? params.selectedSupplierIds.filter((x) => x !== id)
      : [...params.selectedSupplierIds, id];
    onUpdate({ selectedSupplierIds: next });
  };

  const selectTopGreen = () => {
    const topIds = [...SUPPLIER_CATALOG]
      .sort((a, b) => b.esgScore - a.esgScore)
      .slice(0, 3)
      .map((s) => s.id);
    onUpdate({ selectedSupplierIds: topIds, greenMaterialRatio: Math.max(params.greenMaterialRatio, 70) });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="03"
        title="绿色采购与供应商评价"
        subtitle="基于ESG绩效、隐含碳强度与ISO 14001认证筛选上下游供应商组合，实时联动上游Scope 3排放与采购成本。"
        rightSlot={
          <button
            type="button"
            onClick={selectTopGreen}
            className="px-4 py-2 rounded-lg bg-[#0D7A5F] text-white text-xs font-medium hover:bg-[#0A624C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            优选Top 3绿色供应商
          </button>
        }
      />

      <MetricStrip
        items={[
          {
            label: '入选供应商平均ESG评分',
            value: `${avgEsg.toFixed(1)} 分`,
            subtext: `已选 ${activeSuppliers.length} 家核心供应商`,
            tone: avgEsg >= 80 ? 'nominal' : 'warning',
          },
          {
            label: '供应商平均碳强度',
            value: `${avgCarbon.toFixed(2)} kg`,
            subtext: `上游原料总排放 ${metrics.scope3UpstreamTons.toFixed(1)} tCO2e`,
            tone: avgCarbon <= 8 ? 'nominal' : 'warning',
          },
          {
            label: '供应商平均绿电比例',
            value: `${avgRenewable.toFixed(1)}%`,
            subtext: `绿色原料采购比例 ${params.greenMaterialRatio}%`,
            tone: 'info',
          },
          {
            label: '年度原料采购总成本',
            value: `${metrics.procurementCostWan.toFixed(1)} 万元`,
            subtext: '含绿色原材料溢价与再生替代',
          },
        ]}
      />

      {/* Slicer & Filter Toolbar */}
      <div className="bg-white border border-[#E2E8E5] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <SlicerGroup
          label="层级与认证切片"
          value={tierFilter}
          onChange={setTierFilter}
          size="sm"
          options={[
            { value: 'all', label: '全部供应商' },
            { value: 'Tier 1', label: '一级供应商' },
            { value: 'Tier 2', label: '二级供应商' },
            { value: 'iso', label: '已获ISO 14001' },
          ]}
        />
        <SlicerGroup
          label="排序依据"
          value={sortBy}
          onChange={setSortBy}
          size="sm"
          options={[
            { value: 'esg', label: 'ESG综合评分' },
            { value: 'carbon', label: '碳强度从低到高' },
            { value: 'price', label: '采购单价从低到高' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Supplier Evaluation Table */}
        <div className="lg:col-span-8 bg-white border border-[#E2E8E5] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8E5] bg-[#F7F9F8] text-xs font-medium text-[#52645D]">
                  <th className="py-3 px-4">纳入组合</th>
                  <th className="py-3 px-4">供应商名称与区域</th>
                  <th className="py-3 px-3 text-right">ESG分</th>
                  <th className="py-3 px-3 text-right">碳强度(kg)</th>
                  <th className="py-3 px-3 text-right">再生料%</th>
                  <th className="py-3 px-4 text-right">单价(元)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-[13px]">
                {filteredSuppliers.map((sup) => {
                  const selected = params.selectedSupplierIds.includes(sup.id);
                  const focused = sup.id === focusedSupplier.id;
                  return (
                    <tr
                      key={sup.id}
                      onClick={() => setFocusedSupplierId(sup.id)}
                      className={`transition-colors cursor-pointer ${
                        focused ? 'bg-[#F2F7F5]' : 'hover:bg-[#FAFBFB]'
                      }`}
                    >
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => toggleSupplier(sup.id)}
                          aria-label={`选择 ${sup.name}`}
                          className={`w-5 h-5 rounded flex items-center justify-center border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#0D7A5F] border-[#0D7A5F] text-white'
                              : 'bg-white border-[#C4D0CA] hover:border-[#0D7A5F]'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#14231D]">{sup.name}</div>
                        <div className="text-xs text-[#6E7F78]">
                          {sup.tier} · {sup.region} · {sup.iso14001 ? 'ISO14001' : '未认证'}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-semibold tabular-nums ${
                          sup.esgScore >= 85
                            ? 'text-[#0D7A5F]'
                            : sup.esgScore >= 70
                            ? 'text-[#B45309]'
                            : 'text-[#DC2626]'
                        }`}
                      >
                        {sup.esgScore}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#33443D]">
                        {sup.carbonIntensity.toFixed(1)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#33443D]">
                        {sup.recycledContentPct}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#14231D]">
                        ¥{sup.unitPrice}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-5 border-t border-[#E2E8E5] space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#14231D]">供应商「采购单价—碳强度—ESG」二维象限分布</h3>
              <p className="text-xs text-[#5D6E67]">气泡大小映射ESG评分，点击气泡可聚焦右侧雷达画像；左下象限代表低成本低碳排优选区</p>
            </div>
            <SupplierQuadrantSvg
              points={SUPPLIER_CATALOG.map((s) => ({
                id: s.id,
                name: s.name,
                price: s.unitPrice,
                carbon: s.carbonIntensity,
                esg: s.esgScore,
                selected: params.selectedSupplierIds.includes(s.id),
                focused: s.id === focusedSupplier.id,
              }))}
              onSelectPoint={(id) => setFocusedSupplierId(id)}
            />
          </div>
        </div>

        {/* Right: Focused Supplier ESG Radar + Procurement Green Ratio Slider */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
            <div className="border-b border-[#EEF2F0] pb-3">
              <div className="text-xs text-[#5D6E67]">{focusedSupplier.category}</div>
              <h3 className="text-base font-semibold text-[#14231D] mt-0.5">{focusedSupplier.name}</h3>
            </div>

            <RadarChartSvg
              size={220}
              primaryLabel={focusedSupplier.name.slice(0, 6)}
              baselineLabel="准入及格线"
              axes={[
                { label: '环境(E)', value: focusedSupplier.environmentalScore, baseline: 70 },
                { label: '社会(S)', value: focusedSupplier.socialScore, baseline: 70 },
                { label: '治理(G)', value: focusedSupplier.governanceScore, baseline: 70 },
                { label: '绿电比例', value: focusedSupplier.renewablePct, baseline: 50 },
                { label: '再生含量', value: focusedSupplier.recycledContentPct, baseline: 40 },
              ]}
            />

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#EEF2F0] text-xs">
              <div>
                <span className="text-[#6E7F78]">交付周期</span>
                <div className="font-mono font-semibold text-[#14231D] tabular-nums mt-0.5">
                  {focusedSupplier.leadTimeDays} 天
                </div>
              </div>
              <div>
                <span className="text-[#6E7F78]">环境认证</span>
                <div className="font-medium text-[#0D7A5F] mt-0.5">
                  {focusedSupplier.iso14001 ? 'ISO 14001 已认证' : '待体系辅导'}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-3">
            <SliderControl
              label="绿色环保材料采购占比"
              value={params.greenMaterialRatio}
              min={0}
              max={100}
              step={1}
              unit="%"
              hint="提高低碳与再生原料采购比例，直接降低Scope 3上游隐含碳。"
              onChange={(v) => onUpdate({ greenMaterialRatio: v })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
