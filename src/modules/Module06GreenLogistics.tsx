import React, { useState } from 'react';
import { ComputedMetrics, LabParams } from '../types/lab';
import { MetricStrip, SectionHeader, SliderControl, SlicerGroup } from '../components/ui/LabControls';
import { HorizontalStackedBar } from '../components/charts/LabVisuals';
import { Sparkles } from 'lucide-react';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
  onUpdate: (patch: Partial<LabParams>) => void;
}

export const Module06GreenLogistics: React.FC<Props> = ({ params, metrics, onUpdate }) => {
  const [corridorMode, setCorridorMode] = useState<'regional' | 'national' | 'cross_border'>('national');

  const applyCorridor = (mode: 'regional' | 'national' | 'cross_border') => {
    setCorridorMode(mode);
    if (mode === 'regional') onUpdate({ transportDistanceKm: 280 });
    if (mode === 'national') onUpdate({ transportDistanceKm: 680 });
    if (mode === 'cross_border') onUpdate({ transportDistanceKm: 1450 });
  };

  const applyOptimalLogistics = () => {
    onUpdate({
      evRailTransportShare: 76,
      loadConsolidationRate: 92,
    });
  };

  const road = metrics.logisticsModes[0];
  const ev = metrics.logisticsModes[1];
  const rail = metrics.logisticsModes[2];

  const freightIntensity =
    metrics.scope3LogisticsTons / Math.max(1, (params.annualOutputUnits * params.transportDistanceKm) / 100);

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="06"
        title="绿色物流与运输优化"
        subtitle="协同优化干线运输距离、公转铁与电动重卡联运比例及车辆满载率，寻求物流成本与碳排的双重帕累托最优。"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <SlicerGroup
              value={corridorMode}
              onChange={applyCorridor}
              size="sm"
              options={[
                { value: 'regional', label: '区域短驳 (280km)' },
                { value: 'national', label: '全国干线 (680km)' },
                { value: 'cross_border', label: '跨区枢纽 (1450km)' },
              ]}
            />
            <button
              type="button"
              onClick={applyOptimalLogistics}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D7A5F] text-white text-xs font-medium hover:bg-[#0A624C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> 求解最优联运配比
            </button>
          </div>
        }
      />

      <MetricStrip
        items={[
          {
            label: '物流运输年度碳排',
            value: `${metrics.scope3LogisticsTons.toFixed(1)} t`,
            subtext: `占全链总碳排 ${((metrics.scope3LogisticsTons / metrics.grossCarbonTons) * 100).toFixed(1)}%`,
            tone: 'warning',
          },
          {
            label: '正逆向物流总成本',
            value: `${(metrics.logisticsCostWan + metrics.reverseLogisticsCostWan).toFixed(1)} 万元`,
            subtext: `正向 ${metrics.logisticsCostWan.toFixed(1)} 万 · 逆向 ${metrics.reverseLogisticsCostWan.toFixed(1)} 万`,
          },
          {
            label: '低碳联运分担率 (EV+铁)',
            value: `${params.evRailTransportShare}%`,
            subtext: `电卡 ${ev.sharePct}% · 铁路 ${rail.sharePct}%`,
            tone: 'nominal',
          },
          {
            label: '车货匹配与满载率',
            value: `${params.loadConsolidationRate}%`,
            subtext: `单位周转碳强指数 ${freightIntensity.toFixed(2)}`,
            tone: 'info',
          },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Transport Network Diagram */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#14231D]">多式联运网络路径与流向拓扑</h3>
              <p className="text-xs text-[#5D6E67]">线条粗细实时映射不同运输方式承担的货运周转份额</p>
            </div>
            <span className="font-mono text-xs text-[#0D7A5F] tabular-nums">
              平均运距 {params.transportDistanceKm} km
            </span>
          </div>

          <div className="w-full overflow-x-auto bg-[#F8FAF9] border border-[#E6ECE9] rounded-lg p-3">
            <svg viewBox="0 0 640 230" className="w-full min-w-[500px] h-auto">
              {/* Routes: Origin -> Hub -> Distribution -> Market */}
              {/* Road route (top arc) */}
              <path
                d="M 85 115 Q 230 30 375 115"
                fill="none"
                stroke="#D97706"
                strokeWidth={Math.max(1.5, (road.sharePct / 100) * 10)}
                strokeOpacity={0.85}
              />
              {/* EV truck route (middle straight) */}
              <path
                d="M 85 115 L 375 115"
                fill="none"
                stroke="#0D7A5F"
                strokeWidth={Math.max(1.5, (ev.sharePct / 100) * 12)}
                strokeOpacity={0.9}
              />
              {/* Rail route (bottom arc) */}
              <path
                d="M 85 115 Q 230 200 375 115"
                fill="none"
                stroke="#0284C7"
                strokeWidth={Math.max(1.5, (rail.sharePct / 100) * 12)}
                strokeDasharray="6 3"
                strokeOpacity={0.9}
              />
              {/* Last mile Hub -> Market */}
              <path
                d="M 375 115 L 555 115"
                fill="none"
                stroke="#33443D"
                strokeWidth={Math.max(2.5, (params.loadConsolidationRate / 100) * 6)}
              />

              {/* Route labels */}
              <text x="230" y="54" textAnchor="middle" className="fill-[#B45309] text-[11px] font-medium">
                柴油公路 {road.sharePct}% ({road.carbonTons} t)
              </text>
              <text x="230" y="104" textAnchor="middle" className="fill-[#0D7A5F] text-[11px] font-medium">
                电动重卡 {ev.sharePct}% ({ev.carbonTons} t)
              </text>
              <text x="230" y="178" textAnchor="middle" className="fill-[#0284C7] text-[11px] font-medium">
                电气化铁路 {rail.sharePct}% ({rail.carbonTons} t)
              </text>
              <text x="465" y="102" textAnchor="middle" className="fill-[#43544D] text-[11px]">
                满载率 {params.loadConsolidationRate}%
              </text>

              {/* Nodes */}
              {[
                { x: 85, y: 115, title: '生产装配基地', sub: '原料集散' },
                { x: 375, y: 115, title: '区域零碳枢纽', sub: '多式换装' },
                { x: 555, y: 115, title: '终端消费市场', sub: '绿色履约' },
              ].map((node) => (
                <g key={node.title}>
                  <circle cx={node.x} cy={node.y} r={24} fill="#FFFFFF" stroke="#0D7A5F" strokeWidth={2} />
                  <text x={node.x} y={node.y + 38} textAnchor="middle" className="fill-[#14231D] text-[11px] font-semibold">
                    {node.title}
                  </text>
                  <text x={node.x} y={node.y + 52} textAnchor="middle" className="fill-[#6E7F78] text-[10px]">
                    {node.sub}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <HorizontalStackedBar
            unit="tCO2e"
            segments={[
              { label: '传统柴油公路', value: road.carbonTons, color: '#D97706' },
              { label: '新能源电动重卡', value: ev.carbonTons, color: '#0D7A5F' },
              { label: '电气化铁路联运', value: rail.carbonTons, color: '#0284C7' },
            ]}
          />
        </div>

        {/* Controls & Mode Comparison Table */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#14231D] border-b border-[#EEF2F0] pb-2.5">
              物流路径与运力参数调节
            </h3>
            <SliderControl
              label="干线平均运输距离"
              value={params.transportDistanceKm}
              min={100}
              max={1800}
              step={20}
              unit="km"
              onChange={(v) => onUpdate({ transportDistanceKm: v })}
            />
            <SliderControl
              label="新能源与铁路多式联运占比"
              value={params.evRailTransportShare}
              min={0}
              max={100}
              step={1}
              unit="%"
              hint="提高绿色运力占比可大幅降低单位吨公里碳排放因子。"
              onChange={(v) => onUpdate({ evRailTransportShare: v })}
            />
            <SliderControl
              label="共同配送与车辆满载率"
              value={params.loadConsolidationRate}
              min={50}
              max={98}
              step={1}
              unit="%"
              hint="减少空驶折返与拼单冗余，同步压降成本与碳排。"
              onChange={(v) => onUpdate({ loadConsolidationRate: v })}
            />
          </div>

          <div className="bg-white border border-[#E2E8E5] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8E5] text-sm font-semibold text-[#14231D]">
              分运输方式经济与排放明细
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F9F8] border-b border-[#E2E8E5] text-[#52645D]">
                  <th className="py-2.5 px-4">运输方式</th>
                  <th className="py-2.5 px-3 text-right">份额</th>
                  <th className="py-2.5 px-3 text-right">碳排(t)</th>
                  <th className="py-2.5 px-4 text-right">运费(万)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] tabular-nums font-mono">
                {metrics.logisticsModes.map((m) => (
                  <tr key={m.mode} className="hover:bg-[#FAFBFB]">
                    <td className="py-2.5 px-4 font-sans font-medium text-[#14231D]">{m.mode}</td>
                    <td className="py-2.5 px-3 text-right text-[#52645D]">{m.sharePct}%</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-[#14231D]">{m.carbonTons}</td>
                    <td className="py-2.5 px-4 text-right text-[#33443D]">{m.costWan}</td>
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
