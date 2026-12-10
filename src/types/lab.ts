export type ModuleId =
  | 'algebraic-model'
  | 'industry-cases'
  | 'green-procurement'
  | 'carbon-accounting'
  | 'lca-engine'
  | 'green-logistics'
  | 'circular-economy'
  | 'policy-simulation'
  | 'python-engine'
  | 'ai-diagnosis'
  | 'report-center';

export type IndustryId =
  | 'automotive'
  | 'electronics'
  | 'manufacturing'
  | 'retail'
  | 'logistics'
  | 'new_energy';

export interface LabParams {
  industryId: IndustryId;
  annualOutputUnits: number; // 年产量/业务量 (万件 或 标准单位)
  greenMaterialRatio: number; // 绿色/低碳原材料采购比例 (%) 0-100
  cleanEnergyShare: number; // 生产端清洁能源比例 (%) 0-100
  gridEmissionFactor: number; // 电网碳排放因子 (kgCO2e/kWh) 0.1-0.9
  energyPerUnitKwh: number; // 单位产品综合能耗 (kWh/件)
  transportDistanceKm: number; // 平均干线运输距离 (km)
  evRailTransportShare: number; // 新能源/铁路多式联运比例 (%) 0-100
  loadConsolidationRate: number; // 满载率与路径优化率 (%) 50-98
  recyclingRate: number; // 废旧产品回收率 (%) 0-95
  remanufacturingRate: number; // 再制造与资源再利用转化率 (%) 0-90
  abatementInvestmentWan: number; // 年度减排技术与环保投入 (万元)
  carbonPricePerTon: number; // 碳税/碳交易价格 (元/tCO2e) 0-800
  carbonQuotaRatio: number; // 免费碳配额比例 (%) 30-100
  selectedSupplierIds: string[]; // 选中的供应商ID集合
}

export interface SupplierItem {
  id: string;
  name: string;
  tier: 'Tier 1' | 'Tier 2';
  category: string;
  region: string;
  unitPrice: number; // 元/件基准原料成本
  carbonIntensity: number; // kgCO2e/件
  esgScore: number; // 0-100
  environmentalScore: number;
  socialScore: number;
  governanceScore: number;
  iso14001: boolean;
  renewablePct: number;
  recycledContentPct: number;
  leadTimeDays: number;
}

export interface IndustryCase {
  id: IndustryId;
  name: string;
  shortName: string;
  enterpriseExample: string;
  unitLabel: string;
  challenge: string;
  keyLevers: string[];
  benchmarkCarbonPerUnit: number; // kgCO2e/unit 行业基准
  targetReductionPct: number;
  defaultParams: LabParams;
  highlights: { label: string; value: string }[];
}

export interface ComputedMetrics {
  // Carbon emissions (tCO2e / year)
  scope1Tons: number;
  scope2Tons: number;
  scope3UpstreamTons: number;
  scope3LogisticsTons: number;
  scope3DownstreamAndWasteTons: number;
  scope3Tons: number;
  grossCarbonTons: number;
  circularOffsetTons: number;
  netCarbonTons: number;
  carbonPerUnitKg: number;
  benchmarkCarbonKg: number;
  reductionVsBenchmarkPct: number;

  // Costs & Economics (万元 / year)
  procurementCostWan: number;
  manufacturingEnergyCostWan: number;
  logisticsCostWan: number;
  reverseLogisticsCostWan: number;
  remanufacturingSavingsWan: number;
  carbonTaxOrTradingCostWan: number;
  abatementInvestmentWan: number;
  netTotalCostWan: number;
  greenBenefitValueWan: number;
  costPerUnitYuan: number;

  // Environmental & Sustainability Indicators (0-100)
  resourceEfficiencyPct: number;
  circularityIndex: number;
  esgCompositeScore: number;
  sustainabilityIndex: number; // 综合可持续发展指数 (0-100)
  ecoEfficiencyRatio: number; // 万元产出/吨碳排

  // LCA 5-Stage breakdown (kgCO2e/unit & environmental impact scores)
  lcaStages: {
    stage: string;
    key: 'raw' | 'prod' | 'trans' | 'use' | 'eol';
    carbonKg: number;
    energyMj: number;
    waterLiters: number;
    acidificationG: number;
  }[];

  // Logistics breakdown
  logisticsModes: {
    mode: string;
    sharePct: number;
    distanceKm: number;
    carbonTons: number;
    costWan: number;
  }[];

  // Circular flow values (tons of material)
  circularFlows: {
    virginMaterialTons: number;
    recycledInputTons: number;
    totalProductionTons: number;
    collectedEndOfLifeTons: number;
    remanufacturedTons: number;
    materialRecoveredTons: number;
    landfillTons: number;
  };
}

export interface SavedScenario {
  id: string;
  name: string;
  createdAt: string;
  params: LabParams;
  netCarbonTons: number;
  netTotalCostWan: number;
  sustainabilityIndex: number;
}
