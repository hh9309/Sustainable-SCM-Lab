import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  Calculator,
  FileText,
  FolderKanban,
  Leaf,
  Menu,
  Recycle,
  RefreshCw,
  SlidersHorizontal,
  Terminal,
  Truck,
  X,
} from 'lucide-react';
import { INDUSTRY_CASES } from './data/industryCases';
import { computeSupplyChainMetrics, DEFAULT_LAB_PARAMS } from './data/supplyChainModel';
import { IndustryId, LabParams, ModuleId, SavedScenario } from './types/lab';
import { Module01AlgebraicModel } from './modules/Module01AlgebraicModel';
import { Module02IndustryCases } from './modules/Module02IndustryCases';
import { Module03GreenProcurement } from './modules/Module03GreenProcurement';
import { Module04CarbonAccounting } from './modules/Module04CarbonAccounting';
import { Module05LcaEngine } from './modules/Module05LcaEngine';
import { Module06GreenLogistics } from './modules/Module06GreenLogistics';
import { Module07CircularEconomy } from './modules/Module07CircularEconomy';
import { Module08PolicySimulation } from './modules/Module08PolicySimulation';
import { Module09PythonEngine } from './modules/Module09PythonEngine';
import { Module10AiDiagnosis } from './modules/Module10AiDiagnosis';
import { Module11ReportCenter } from './modules/Module11ReportCenter';
import { SliderControl } from './components/ui/LabControls';

const STORAGE_PARAMS_KEY = 'gsc_lab_params_v1';
const STORAGE_SCENARIOS_KEY = 'gsc_lab_scenarios_v1';

interface NavItem {
  id: ModuleId;
  num: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'algebraic-model', num: '01', label: '绿色供应链代数模型', icon: Calculator, group: '建模与案例' },
  { id: 'industry-cases', num: '02', label: '六大行业实战案例库', icon: FolderKanban, group: '建模与案例' },
  { id: 'green-procurement', num: '03', label: '绿色采购与供应商评价', icon: Leaf, group: '核算与评价' },
  { id: 'carbon-accounting', num: '04', label: '碳排放核算与碳足迹', icon: BarChart3, group: '核算与评价' },
  { id: 'lca-engine', num: '05', label: '生命周期评价引擎', icon: Activity, group: '核算与评价' },
  { id: 'green-logistics', num: '06', label: '绿色物流与运输优化', icon: Truck, group: '循环与仿真' },
  { id: 'circular-economy', num: '07', label: '循环经济与逆向供应链', icon: Recycle, group: '循环与仿真' },
  { id: 'policy-simulation', num: '08', label: '碳减排情景与仿真沙盘', icon: SlidersHorizontal, group: '循环与仿真' },
  { id: 'python-engine', num: '09', label: 'Python绿色计算引擎', icon: Terminal, group: '智能与决策' },
  { id: 'ai-diagnosis', num: '10', label: 'AI绿色诊断与知识导引', icon: Bot, group: '智能与决策' },
  { id: 'report-center', num: '11', label: '可持续发展报告中心', icon: FileText, group: '智能与决策' },
];

