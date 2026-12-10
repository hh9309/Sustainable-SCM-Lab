import React, { useState } from 'react';
import { ComputedMetrics, LabParams } from '../types/lab';
import { INDUSTRY_CASES } from '../data/industryCases';
import { SectionHeader } from '../components/ui/LabControls';
import {
  LlmSettingsModal,
  loadSessionLlmConfig,
} from '../components/ui/LlmSettingsModal';
import {
  ChatTurn,
  DiagnosisResult,
  LlmConfig,
  MODEL_PRESETS,
  runBrowserAssistantChat,
  runBrowserGreenDiagnosis,
} from '../utils/llmClient';
import {
  AlertCircle,
  ArrowUpRight,
  Bot,
  Loader2,
  Send,
  Settings,
  Trash2,
} from 'lucide-react';

interface Props {
  params: LabParams;
  metrics: ComputedMetrics;
}

const QUICK_QUESTIONS = [
  '当前参数配置下，最具性价比的减排突破口在哪里？',
  '如何协同降低Scope 3上游原材料排放与采购成本？',
  '当碳价升至400元/吨时，绿色转型投资的回收周期如何变化？',
];

export const Module10AiDiagnosis: React.FC<Props> = ({ params, metrics }) => {
  // Persisted only in sessionStorage so user API keys stay browser-session-scoped
  const [llmConfig, setLlmConfig] = useState<LlmConfig>(() => loadSessionLlmConfig());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null);

  const [question, setQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([]);

  const industryName =
    INDUSTRY_CASES.find((c) => c.id === params.industryId)?.name ?? '现代制造供应链';

  const isConfigured = llmConfig.confirmed && llmConfig.apiKey.trim().length > 0;
  const activePreset = MODEL_PRESETS[llmConfig.provider];

  const openSettingsModal = () => {
    setSettingsOpen(true);
  };

  const handleConfirmSettings = (nextConfig: LlmConfig) => {
    setLlmConfig(nextConfig);
    setDiagError(null);
    setChatError(null);
    setSettingsOpen(false);
  };

  const buildSnapshot = () => ({
    行业场景: industryName,
    核心配置参数: {
      年产出万件: params.annualOutputUnits,
      绿色原料占比Pct: params.greenMaterialRatio,
      清洁能源占比Pct: params.cleanEnergyShare,
      电网排放因子: params.gridEmissionFactor,
      单位电耗kWh: params.energyPerUnitKwh,
      干线运距km: params.transportDistanceKm,
      新能源与铁路联运Pct: params.evRailTransportShare,
      车辆满载率Pct: params.loadConsolidationRate,
      废旧回收率Pct: params.recyclingRate,
      再制造转化率Pct: params.remanufacturingRate,
      碳价元每吨: params.carbonPricePerTon,
      免费配额Pct: params.carbonQuotaRatio,
    },
    实时核算指标: {
      净碳排放总量tCO2e: Number(metrics.netCarbonTons.toFixed(1)),
      单位产品碳足迹kgCO2e: Number(metrics.carbonPerUnitKg.toFixed(2)),
      行业基准kgCO2e: metrics.benchmarkCarbonKg,
      Scope1排放t: Number(metrics.scope1Tons.toFixed(1)),
      Scope2排放t: Number(metrics.scope2Tons.toFixed(1)),
      Scope3上游原料t: Number(metrics.scope3UpstreamTons.toFixed(1)),
      Scope3物流t: Number(metrics.scope3LogisticsTons.toFixed(1)),
      循环碳抵扣t: Number(metrics.circularOffsetTons.toFixed(1)),
      供应链净成本万元: Number(metrics.netTotalCostWan.toFixed(1)),
      可持续发展指数SDI: Number(metrics.sustainabilityIndex.toFixed(1)),
    },
  });

  const runStructuredDiagnosis = async () => {
    if (!isConfigured) {
      setDiagError('请先点击标题最右侧齿轮图标，手工输入 API Key 并确认大模型选择后再发起诊断。');
      openSettingsModal();
      return;
    }
    setDiagLoading(true);
    setDiagError(null);
    try {
      const result = await runBrowserGreenDiagnosis(llmConfig, buildSnapshot());
      setDiagnosis(result);
    } catch (err) {
      setDiagError(err instanceof Error ? err.message : 'AI 诊断调用失败');
    } finally {
      setDiagLoading(false);
    }
  };

  const askQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed || chatLoading) return;
    if (!isConfigured) {
      setChatError('请先点击标题最右侧齿轮图标，手工输入 API Key 并确认大模型选择后再对话。');
      openSettingsModal();
      return;
    }

    const priorHistory = [...messages];
    const nextWithUser: ChatTurn[] = [...priorHistory, { role: 'user', text: trimmed }];
    setMessages(nextWithUser);
    setQuestion('');
    setChatLoading(true);
    setChatError(null);

    try {
      const reply = await runBrowserAssistantChat(llmConfig, buildSnapshot(), priorHistory, trimmed);
      setMessages([...nextWithUser, { role: 'assistant', text: reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'AI 智能助手调用异常');
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        indexText="10"
        title="AI 绿色诊断与知识导引"
        subtitle="支持浏览器直连大模型（适配 GitHub 静态部署），输入 API Key 后即可一键诊断碳排瓶颈并开展多轮智能问答。"
        rightSlot={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={runStructuredDiagnosis}
              disabled={diagLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0D7A5F] text-white text-xs font-medium hover:bg-[#0A624C] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {diagLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
              {diagLoading ? '正在深度诊断...' : '生成全链路AI诊断'}
            </button>
            <button
              type="button"
              onClick={openSettingsModal}
              title="设置大模型与 API Key"
              aria-label="设置大模型与 API Key"
              className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                isConfigured
                  ? 'bg-[#EEF5F2] border-[#0D7A5F]/40 text-[#0D7A5F] hover:bg-[#DCECE5]'
                  : 'bg-white border-[#DCE4E0] text-[#33443D] hover:bg-[#F7F9F8]'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        }
      />

      {/* Current Model Configuration Summary Strip */}
      <div className="bg-white border border-[#E2E8E5] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-[#52645D]">
          <span>当前大模型：</span>
          <span className="font-semibold text-[#14231D]">{activePreset.label}</span>
          <span aria-hidden="true">·</span>
          <span className={isConfigured ? 'text-[#0D7A5F] font-medium' : 'text-[#B45309] font-medium'}>
            {isConfigured ? '已输入 API Key 并确认启用（浏览器直连模式）' : '未配置 API Key（需先设置才可调用）'}
          </span>
        </div>
        <button
          type="button"
          onClick={openSettingsModal}
          className="text-xs font-medium text-[#0D7A5F] hover:underline cursor-pointer"
        >
          {isConfigured ? '修改模型 / Key' : '立即配置 API Key'}
        </button>
      </div>

      {diagError && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-xl px-4 py-3 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{diagError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Structured AI Diagnosis Panel */}
        <div className="lg:col-span-6 bg-white border border-[#E2E8E5] rounded-xl p-5 space-y-5">
          {!diagnosis && !diagLoading && (
            <div className="py-14 text-center space-y-3">
              <div className="w-10 h-10 rounded-full bg-[#EEF5F2] text-[#0D7A5F] flex items-center justify-center mx-auto">
                <Bot className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-sm font-semibold text-[#14231D]">
                  {isConfigured ? '模型已就绪 · 点击上方按钮发起全链路诊断' : '请先点击右上角齿轮图标配置大模型'}
                </h3>
                <p className="text-xs text-[#5D6E67] leading-relaxed">
                  系统将读取当前「{industryName}」的 Scope 1/2/3 数据（净碳排{' '}
                  {metrics.netCarbonTons.toFixed(1)} tCO2e，SDI {metrics.sustainabilityIndex.toFixed(1)}），
                  通过 {activePreset.label} 识别排放热点并输出优化方案。
                </p>
              </div>
            </div>
          )}

          {diagLoading && (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-[#5D6E67]">
              <Loader2 className="w-6 h-6 text-[#0D7A5F] animate-spin" />
              <span>正在调用 {activePreset.label} 分析碳足迹与减排机会...</span>
            </div>
          )}

          {diagnosis && !diagLoading && (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#EEF2F0] pb-4">
                <div className="space-y-1">
                  <div className="text-xs text-[#5D6E67]">综合诊断结论</div>
                  <p className="text-sm text-[#14231D] leading-relaxed">{diagnosis.overallAssessment}</p>
                </div>
                {diagnosis.riskLevel && (
                  <span className="text-xs font-semibold text-[#0D7A5F] bg-[#EEF5F2] px-2.5 py-1 rounded shrink-0">
                    {diagnosis.riskLevel}
                  </span>
                )}
              </div>

              {diagnosis.hotspots && diagnosis.hotspots.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold text-[#33443D]">识别排放热点与风险</h4>
                  <div className="divide-y divide-[#EEF2F0] border border-[#E6ECE9] rounded-lg">
                    {diagnosis.hotspots.map((h, idx) => (
                      <div key={idx} className="p-3 flex items-start justify-between gap-3 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-medium text-[#14231D]">{h.stage}</div>
                          <div className="text-[#52645D]">{h.finding}</div>
                        </div>
                        <span className="font-medium text-[#B45309] shrink-0">风险: {h.severity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {diagnosis.opportunities && diagnosis.opportunities.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-[#33443D]">优先减排优化方案与降碳潜力对比</h4>
                    <span className="text-[11px] text-[#6E7F78]">预估减排幅度 (%)</span>
                  </div>

                  {/* Horizontal reduction-potential comparison bar visualization */}
                  <div className="p-3.5 bg-[#FAFBFB] border border-[#E6ECE9] rounded-lg space-y-2.5">
                    {(() => {
                      const maxPct = Math.max(
                        10,
                        ...diagnosis.opportunities.map((o) => Number(o.potentialReductionPct) || 0)
                      );
                      return diagnosis.opportunities.map((opp, idx) => {
                        const pct = Math.max(0, Number(opp.potentialReductionPct) || 0);
                        const barWidth = Math.min(100, (pct / maxPct) * 100);
                        return (
                          <div key={`bar-${idx}`} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-[#14231D] font-medium truncate">{opp.title}</span>
                              <span className="font-mono font-semibold text-[#0D7A5F] tabular-nums shrink-0">
                                -{pct.toFixed(1)}%
                              </span>
                            </div>
                            <div className="h-2 w-full bg-[#E8EEEC] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#0D7A5F] rounded-full transition-all duration-300"
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>

                  <div className="space-y-2.5">
                    {diagnosis.opportunities.map((opp, idx) => (
                      <div key={idx} className="p-3.5 bg-[#F8FAF9] border border-[#E6ECE9] rounded-lg space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#14231D]">{opp.title}</span>
                          <span className="font-mono text-xs font-semibold text-[#0D7A5F] tabular-nums">
                            减排潜力 -{opp.potentialReductionPct}%
                          </span>
                        </div>
                        <p className="text-xs text-[#52645D]">{opp.actionPlan}</p>
                        <div className="text-[11px] text-[#6E7F78]">经济性评估：{opp.costImpact}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {diagnosis.knowledgeTip && (
                <div className="p-3.5 bg-[#F2F7F5] border border-[#DCE8E2] rounded-lg text-xs text-[#2D3E37] leading-relaxed">
                  <span className="font-semibold text-[#0D7A5F]">标准与理论导引：</span>
                  {diagnosis.knowledgeTip}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: AI Intelligent Assistant Multi-Turn Dialogue */}
        <div className="lg:col-span-6 bg-white border border-[#E2E8E5] rounded-xl flex flex-col h-[540px]">
          <div className="px-4 py-3.5 border-b border-[#E2E8E5] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#14231D]">AI 智能助手对话</h3>
              <p className="text-[11px] text-[#5D6E67]">
                基于 {activePreset.label} · 实时关联当前供应链实验参数开展多轮问答
              </p>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-[#5D6E67] hover:text-[#14231D] hover:bg-[#F2F5F3] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> 清空对话
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="space-y-2.5">
                <div className="text-xs text-[#5D6E67]">点击下方常见研究问题，或直接在底部输入框向大模型提问：</div>
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => askQuestion(q)}
                    className="w-full text-left p-3 rounded-lg border border-[#E6ECE9] bg-[#FAFBFB] hover:border-[#0D7A5F]/40 hover:bg-[#F2F7F5] text-xs text-[#2D3E37] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span>{q}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#0D7A5F] shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg, i) => (
              <div
                key={i}
                className={`p-3 rounded-lg text-xs leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#0D7A5F] text-white ml-10'
                    : 'bg-[#F6F8F7] border border-[#E6ECE9] text-[#14231D] mr-6'
                }`}
              >
                <div
                  className={`text-[10px] mb-1 font-medium ${
                    msg.role === 'user' ? 'text-white/80' : 'text-[#0D7A5F]'
                  }`}
                >
                  {msg.role === 'user' ? '研究者' : `AI 智能助手 (${activePreset.label})`}
                </div>
                {msg.text}
              </div>
            ))}

            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-[#5D6E67] p-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D7A5F]" />
                <span>{activePreset.label} 正在思考并结合实验数据回复...</span>
              </div>
            )}

            {chatError && (
              <div className="p-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs text-[#B91C1C]">
                {chatError}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(question);
            }}
            className="p-3 border-t border-[#E2E8E5] flex items-center gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                isConfigured
                  ? `向 ${activePreset.label} 提问供应链碳排、ESG或优化问题...`
                  : '请先点击右上角齿轮设置 API Key 后提问...'
              }
              className="flex-1 px-3 py-2 text-xs bg-[#F7F9F8] border border-[#DCE4E0] rounded-lg focus:outline-none focus:border-[#0D7A5F]"
            />
            <button
              type="submit"
              disabled={chatLoading || !question.trim()}
              aria-label="发送问题"
              className="px-3 py-2 rounded-lg bg-[#0D7A5F] text-white text-xs font-medium hover:bg-[#0A624C] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>发送</span>
            </button>
          </form>
        </div>
      </div>

      <LlmSettingsModal
        open={settingsOpen}
        config={llmConfig}
        onClose={() => setSettingsOpen(false)}
        onConfirm={handleConfirmSettings}
      />
    </div>
  );
};
