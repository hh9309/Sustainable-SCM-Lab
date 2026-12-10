import React, { useMemo, useState } from 'react';
import { ComputedMetrics, IndustryId, LabParams } from '../types/lab';
import { INDUSTRY_CASES, SUPPLIER_CATALOG } from '../data/industryCases';
import { computeSupplyChainMetrics } from '../data/supplyChainModel';
import { SectionHeader, SlicerGroup } from '../components/ui/LabControls';
import { LlmSettingsModal, loadSessionLlmConfig } from '../components/ui/LlmSettingsModal';
import { HorizontalStackedBar } from '../components/charts/LabVisuals';
import { LlmConfig, MODEL_PRESETS, runBrowserReportSynthesis } from '../utils/llmClient';
import { AlertCircle, Bot, Download, Eye, FileSpreadsheet, Loader2, Printer, Settings } from 'lucide-react';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
}

type ReportType = 'esg_comprehensive' | 'carbon_audit' | 'exec_brief';
type PreviewMode = 'formatted' | 'markdown';
type ReportSource = 'live' | IndustryId;

interface ReportAiInsight {
  executiveSummary?: string;
  esgHighlights?: string[];
  roadmap?: { phase: string; goal: string; measures: string }[];
  policyComplianceNote?: string;
}

const REPORT_LABELS: Record<ReportType, string> = {
  esg_comprehensive: '年度碳排放与ESG可持续发展综合报告',
  carbon_audit: 'ISO 14067 / GHG Protocol 碳盘查核查报告',
  exec_brief: '供应链绿色转型管理层决策简报',
};

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildCaseRawCsv(
  caseName: string,
  shortName: string,
  p: LabParams,
  m: ComputedMetrics
): string {
  const rows: string[][] = [
    ['分类', '指标/参数名称', '数值', '单位/说明'],
    ['行业信息', '行业案例名称', caseName, shortName],
    ['实验参数', '年产出规模', String(p.annualOutputUnits), '万件'],
    ['实验参数', '绿色原材料比例', String(p.greenMaterialRatio), '%'],
    ['实验参数', '生产清洁能源比例', String(p.cleanEnergyShare), '%'],
    ['实验参数', '电网碳排放因子', p.gridEmissionFactor.toFixed(2), 'kgCO2e/kWh'],
    ['实验参数', '单位产品电耗', String(p.energyPerUnitKwh), 'kWh/件'],
    ['实验参数', '平均干线运输距离', String(p.transportDistanceKm), 'km'],
    ['实验参数', '新能源/铁路联运比例', String(p.evRailTransportShare), '%'],
    ['实验参数', '车辆满载与配载率', String(p.loadConsolidationRate), '%'],
    ['实验参数', '废旧产品回收率', String(p.recyclingRate), '%'],
    ['实验参数', '再制造转化率', String(p.remanufacturingRate), '%'],
    ['实验参数', '年度减排技术投入', String(p.abatementInvestmentWan), '万元'],
    ['实验参数', '碳税/碳交易价格', String(p.carbonPricePerTon), '元/tCO2e'],
    ['实验参数', '免费碳配额比例', String(p.carbonQuotaRatio), '%'],
    ['碳排核算', 'Scope 1 直接排放', m.scope1Tons.toFixed(2), 'tCO2e'],
    ['碳排核算', 'Scope 2 外购能源', m.scope2Tons.toFixed(2), 'tCO2e'],
    ['碳排核算', 'Scope 3 上游原料', m.scope3UpstreamTons.toFixed(2), 'tCO2e'],
    ['碳排核算', 'Scope 3 物流运输', m.scope3LogisticsTons.toFixed(2), 'tCO2e'],
    ['碳排核算', 'Scope 3 下游与处置', m.scope3DownstreamAndWasteTons.toFixed(2), 'tCO2e'],
    ['碳排核算', '循环再制造碳抵扣', (-m.circularOffsetTons).toFixed(2), 'tCO2e'],
    ['碳排核算', '净碳排放总量', m.netCarbonTons.toFixed(2), 'tCO2e'],
    ['碳排核算', '单位产品碳足迹', m.carbonPerUnitKg.toFixed(2), 'kgCO2e/件'],
    ['经济与绩效', '原料采购成本', m.procurementCostWan.toFixed(2), '万元'],
    ['经济与绩效', '生产能源成本', m.manufacturingEnergyCostWan.toFixed(2), '万元'],
    ['经济与绩效', '正向物流成本', m.logisticsCostWan.toFixed(2), '万元'],
    ['经济与绩效', '碳履约净支出', m.carbonTaxOrTradingCostWan.toFixed(2), '万元'],
    ['经济与绩效', '供应链净总成本', m.netTotalCostWan.toFixed(2), '万元'],
    ['经济与绩效', '综合可持续发展指数(SDI)', m.sustainabilityIndex.toFixed(1), '0-100分'],
    ['经济与绩效', '循环经济成熟度指数', m.circularityIndex.toFixed(1), '0-100分'],
    ...m.lcaStages.map((s) => [
      'LCA五阶段',
      `${s.stage}（碳足迹/能耗/水足迹）`,
      `${s.carbonKg} / ${s.energyMj} / ${s.waterLiters}`,
      'kgCO2e / MJ / L',
    ]),
  ];

  const csvBody = rows
    .map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
    .join('\n');
  return '\uFEFF' + csvBody;
}