const GROUPS = ['建模与案例', '核算与评价', '循环与仿真', '智能与决策'];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('algebraic-model');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [slicerOpen, setSlicerOpen] = useState(false);

  const [params, setParams] = useState<LabParams>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PARAMS_KEY);
      if (saved) {
        return { ...DEFAULT_LAB_PARAMS, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage read error
    }
    return DEFAULT_LAB_PARAMS;
  });

  const [scenarios, setScenarios] = useState<SavedScenario[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SCENARIOS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PARAMS_KEY, JSON.stringify(params));
    } catch {
      // ignore
    }
  }, [params]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SCENARIOS_KEY, JSON.stringify(scenarios));
    } catch {
      // ignore
    }
  }, [scenarios]);

  const metrics = useMemo(() => computeSupplyChainMetrics(params), [params]);

  const currentIndustry = useMemo(
    () => INDUSTRY_CASES.find((c) => c.id === params.industryId) ?? INDUSTRY_CASES[0],
    [params.industryId]
  );

  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  const updateParams = (patch: Partial<LabParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  };

  const switchIndustryPreset = (industryId: IndustryId) => {
    const found = INDUSTRY_CASES.find((c) => c.id === industryId);
    if (found) {
      setParams(found.defaultParams);
    }
  };

  const resetCurrentIndustry = () => {
    setParams(currentIndustry.defaultParams);
  };

  const saveSnapshot = () => {
    const snap: SavedScenario = {
      id: `${Date.now()}`,
      name: `${currentIndustry.shortName} · 绿电${params.cleanEnergyShare}%`,
      createdAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      params: { ...params },
      netCarbonTons: Number(metrics.netCarbonTons.toFixed(1)),
      netTotalCostWan: Number(metrics.netTotalCostWan.toFixed(1)),
      sustainabilityIndex: Number(metrics.sustainabilityIndex.toFixed(1)),
    };
    setScenarios((prev) => [snap, ...prev].slice(0, 6));
  };

  const renderModule = () => {
    switch (activeModule) {
      case 'algebraic-model':
        return <Module01AlgebraicModel params={params} metrics={metrics} onUpdate={updateParams} />;
      case 'industry-cases':
        return (
          <Module02IndustryCases
            activeIndustryId={params.industryId}
            onSelectCase={(newParams) => setParams(newParams)}
          />
        );
      case 'green-procurement':
        return <Module03GreenProcurement params={params} metrics={metrics} onUpdate={updateParams} />;
      case 'carbon-accounting':
        return <Module04CarbonAccounting params={params} metrics={metrics} onUpdate={updateParams} />;
      case 'lca-engine':
        return <Module05LcaEngine params={params} metrics={metrics} onUpdate={updateParams} />;
      case 'green-logistics':
        return <Module06GreenLogistics params={params} metrics={metrics} onUpdate={updateParams} />;
      case 'circular-economy':
        return <Module07CircularEconomy params={params} metrics={metrics} onUpdate={updateParams} />;
      case 'policy-simulation':
        return <Module08PolicySimulation params={params} metrics={metrics} onUpdate={updateParams} />;
      case 'python-engine':
        return <Module09PythonEngine params={params} metrics={metrics} onUpdate={updateParams} />;
      case 'ai-diagnosis':
        return <Module10AiDiagnosis params={params} metrics={metrics} />;
      case 'report-center':
        return <Module11ReportCenter params={params} metrics={metrics} />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F6F8F7] text-[#14231D]">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#14231D]/30 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-[264px] shrink-0 bg-white border-r border-[#E2E8E5] flex flex-col transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-4 border-b border-[#E2E8E5] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold tracking-tight text-[#14231D] truncate">
              供应链可持续发展实验室
            </h1>
            <p className="text-[11px] text-[#5D6E67] truncate mt-0.5">
              绿色转型 · 碳排管理 · 循环优化
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-[#52645D] hover:bg-[#F2F5F3]"
            aria-label="关闭导航"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="实验模块导航">
          {GROUPS.map((groupName) => {
            const items = NAV_ITEMS.filter((it) => it.group === groupName);
            return (
              <div key={groupName} className="space-y-1">
                <div className="px-2.5 pb-1 text-[11px] font-medium text-[#6E7F78]">{groupName}</div>
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activeModule;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveModule(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-[13px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EEF5F2] text-[#0D7A5F] font-semibold'
                          : 'text-[#3B4C45] hover:bg-[#F4F7F5] hover:text-[#14231D]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0D7A5F]' : 'text-[#6E7F78]'}`} />
                      <span className="font-mono text-[11px] text-[#6E7F78] shrink-0">{item.num}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Bottom Lab Context Summary */}
        <div className="p-4 border-t border-[#E2E8E5] bg-[#FAFBFB] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#5D6E67]">当前实验行业</span>
            <span className="font-medium text-[#14231D]">{currentIndustry.shortName}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
            <div className="bg-white border border-[#E6ECE9] rounded-md px-2.5 py-1.5">
              <div className="text-[10px] font-sans text-[#6E7F78]">净碳排</div>
              <div className="font-semibold text-[#0D7A5F]">{metrics.netCarbonTons.toFixed(0)} t</div>
            </div>
            <div className="bg-white border border-[#E6ECE9] rounded-md px-2.5 py-1.5">
              <div className="text-[10px] font-sans text-[#6E7F78]">SDI指数</div>
              <div className="font-semibold text-[#14231D]">{metrics.sustainabilityIndex.toFixed(1)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={resetCurrentIndustry}
            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md border border-[#DCE4E0] bg-white text-xs text-[#52645D] hover:text-[#14231D] cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" /> 重置行业基准参数
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#E2E8E5] px-4 sm:px-8 h-14 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#52645D] hover:bg-[#F2F5F3]"
              aria-label="打开导航菜单"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#5D6E67] hidden sm:inline whitespace-nowrap">实验台</span>
              <span className="text-[#B9C5BF] hidden sm:inline">/</span>
              <span className="font-semibold text-[#14231D] truncate">
                {currentNav.num}. {currentNav.label}
              </span>
            </div>
          </div>

          {/* Center Quick Industry Selector */}
          <div className="hidden md:flex items-center gap-2">
            <label htmlFor="industry-select" className="text-xs text-[#5D6E67] whitespace-nowrap">
              行业场景
            </label>
            <select
              id="industry-select"
              value={params.industryId}
              onChange={(e) => switchIndustryPreset(e.target.value as IndustryId)}
              className="px-2.5 py-1.5 text-xs font-medium bg-[#F7F9F8] border border-[#DCE4E0] rounded-lg text-[#14231D] focus:outline-none focus:border-[#0D7A5F] cursor-pointer"
            >
              {INDUSTRY_CASES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Right Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSlicerOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                slicerOpen
                  ? 'bg-[#EEF5F2] border-[#0D7A5F]/40 text-[#0D7A5F]'
                  : 'bg-white border-[#DCE4E0] text-[#33443D] hover:bg-[#F7F9F8]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              全局切片器
            </button>
            <button
              type="button"
              onClick={saveSnapshot}
              className="px-3.5 py-1.5 rounded-lg bg-[#0D7A5F] text-white text-xs font-medium hover:bg-[#0A624C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              保存实验快照
            </button>
          </div>
        </header>

        {/* Collapsible Global Parameter Slicer Panel */}
        {slicerOpen && (
          <div className="bg-white border-b border-[#E2E8E5] px-4 sm:px-8 py-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#14231D]">
                全局动态参数切片（实时联动全平台 11 个实验模块）
              </div>
              <button
                type="button"
                onClick={() => setSlicerOpen(false)}
                className="text-xs text-[#5D6E67] hover:text-[#14231D] cursor-pointer"
              >
                收起面板
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
              <SliderControl
                label="清洁能源比例"
                value={params.cleanEnergyShare}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => updateParams({ cleanEnergyShare: v })}
              />
              <SliderControl
                label="绿色原料比例"
                value={params.greenMaterialRatio}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => updateParams({ greenMaterialRatio: v })}
              />
              <SliderControl
                label="多式联运比例"
                value={params.evRailTransportShare}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => updateParams({ evRailTransportShare: v })}
              />
              <SliderControl
                label="废旧回收率"
                value={params.recyclingRate}
                min={0}
                max={95}
                unit="%"
                onChange={(v) => updateParams({ recyclingRate: v })}
              />
              <SliderControl
                label="碳交易价格"
                value={params.carbonPricePerTon}
                min={0}
                max={800}
                step={10}
                unit="元/t"
                onChange={(v) => updateParams({ carbonPricePerTon: v })}
              />
            </div>

            {scenarios.length > 0 && (
              <div className="pt-3 border-t border-[#EEF2F0] flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#5D6E67] shrink-0">已保存快照（点击恢复）：</span>
                {scenarios.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setParams(sc.params)}
                    className="px-2.5 py-1 rounded-md bg-[#F6F8F7] border border-[#DCE4E0] hover:border-[#0D7A5F] text-[#33443D] font-mono tabular-nums cursor-pointer"
                  >
                    {sc.name} · {sc.netCarbonTons}t ({sc.createdAt})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {renderModule()}
        </main>
      </div>
    </div>
  );
}
