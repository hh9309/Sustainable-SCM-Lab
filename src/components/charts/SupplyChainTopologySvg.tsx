import React, { useState } from 'react';
import { ComputedMetrics, LabParams } from '../../types/lab';

type NodeId = 'supplier' | 'manufacturing' | 'logistics' | 'recovery';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
}

export const SupplyChainTopologySvg: React.FC<Props> = ({ params, metrics }) => {
  const [selectedNode, setSelectedNode] = useState<NodeId>('manufacturing');

  const totalFlow = Math.max(1, metrics.grossCarbonTons);
  const supShare = (metrics.scope3UpstreamTons / totalFlow) * 100;
  const mfgTons = metrics.scope1Tons + metrics.scope2Tons;
  const mfgShare = (mfgTons / totalFlow) * 100;
  const logShare = (metrics.scope3LogisticsTons / totalFlow) * 100;
  const eolTons = metrics.scope3DownstreamAndWasteTons;
  const offsetTons = metrics.circularOffsetTons;

  const strokeWidthFor = (tons: number) =>
    Math.max(2.2, Math.min(12, 2 + (tons / totalFlow) * 18));

  const nodeDetails: Record<
    NodeId,
    {
      title: string;
      scopeTag: string;
      carbonLabel: string;
      shareLabel: string;
      driverText: string;
    }
  > = {
    supplier: {
      title: '绿色供应商节点',
      scopeTag: 'Scope 3 上游隐含碳',
      carbonLabel: `${metrics.scope3UpstreamTons.toFixed(1)} tCO2e`,
      shareLabel: `占总排 ${supShare.toFixed(1)}%`,
      driverText: `已选 ${params.selectedSupplierIds.length} 家供应商 · 绿色原料采购比例 ${params.greenMaterialRatio}%`,
    },
    manufacturing: {
      title: '智能绿色制造中心',
      scopeTag: 'Scope 1 直接 + Scope 2 能源',
      carbonLabel: `${mfgTons.toFixed(1)} tCO2e`,
      shareLabel: `占总排 ${mfgShare.toFixed(1)}%`,
      driverText: `清洁能源比例 ${params.cleanEnergyShare}% · 单耗 ${params.energyPerUnitKwh} kWh/件 · 电网因子 ${params.gridEmissionFactor.toFixed(2)}`,
    },
    logistics: {
      title: '多式联运物流节点',
      scopeTag: 'Scope 3 干线运输与配送',
      carbonLabel: `${metrics.scope3LogisticsTons.toFixed(1)} tCO2e`,
      shareLabel: `占总排 ${logShare.toFixed(1)}%`,
      driverText: `平均运距 ${params.transportDistanceKm} km · 电动/铁路联运 ${params.evRailTransportShare}% · 满载率 ${params.loadConsolidationRate}%`,
    },
    recovery: {
      title: '逆向回收与再制造站点',
      scopeTag: '末端处置与闭环碳抵扣',
      carbonLabel: `抵扣 -${offsetTons.toFixed(1)} tCO2e`,
      shareLabel: `下游与处置 ${eolTons.toFixed(1)} tCO2e`,
      driverText: `废旧回收率 ${params.recyclingRate}% · 再制造转化率 ${params.remanufacturingRate}% · 循环回用 ${metrics.circularFlows.recycledInputTons.toFixed(0)} 吨`,
    },
  };

  const active = nodeDetails[selectedNode];

  const nodes: {
    id: NodeId;
    x: number;
    y: number;
    title: string;
    metric: string;
    sub: string;
    accent: string;
  }[] = [
    {
      id: 'supplier',
      x: 90,
      y: 105,
      title: '绿色供应商',
      metric: `${metrics.scope3UpstreamTons.toFixed(0)} t`,
      sub: 'Scope 3 上游',
      accent: '#0D7A5F',
    },
    {
      id: 'manufacturing',
      x: 270,
      y: 105,
      title: '制造中心',
      metric: `${mfgTons.toFixed(0)} t`,
      sub: 'Scope 1 + 2',
      accent: '#0284C7',
    },
    {
      id: 'logistics',
      x: 455,
      y: 105,
      title: '物流节点',
      metric: `${metrics.scope3LogisticsTons.toFixed(0)} t`,
      sub: '多式联运',
      accent: '#D97706',
    },
    {
      id: 'recovery',
      x: 635,
      y: 105,
      title: '回收站点',
      metric: `-${offsetTons.toFixed(0)} t`,
      sub: '闭环抵扣',
      accent: '#10B981',
    },
  ];

  return (
    <div className="space-y-3">
      <div className="w-full overflow-x-auto bg-[#F8FAF9] border border-[#E6ECE9] rounded-lg p-3">
        <svg viewBox="0 0 725 235" className="w-full min-w-[540px] h-auto select-none">
          <defs>
            <marker id="arrow-jade" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#0D7A5F" />
            </marker>
            <marker id="arrow-blue" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#0284C7" />
            </marker>
            <marker id="arrow-amber" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#D97706" />
            </marker>
            <marker id="arrow-loop" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#10B981" />
            </marker>
          </defs>

          {/* Forward carbon flow edges */}
          <line
            x1="148"
            y1="105"
            x2="206"
            y2="105"
            stroke="#0D7A5F"
            strokeWidth={strokeWidthFor(metrics.scope3UpstreamTons)}
            strokeOpacity={selectedNode === 'supplier' || selectedNode === 'manufacturing' ? 0.95 : 0.45}
            markerEnd="url(#arrow-jade)"
          />
          <text x="177" y="90" textAnchor="middle" className="fill-[#0D7A5F] text-[10px] font-mono tabular-nums">
            {metrics.scope3UpstreamTons.toFixed(0)}t
          </text>

          <line
            x1="328"
            y1="105"
            x2="391"
            y2="105"
            stroke="#0284C7"
            strokeWidth={strokeWidthFor(mfgTons)}
            strokeOpacity={selectedNode === 'manufacturing' || selectedNode === 'logistics' ? 0.95 : 0.45}
            markerEnd="url(#arrow-blue)"
          />
          <text x="360" y="90" textAnchor="middle" className="fill-[#0284C7] text-[10px] font-mono tabular-nums">
            {(metrics.scope3UpstreamTons + mfgTons).toFixed(0)}t
          </text>

          <line
            x1="513"
            y1="105"
            x2="571"
            y2="105"
            stroke="#D97706"
            strokeWidth={strokeWidthFor(metrics.scope3LogisticsTons)}
            strokeOpacity={selectedNode === 'logistics' || selectedNode === 'recovery' ? 0.95 : 0.45}
            markerEnd="url(#arrow-amber)"
          />
          <text x="542" y="90" textAnchor="middle" className="fill-[#B45309] text-[10px] font-mono tabular-nums">
            +{metrics.scope3LogisticsTons.toFixed(0)}t
          </text>

          {/* Reverse Circular Offset Arcs: Recovery -> Manufacturing & Supplier */}
          <path
            d="M 635 142 C 635 208, 270 208, 270 144"
            fill="none"
            stroke="#10B981"
            strokeWidth={Math.max(2, Math.min(8, (offsetTons / totalFlow) * 26))}
            strokeDasharray="6 3"
            strokeOpacity={selectedNode === 'recovery' || selectedNode === 'manufacturing' ? 0.95 : 0.5}
            markerEnd="url(#arrow-loop)"
          />
          <path
            d="M 635 142 C 635 224, 90 224, 90 144"
            fill="none"
            stroke="#0D7A5F"
            strokeWidth={1.6}
            strokeDasharray="4 4"
            strokeOpacity={selectedNode === 'recovery' || selectedNode === 'supplier' ? 0.85 : 0.35}
            markerEnd="url(#arrow-jade)"
          />
          <text x="360" y="198" textAnchor="middle" className="fill-[#0D7A5F] text-[10.5px] font-medium tabular-nums">
            逆向闭环再制造与材料再生抵扣：-{offsetTons.toFixed(1)} tCO2e（净碳排 {metrics.netCarbonTons.toFixed(1)} tCO2e）
          </text>

          {/* Interactive Nodes */}
          {nodes.map((node) => {
            const activeNode = node.id === selectedNode;
            return (
              <g
                key={node.id}
                onClick={() => setSelectedNode(node.id)}
                className="cursor-pointer"
              >
                <rect
                  x={node.x - 56}
                  y={node.y - 34}
                  width="112"
                  height="68"
                  rx="10"
                  fill={activeNode ? '#FFFFFF' : '#FAFBFB'}
                  stroke={activeNode ? node.accent : '#D2DCD7'}
                  strokeWidth={activeNode ? 2.2 : 1.2}
                />
                <text
                  x={node.x}
                  y={node.y - 12}
                  textAnchor="middle"
                  className="fill-[#14231D] text-[11.5px] font-semibold"
                >
                  {node.title}
                </text>
                <text
                  x={node.x}
                  y={node.y + 6}
                  textAnchor="middle"
                  style={{ fill: node.accent }}
                  className="text-[12px] font-mono font-semibold tabular-nums"
                >
                  {node.metric}
                </text>
                <text
                  x={node.x}
                  y={node.y + 22}
                  textAnchor="middle"
                  className="fill-[#6E7F78] text-[9.5px]"
                >
                  {node.sub}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Node Inspection Strip */}
      <div className="bg-[#FAFBFB] border border-[#E6ECE9] rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#14231D]">{active.title}</span>
            <span className="text-[#0D7A5F]">· {active.scopeTag}</span>
          </div>
          <div className="text-[11px] text-[#5D6E67]">{active.driverText}</div>
        </div>
        <div className="text-left sm:text-right font-mono tabular-nums shrink-0">
          <div className="font-semibold text-[#14231D]">{active.carbonLabel}</div>
          <div className="text-[11px] text-[#5D6E67]">{active.shareLabel}</div>
        </div>
      </div>
    </div>
  );
};