export const Module11ReportCenter: React.FC<Props> = ({ params, metrics }) => {
  const [companyName, setCompanyName] = useState('绿链智造示范企业');
  const [reportType, setReportType] = useState<ReportType>('esg_comprehensive');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('formatted');
  const [reportSource, setReportSource] = useState<ReportSource>('live');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiInsight, setAiInsight] = useState<ReportAiInsight | null>(null);
  const [llmConfig, setLlmConfig] = useState<LlmConfig>(() => loadSessionLlmConfig());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const activeCase = useMemo(() => {
    if (reportSource === 'live') {
      return INDUSTRY_CASES.find((c) => c.id === params.industryId) ?? INDUSTRY_CASES[0];
    }
    return INDUSTRY_CASES.find((c) => c.id === reportSource) ?? INDUSTRY_CASES[0];
  }, [reportSource, params.industryId]);

  const activeParams = useMemo(
    () => (reportSource === 'live' ? params : activeCase.defaultParams),
    [reportSource, params, activeCase]
  );

  const activeMetrics = useMemo(
    () => (reportSource === 'live' ? metrics : computeSupplyChainMetrics(activeCase.defaultParams)),
    [reportSource, metrics, activeCase]
  );

  const activeSuppliers = useMemo(
    () => SUPPLIER_CATALOG.filter((s) => activeParams.selectedSupplierIds.includes(s.id)),
    [activeParams.selectedSupplierIds]
  );

  const defaultRoadmap = useMemo(
    () => [
      {
        phase: '近期（0–12个月）',
        goal: '锁定能源与高碳供应商降排',
        measures: `${activeCase.keyLevers[0]}；将清洁能源比例由 ${activeParams.cleanEnergyShare}% 提升至 ${Math.min(
          95,
          activeParams.cleanEnergyShare + 15
        )}%。`,
      },
      {
        phase: '中期（1–3年）',
        goal: '多式联运与绿色原料规模化替代',
        measures: `${activeCase.keyLevers[1]}；推动新能源/铁路联运分担率达 ${Math.min(
          90,
          activeParams.evRailTransportShare + 18
        )}%。`,
      },
      {
        phase: '长期（3–5年）',
        goal: '全周期高值闭环与碳中和达标',
        measures: `${activeCase.keyLevers[2]}；废旧回收率稳定超过 ${Math.min(
          92,
          Math.max(75, activeParams.recyclingRate + 15)
        )}%，形成净碳排持续下降曲线。`,
      },
    ],
    [activeCase, activeParams]
  );

  const summaryText =
    aiInsight?.executiveSummary ??
    `${companyName}在「${activeCase.name}」场景下年产出 ${activeParams.annualOutputUnits} 万件，经全链路碳盘查与生命周期评价，年度净碳排放总量为 ${activeMetrics.netCarbonTons.toFixed(
      1
    )} tCO2e（单位产品碳足迹 ${activeMetrics.carbonPerUnitKg.toFixed(
      2
    )} kgCO2e/件），较行业基准${activeMetrics.reductionVsBenchmarkPct >= 0 ? '降低' : '高出'} ${Math.abs(
      activeMetrics.reductionVsBenchmarkPct
    ).toFixed(1)}%。在 ${activeParams.cleanEnergyShare}% 清洁能源、${
      activeParams.greenMaterialRatio
    }% 绿色原料及 ${activeParams.recyclingRate}% 回收再制造协同下，综合可持续发展指数达到 ${activeMetrics.sustainabilityIndex.toFixed(
      1
    )} 分。`;

  const complianceText =
    aiInsight?.policyComplianceNote ??
    `当前碳价 ${activeParams.carbonPricePerTon} 元/吨、免费配额 ${activeParams.carbonQuotaRatio}% 情景下，年度碳履约净${
      activeMetrics.carbonTaxOrTradingCostWan < 0 ? '收益' : '支出'
    }为 ${Math.abs(activeMetrics.carbonTaxOrTradingCostWan).toFixed(
      1
    )} 万元。整体排放核算满足 GHG Protocol 与 ISO 14067 披露要求，建议持续推进 Scope 3 上游溯源以应对欧盟 CBAM 与 CSRD 碳足迹合规审核。`;

  const roadmapItems = aiInsight?.roadmap && aiInsight.roadmap.length > 0 ? aiInsight.roadmap : defaultRoadmap;

  const fullMarkdown = useMemo(() => {
    const scopeLines = [
      `| 核算范围 | 年度排放量 (tCO2e) | 占比 |`,
      `| --- | ---: | ---: |`,
      `| Scope 1 直接排放 | ${activeMetrics.scope1Tons.toFixed(1)} | ${((activeMetrics.scope1Tons / activeMetrics.grossCarbonTons) * 100).toFixed(1)}% |`,
      `| Scope 2 外购能源 | ${activeMetrics.scope2Tons.toFixed(1)} | ${((activeMetrics.scope2Tons / activeMetrics.grossCarbonTons) * 100).toFixed(1)}% |`,
      `| Scope 3 上游原料 | ${activeMetrics.scope3UpstreamTons.toFixed(1)} | ${((activeMetrics.scope3UpstreamTons / activeMetrics.grossCarbonTons) * 100).toFixed(1)}% |`,
      `| Scope 3 物流运输 | ${activeMetrics.scope3LogisticsTons.toFixed(1)} | ${((activeMetrics.scope3LogisticsTons / activeMetrics.grossCarbonTons) * 100).toFixed(1)}% |`,
      `| Scope 3 下游处置 | ${activeMetrics.scope3DownstreamAndWasteTons.toFixed(1)} | ${((activeMetrics.scope3DownstreamAndWasteTons / activeMetrics.grossCarbonTons) * 100).toFixed(1)}% |`,
      `| 循环再制造抵扣 | -${activeMetrics.circularOffsetTons.toFixed(1)} | - |`,
    ].join('\n');

    const lcaLines = [
      `| 生命周期阶段 | 碳足迹 (kgCO2e) | 累积能耗 (MJ) | 水足迹 (L) |`,
      `| --- | ---: | ---: | ---: |`,
      ...activeMetrics.lcaStages.map(
        (s) => `| ${s.stage} | ${s.carbonKg.toFixed(2)} | ${s.energyMj.toFixed(1)} | ${s.waterLiters.toFixed(1)} |`
      ),
    ].join('\n');

    return [
      `# ${companyName} — ${REPORT_LABELS[reportType]}`,
      `适用行业：${activeCase.name} | 编制日期：${new Date().toLocaleDateString('zh-CN')}`,
      '',
      `## 一、执行摘要与总体绩效`,
      summaryText,
      '',
      `## 二、核心环境与经济指标`,
      `- 净碳排放总量：${activeMetrics.netCarbonTons.toFixed(1)} tCO2e（单位碳足迹 ${activeMetrics.carbonPerUnitKg.toFixed(2)} kgCO2e/件）`,
      `- 供应链净总成本：${activeMetrics.netTotalCostWan.toFixed(1)} 万元（单件 ${activeMetrics.costPerUnitYuan.toFixed(1)} 元）`,
      `- 循环经济成熟度指数：${activeMetrics.circularityIndex.toFixed(1)} / 100`,
      `- 综合可持续发展指数 (SDI)：${activeMetrics.sustainabilityIndex.toFixed(1)} / 100`,
      '',
      `## 三、GHG Protocol 分范围排放明细`,
      scopeLines,
      '',
      `## 四、全生命周期评价 (LCA) 五阶段清单`,
      lcaLines,
      '',
      `## 五、绿色供应商组合与循环物质流`,
      `- 入选供应商（${activeSuppliers.length}家）：${activeSuppliers.map((s) => `${s.name}(ESG ${s.esgScore})`).join('、')}`,
      `- 年物质流总量 ${activeMetrics.circularFlows.totalProductionTons.toFixed(0)} 吨：再生回用 ${activeMetrics.circularFlows.recycledInputTons.toFixed(0)} 吨，再制造 ${activeMetrics.circularFlows.remanufacturedTons.toFixed(0)} 吨，未回收填埋 ${activeMetrics.circularFlows.landfillTons.toFixed(0)} 吨`,
      '',
      `## 六、分阶段减排路线图与政策合规`,
      ...roadmapItems.map((r) => `- **${r.phase} · ${r.goal}**：${r.measures}`),
      `- **合规评估**：${complianceText}`,
    ].join('\n');
  }, [
    companyName,
    reportType,
    activeCase.name,
    summaryText,
    activeMetrics,
    activeSuppliers,
    roadmapItems,
    complianceText,
  ]);

  const isLlmConfigured = llmConfig.confirmed && llmConfig.apiKey.trim().length > 0;

  const runReportAiWithConfig = async (cfg: LlmConfig | null) => {
    setAiLoading(true);
    setAiError(null);
    const metricsPayload = {
      netCarbonTons: Number(activeMetrics.netCarbonTons.toFixed(1)),
      grossCarbonTons: Number(activeMetrics.grossCarbonTons.toFixed(1)),
      carbonPerUnitKg: Number(activeMetrics.carbonPerUnitKg.toFixed(2)),
      benchmarkCarbonKg: activeMetrics.benchmarkCarbonKg,
      netTotalCostWan: Number(activeMetrics.netTotalCostWan.toFixed(1)),
      circularityIndex: Number(activeMetrics.circularityIndex.toFixed(1)),
      esgCompositeScore: Number(activeMetrics.esgCompositeScore.toFixed(1)),
      sustainabilityIndex: Number(activeMetrics.sustainabilityIndex.toFixed(1)),
    };

    try {
      if (cfg && cfg.confirmed && cfg.apiKey.trim()) {
        const insight = await runBrowserReportSynthesis(cfg, {
          companyName,
          industryName: activeCase.name,
          reportType: REPORT_LABELS[reportType],
          params: activeParams,
          metrics: metricsPayload,
        });
        setAiInsight(insight);
        return;
      }

      const res = await fetch('/api/ai/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          industryName: activeCase.name,
          reportType: REPORT_LABELS[reportType],
          params: activeParams,
          metrics: metricsPayload,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('当前静态部署环境未检测到后端代理，请先配置浏览器大模型 API Key');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '报告摘要生成失败');
      setAiInsight(data.reportInsight);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : '报告摘要请求异常，请检查大模型配置与 API Key'
      );
      if (!cfg || !cfg.confirmed || !cfg.apiKey.trim()) {
        setSettingsOpen(true);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const generateAiSynthesis = () => {
    const latest = loadSessionLlmConfig();
    setLlmConfig(latest);
    void runReportAiWithConfig(latest);
  };

  const downloadCaseCsv = (caseId: IndustryId) => {
    const c = INDUSTRY_CASES.find((x) => x.id === caseId);
    if (!c) return;
    const m = computeSupplyChainMetrics(c.defaultParams);
    downloadFile(`${c.shortName}_原始实验数据.csv`, buildCaseRawCsv(c.name, c.shortName, c.defaultParams, m), 'text/csv;charset=utf-8');
  };

  const downloadCaseJson = (caseId: IndustryId) => {
    const c = INDUSTRY_CASES.find((x) => x.id === caseId);
    if (!c) return;
    const m = computeSupplyChainMetrics(c.defaultParams);
    const sup = SUPPLIER_CATALOG.filter((s) => c.defaultParams.selectedSupplierIds.includes(s.id));
    const payload = {
      caseInfo: {
        id: c.id,
        name: c.name,
        enterpriseExample: c.enterpriseExample,
        benchmarkCarbonPerUnitKg: c.benchmarkCarbonPerUnit,
        targetReductionPct: c.targetReductionPct,
      },
      rawParameters: c.defaultParams,
      suppliers: sup,
      computedMetrics: m,
    };
    downloadFile(`${c.shortName}_原始数据.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  };

  const downloadAllSixCasesJson = () => {
    const bundle = INDUSTRY_CASES.map((c) => ({
      id: c.id,
      name: c.name,
      enterpriseExample: c.enterpriseExample,
      rawParameters: c.defaultParams,
      computedMetrics: computeSupplyChainMetrics(c.defaultParams),
    }));
    downloadFile('六大行业案例_完整原始数据包.json', JSON.stringify(bundle, null, 2), 'application/json;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <SectionHeader
          indexText="11"
          title="可持续发展报告中心"
          subtitle="支持六大行业案例原始数据一键下载与报告即时切换预览，生成涵盖6大标准章节的可持续发展分析报告。"
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={generateAiSynthesis}
                disabled={aiLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D7A5F] text-white text-xs font-medium hover:bg-[#0A624C] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                AI 润色摘要与路线图
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title={`配置大模型 (${MODEL_PRESETS[llmConfig.provider].label})`}
                aria-label="设置大模型与 API Key"
                className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                  isLlmConfigured
                    ? 'bg-[#EEF5F2] border-[#0D7A5F]/40 text-[#0D7A5F] hover:bg-[#DCECE5]'
                    : 'bg-white border-[#DCE4E0] text-[#33443D] hover:bg-[#F7F9F8]'
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => downloadFile(`${companyName}_${activeCase.shortName}_报告.md`, fullMarkdown, 'text/markdown;charset=utf-8')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE4E0] bg-white text-xs font-medium text-[#14231D] hover:bg-[#F7F9F8] whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> 导出 Markdown
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE4E0] bg-white text-xs font-medium text-[#14231D] hover:bg-[#F7F9F8] whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> 打印 / PDF
              </button>
            </div>
          }
        />
      </div>

      {/* Six Industry Cases Raw Data Download Matrix */}
      <div className="no-print bg-white border border-[#E2E8E5] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8E5] bg-[#F7F9F8] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#14231D]">六大行业案例原始数据中心</h3>
            <p className="text-xs text-[#5D6E67]">下载各行业基准配置、排放因子、LCA清单原始数据（CSV / JSON），或切换下方报告预览对象</p>
          </div>
          <button
            type="button"
            onClick={downloadAllSixCasesJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0D7A5F]/30 bg-[#EEF5F2] text-xs font-medium text-[#0D7A5F] hover:bg-[#DCECE5] whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> 打包下载六大案例数据 (JSON)
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8E5] text-[#5D6E67] bg-[#FAFBFB]">
                <th className="py-2.5 px-4 font-medium">行业案例</th>
                <th className="py-2.5 px-3 font-medium text-right">基准碳排(t)</th>
                <th className="py-2.5 px-3 font-medium text-right">单件碳足迹</th>
                <th className="py-2.5 px-3 font-medium text-right">SDI指数</th>
                <th className="py-2.5 px-4 font-medium text-right">原始数据下载与预览</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F0]">
              {INDUSTRY_CASES.map((c) => {
                const m = computeSupplyChainMetrics(c.defaultParams);
                const isPreviewing = reportSource === c.id;
                return (
                  <tr key={c.id} className={isPreviewing ? 'bg-[#F2F7F5]' : 'hover:bg-[#FAFBFB]'}>
                    <td className="py-2.5 px-4">
                      <span className="font-medium text-[#14231D]">{c.name}</span>
                      <span className="text-[#6E7F78] ml-2 hidden sm:inline">· {c.enterpriseExample}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#33443D]">
                      {m.netCarbonTons.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#33443D]">
                      {m.carbonPerUnitKg.toFixed(1)} kg
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0D7A5F]">
                      {m.sustainabilityIndex.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReportSource(c.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                            isPreviewing
                              ? 'bg-[#0D7A5F] border-[#0D7A5F] text-white'
                              : 'bg-white border-[#DCE4E0] text-[#33443D] hover:border-[#0D7A5F]'
                          }`}
                        >
                          <Eye className="w-3 h-3" /> {isPreviewing ? '预览中' : '预览报告'}
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadCaseCsv(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#DCE4E0] bg-white text-[11px] font-mono text-[#14231D] hover:bg-[#F7F9F8] cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3 h-3 text-[#0D7A5F]" /> CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadCaseJson(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#DCE4E0] bg-white text-[11px] font-mono text-[#14231D] hover:bg-[#F7F9F8] cursor-pointer"
                        >
                          <Download className="w-3 h-3 text-[#0284C7]" /> JSON
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Report Configuration & Preview Controls */}
      <div className="no-print bg-white border border-[#E2E8E5] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-[#5D6E67] whitespace-nowrap">报告主体</label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#F7F9F8] border border-[#DCE4E0] rounded-lg focus:outline-none focus:border-[#0D7A5F] w-44"
            />
          </div>
          <button
            type="button"
            onClick={() => setReportSource('live')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
              reportSource === 'live'
                ? 'bg-[#EEF5F2] border-[#0D7A5F]/40 text-[#0D7A5F]'
                : 'bg-white border-[#DCE4E0] text-[#52645D]'
            }`}
          >
            使用实验台当前实时数据
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SlicerGroup
            value={reportType}
            onChange={setReportType}
            size="sm"
            options={[
              { value: 'esg_comprehensive', label: 'ESG综合报告' },
              { value: 'carbon_audit', label: '碳盘查核查' },
              { value: 'exec_brief', label: '管理层简报' },
            ]}
          />
          <SlicerGroup
            value={previewMode}
            onChange={setPreviewMode}
            size="sm"
            options={[
              { value: 'formatted', label: '排版预览' },
              { value: 'markdown', label: '源码预览' },
            ]}
          />
        </div>
      </div>

      {aiError && (
        <div className="no-print bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-xl px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{aiError}</span>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="px-2.5 py-1 rounded bg-white border border-[#FCA5A5] text-[11px] font-medium text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
          >
            配置大模型 API Key
          </button>
        </div>
      )}

      {/* Report Preview Viewport */}
      {previewMode === 'markdown' ? (
        <div className="bg-white border border-[#E2E8E5] rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-[#E2E8E5] bg-[#F7F9F8] text-xs font-mono text-[#52645D]">
            报告 Markdown 文本预览（共 6 个完整章节）
          </div>
          <pre className="p-5 font-mono text-xs leading-relaxed text-[#14231D] overflow-x-auto whitespace-pre-wrap">
            {fullMarkdown}
          </pre>
        </div>
      ) : (
        <article className="bg-white border border-[#E2E8E5] rounded-xl p-6 sm:p-8 space-y-7">
          <header className="border-b border-[#E2E8E5] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs text-[#0D7A5F] font-medium">
                {activeCase.name} · {REPORT_LABELS[reportType]}
              </div>
              <h3 className="text-2xl font-semibold text-[#14231D]">{companyName || '示范企业'}</h3>
            </div>
            <div className="text-xs text-[#5D6E67] font-mono tabular-nums text-left sm:text-right">
              <div>数据源：{reportSource === 'live' ? '实验台实时配置' : `${activeCase.shortName}基准案例`}</div>
              <div>编制日期：{new Date().toLocaleDateString('zh-CN')}</div>
            </div>
          </header>

          {/* Section 1 */}
          <section className="space-y-2">
            <h4 className="text-sm font-semibold text-[#14231D]">一、执行摘要与总体绩效</h4>
            <p className="text-xs sm:text-[13px] text-[#33443D] leading-relaxed">{summaryText}</p>
          </section>

          {/* Section 2 */}
          <section className="space-y-3">
            <h4 className="text-sm font-semibold text-[#14231D]">二、核心环境与经济指标计分卡</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#E2E8E5] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8E5]">
              <div className="p-3.5">
                <div className="text-[11px] text-[#5D6E67]">净碳排放总量</div>
                <div className="text-lg font-mono font-semibold text-[#0D7A5F] tabular-nums mt-0.5">
                  {activeMetrics.netCarbonTons.toFixed(1)} t
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-[#5D6E67]">供应链净成本</div>
                <div className="text-lg font-mono font-semibold text-[#14231D] tabular-nums mt-0.5">
                  {activeMetrics.netTotalCostWan.toFixed(1)} 万
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-[#5D6E67]">循环成熟度指数</div>
                <div className="text-lg font-mono font-semibold text-[#0284C7] tabular-nums mt-0.5">
                  {activeMetrics.circularityIndex.toFixed(1)}
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-[#5D6E67]">综合可持续发展指数</div>
                <div className="text-lg font-mono font-semibold text-[#14231D] tabular-nums mt-0.5">
                  {activeMetrics.sustainabilityIndex.toFixed(1)}
                </div>
              </div>
            </div>
          </section>

          {/* Section 3 & Section 4 */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-[#14231D]">三、GHG Protocol 分范围排放明细</h4>
              <HorizontalStackedBar
                height={18}
                unit="tCO2e"
                segments={[
                  { label: 'Scope 1', value: activeMetrics.scope1Tons, color: '#0D7A5F' },
                  { label: 'Scope 2', value: activeMetrics.scope2Tons, color: '#0284C7' },
                  { label: 'Scope 3 上游', value: activeMetrics.scope3UpstreamTons, color: '#D97706' },
                  { label: 'Scope 3 物流', value: activeMetrics.scope3LogisticsTons, color: '#7C3AED' },
                  { label: 'Scope 3 下游', value: activeMetrics.scope3DownstreamAndWasteTons, color: '#64748B' },
                ]}
              />
              <table className="w-full text-xs border border-[#E2E8E5] rounded-lg overflow-hidden">
                <tbody className="divide-y divide-[#EEF2F0] tabular-nums">
                  <tr>
                    <td className="py-2 px-3 text-[#52645D]">Scope 1 直接工艺排放</td>
                    <td className="py-2 px-3 text-right font-mono font-medium">{activeMetrics.scope1Tons.toFixed(1)} t</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 text-[#52645D]">Scope 2 外购电力热力</td>
                    <td className="py-2 px-3 text-right font-mono font-medium">{activeMetrics.scope2Tons.toFixed(1)} t</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 text-[#52645D]">Scope 3 上游原材料</td>
                    <td className="py-2 px-3 text-right font-mono font-medium">{activeMetrics.scope3UpstreamTons.toFixed(1)} t</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 text-[#52645D]">Scope 3 干线物流运输</td>
                    <td className="py-2 px-3 text-right font-mono font-medium">{activeMetrics.scope3LogisticsTons.toFixed(1)} t</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 text-[#52645D]">Scope 3 下游使用与处置</td>
                    <td className="py-2 px-3 text-right font-mono font-medium">{activeMetrics.scope3DownstreamAndWasteTons.toFixed(1)} t</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 text-[#0D7A5F] font-medium">循环再制造碳抵扣</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-[#0D7A5F]">
                      -{activeMetrics.circularOffsetTons.toFixed(1)} t
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-[#14231D]">四、全生命周期评价 (LCA) 五阶段清单</h4>
              <table className="w-full text-xs border border-[#E2E8E5] rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-[#F7F9F8] border-b border-[#E2E8E5] text-[#5D6E67]">
                    <th className="py-2 px-3 text-left font-medium">阶段</th>
                    <th className="py-2 px-2 text-right font-medium">碳排(kg)</th>
                    <th className="py-2 px-2 text-right font-medium">能耗(MJ)</th>
                    <th className="py-2 px-3 text-right font-medium">水足迹(L)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0] tabular-nums font-mono">
                  {activeMetrics.lcaStages.map((st) => (
                    <tr key={st.key}>
                      <td className="py-2 px-3 font-sans text-[#14231D]">{st.stage}</td>
                      <td className={`py-2 px-2 text-right ${st.carbonKg < 0 ? 'text-[#0D7A5F] font-semibold' : ''}`}>
                        {st.carbonKg.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-right">{st.energyMj.toFixed(1)}</td>
                      <td className="py-2 px-3 text-right">{st.waterLiters.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Compact print-ready LCA stage carbon contribution bar strip */}
              <div className="p-3 bg-[#FAFBFB] border border-[#E6ECE9] rounded-lg space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#5D6E67]">
                  <span>各阶段碳足迹贡献分布 (kgCO2e/件)</span>
                  <span className="font-mono">绿色柱表示回收碳抵扣</span>
                </div>
                {(() => {
                  const maxAbs = Math.max(
                    1,
                    ...activeMetrics.lcaStages.map((s) => Math.abs(s.carbonKg))
                  );
                  return activeMetrics.lcaStages.map((st) => {
                    const isCredit = st.carbonKg < 0;
                    const widthPct = Math.min(100, (Math.abs(st.carbonKg) / maxAbs) * 100);
                    return (
                      <div key={`lca-bar-${st.key}`} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                        <span className="col-span-4 text-[#33443D] truncate">{st.stage}</span>
                        <div className="col-span-6 h-2 bg-[#E8EEEC] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${widthPct}%`,
                              backgroundColor: isCredit ? '#0D7A5F' : '#0284C7',
                            }}
                          />
                        </div>
                        <span
                          className={`col-span-2 text-right font-mono tabular-nums ${
                            isCredit ? 'text-[#0D7A5F] font-semibold' : 'text-[#14231D]'
                          }`}
                        >
                          {st.carbonKg.toFixed(1)}
                        </span>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </section>

          {/* Section 5 */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <h4 className="text-sm font-semibold text-[#14231D]">五、绿色采购组合与循环物质流核算</h4>
              <table className="w-full text-xs border border-[#E2E8E5] rounded-lg overflow-hidden">
                <tbody className="divide-y divide-[#EEF2F0] tabular-nums">
                  {activeSuppliers.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 px-3 text-[#14231D] font-medium">{s.name}</td>
                      <td className="py-2 px-3 text-[#5D6E67]">{s.tier} · 绿电 {s.renewablePct}%</td>
                      <td className="py-2 px-3 text-right font-mono text-[#0D7A5F]">ESG {s.esgScore}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-sm font-semibold text-[#14231D]">闭环物质流平衡表（吨/年）</h4>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 bg-[#F7F9F8] border border-[#E6ECE9] rounded-lg">
                  <div className="text-[#5D6E67]">原生材料输入</div>
                  <div className="font-mono font-semibold text-[#14231D] tabular-nums mt-0.5">
                    {activeMetrics.circularFlows.virginMaterialTons.toFixed(0)} 吨
                  </div>
                </div>
                <div className="p-3 bg-[#F7F9F8] border border-[#E6ECE9] rounded-lg">
                  <div className="text-[#5D6E67]">再生回用投入</div>
                  <div className="font-mono font-semibold text-[#0D7A5F] tabular-nums mt-0.5">
                    {activeMetrics.circularFlows.recycledInputTons.toFixed(0)} 吨
                  </div>
                </div>
                <div className="p-3 bg-[#F7F9F8] border border-[#E6ECE9] rounded-lg">
                  <div className="text-[#5D6E67]">高值再制造产出</div>
                  <div className="font-mono font-semibold text-[#0284C7] tabular-nums mt-0.5">
                    {activeMetrics.circularFlows.remanufacturedTons.toFixed(0)} 吨
                  </div>
                </div>
                <div className="p-3 bg-[#F7F9F8] border border-[#E6ECE9] rounded-lg">
                  <div className="text-[#5D6E67]">末端填埋损耗</div>
                  <div className="font-mono font-semibold text-[#B45309] tabular-nums mt-0.5">
                    {activeMetrics.circularFlows.landfillTons.toFixed(0)} 吨
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 6 */}
          <section className="space-y-4 pt-4 border-t border-[#E2E8E5]">
            <h4 className="text-sm font-semibold text-[#14231D]">六、分阶段减排实施路线图与政策合规评估</h4>

            {aiInsight?.esgHighlights && aiInsight.esgHighlights.length > 0 && (
              <ul className="space-y-1 text-xs text-[#33443D] list-disc pl-5">
                {aiInsight.esgHighlights.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {roadmapItems.map((r, idx) => (
                <div key={idx} className="p-3.5 bg-[#F7F9F8] border border-[#E6ECE9] rounded-lg space-y-1 text-xs">
                  <div className="font-semibold text-[#0D7A5F]">{r.phase}</div>
                  <div className="font-medium text-[#14231D]">{r.goal}</div>
                  <div className="text-[#52645D] leading-relaxed">{r.measures}</div>
                </div>
              ))}
            </div>

            <div className="p-3.5 bg-[#F2F7F5] border border-[#DCE8E2] rounded-lg text-xs text-[#2D3E37] leading-relaxed">
              <span className="font-semibold text-[#0D7A5F]">合规与政策评估（双碳 / CBAM / CSRD）：</span>
              {complianceText}
            </div>
          </section>
        </article>
      )}
      <LlmSettingsModal
        open={settingsOpen}
        config={llmConfig}
        onClose={() => setSettingsOpen(false)}
        onConfirm={(next) => {
          setLlmConfig(next);
          setSettingsOpen(false);
          setAiError(null);
          void runReportAiWithConfig(next);
        }}
      />
    </div>
  );
};
