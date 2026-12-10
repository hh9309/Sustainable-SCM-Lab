import { ComputedMetrics, LabParams, SupplierItem } from '../types/lab';
import { INDUSTRY_CASES, SUPPLIER_CATALOG } from './industryCases';

export const DEFAULT_LAB_PARAMS: LabParams = INDUSTRY_CASES[0].defaultParams;

export function getSelectedSuppliers(params: LabParams): SupplierItem[] {
  const matched = SUPPLIER_CATALOG.filter((s) => params.selectedSupplierIds.includes(s.id));
  return matched.length > 0 ? matched : [SUPPLIER_CATALOG[0], SUPPLIER_CATALOG[1]];
}

/**
 * Core Unified Algebraic & Lifecycle Sustainability Model
 * Computes Scope 1/2/3 emissions, costs, LCA 5-stage impact, logistics modal splits,
 * circular material flows, and composite sustainability index from LabParams.
 */
export function computeSupplyChainMetrics(params: LabParams): ComputedMetrics {
  const industry = INDUSTRY_CASES.find((c) => c.id === params.industryId) ?? INDUSTRY_CASES[0];
  const suppliers = getSelectedSuppliers(params);

  // Average supplier metrics weighted equally across active pool
  const avgSupPrice = suppliers.reduce((acc, s) => acc + s.unitPrice, 0) / suppliers.length;
  const avgSupCarbon = suppliers.reduce((acc, s) => acc + s.carbonIntensity, 0) / suppliers.length;
  const avgSupEsg = suppliers.reduce((acc, s) => acc + s.esgScore, 0) / suppliers.length;

  // Scale factor: annualOutputUnits is in 万件 (10,000 units)
  const unitsCount = params.annualOutputUnits * 10000;

  // Abatement investment efficiency curve (diminishing returns)
  const investBoost = Math.min(0.24, Math.log1p(params.abatementInvestmentWan / 180) * 0.14);

  // 1. Scope 1: Direct fuel & process combustion (kgCO2e/unit -> tons)
  const baseProcessKg =
    params.industryId === 'manufacturing'
      ? 9.2
      : params.industryId === 'logistics'
      ? 3.8
      : params.industryId === 'retail'
      ? 1.9
      : 5.4;
  const scope1PerUnitKg = baseProcessKg * (1 - 0.38 * (params.cleanEnergyShare / 100) - investBoost * 0.5);
  const scope1Tons = (scope1PerUnitKg * unitsCount) / 1000;

  // 2. Scope 2: Purchased electricity & heat
  const nonCleanShare = 1 - params.cleanEnergyShare / 100;
  const effectiveGridFactor = params.gridEmissionFactor * nonCleanShare + 0.032 * (params.cleanEnergyShare / 100);
  const scope2PerUnitKg = params.energyPerUnitKwh * effectiveGridFactor * (1 - investBoost * 0.45);
  const scope2Tons = (scope2PerUnitKg * unitsCount) / 1000;

  // 3. Scope 3 Upstream: Raw materials & supplier embodied carbon
  const greenFactorReduction = 1 - (params.greenMaterialRatio / 100) * 0.36;
  const rawMaterialPerUnitKg = avgSupCarbon * greenFactorReduction * (1 - (params.recyclingRate / 100) * 0.12);
  const scope3UpstreamTons = (rawMaterialPerUnitKg * unitsCount) / 1000;

  // 4. Scope 3 Logistics: Freight distance, modal split, consolidation
  const roadShare = Math.max(0, 100 - params.evRailTransportShare);
  const evShare = params.evRailTransportShare * 0.58;
  const railShare = params.evRailTransportShare * 0.42;

  const loadFactor = 80 / Math.max(45, params.loadConsolidationRate); // higher consolidation -> lower per-unit ton-km
  const unitWeightTons = params.industryId === 'manufacturing' ? 0.045 : params.industryId === 'automotive' ? 0.038 : 0.022;
  const tonKmPerUnit = unitWeightTons * params.transportDistanceKm * loadFactor;

  // Emission factors (kgCO2e / ton-km): Diesel Road ~0.092, EV Truck ~0.034*grid/0.55, Rail ~0.024
  const efRoad = 0.092;
  const efEv = 0.034 * (params.gridEmissionFactor / 0.55);
  const efRail = 0.024;

  const roadTons = (tonKmPerUnit * (roadShare / 100) * efRoad * unitsCount) / 1000;
  const evTons = (tonKmPerUnit * (evShare / 100) * efEv * unitsCount) / 1000;
  const railTons = (tonKmPerUnit * (railShare / 100) * efRail * unitsCount) / 1000;

  const scope3LogisticsTons = roadTons + evTons + railTons;
  const logisticsPerUnitKg = (scope3LogisticsTons * 1000) / unitsCount;

  // 5. Scope 3 Downstream use & end-of-life disposal
  const usePhasePerUnitKg =
    params.industryId === 'automotive'
      ? 6.5 * (1 - params.cleanEnergyShare / 200)
      : params.industryId === 'electronics'
      ? 4.2 * (1 - params.cleanEnergyShare / 220)
      : 2.4;
  const wastePhasePerUnitKg = 3.2 * (1 - (params.recyclingRate / 100) * 0.78);
  const scope3DownstreamAndWasteTons = ((usePhasePerUnitKg + wastePhasePerUnitKg) * unitsCount) / 1000;

  const scope3Tons = scope3UpstreamTons + scope3LogisticsTons + scope3DownstreamAndWasteTons;
  const grossCarbonTons = scope1Tons + scope2Tons + scope3Tons;

  // Circular economy offset from remanufacturing & secondary material recovery
  const circularOffsetRatio = (params.recyclingRate / 100) * (params.remanufacturingRate / 100) * 0.42;
  const circularOffsetTons = scope3UpstreamTons * circularOffsetRatio + (scope1Tons + scope2Tons) * circularOffsetRatio * 0.45;
  const netCarbonTons = Math.max(10, grossCarbonTons - circularOffsetTons);

  const carbonPerUnitKg = (netCarbonTons * 1000) / unitsCount;
  const benchmarkCarbonKg = industry.benchmarkCarbonPerUnit;
  const reductionVsBenchmarkPct = ((benchmarkCarbonKg - carbonPerUnitKg) / benchmarkCarbonKg) * 100;

  // Economics (万元)
  const procurementCostWan =
    (avgSupPrice * (1 + (params.greenMaterialRatio / 100) * 0.11) * unitsCount) / 10000;
  const electricityPrice = 0.68 + (params.cleanEnergyShare / 100) * 0.08;
  const manufacturingEnergyCostWan =
    (params.energyPerUnitKwh * electricityPrice * (1 - investBoost * 0.25) * unitsCount) / 10000;

  const roadCost = (tonKmPerUnit * (roadShare / 100) * 0.48 * unitsCount) / 10000;
  const evCost = (tonKmPerUnit * (evShare / 100) * 0.39 * unitsCount) / 10000;
  const railCost = (tonKmPerUnit * (railShare / 100) * 0.27 * unitsCount) / 10000;
  const logisticsCostWan = roadCost + evCost + railCost;

  const reverseLogisticsCostWan =
    ((params.recyclingRate / 100) * 0.14 * unitsCount * 18) / 10000;
  const remanufacturingSavingsWan =
    procurementCostWan * (params.recyclingRate / 100) * (params.remanufacturingRate / 100) * 0.34;

  // Carbon tax / ETS net cost: emissions exceeding free quota incur carbonPricePerTon
  const freeQuotaTons = grossCarbonTons * (params.carbonQuotaRatio / 100) * 0.92;
  const taxableDiffTons = netCarbonTons - freeQuotaTons;
  // Positive = net carbon cost; Negative = surplus quota sold for revenue!
  const carbonTaxOrTradingCostWan = (taxableDiffTons * params.carbonPricePerTon) / 10000;

  const netTotalCostWan =
    procurementCostWan +
    manufacturingEnergyCostWan +
    logisticsCostWan +
    reverseLogisticsCostWan +
    params.abatementInvestmentWan +
    carbonTaxOrTradingCostWan -
    remanufacturingSavingsWan;

  const costPerUnitYuan = (netTotalCostWan * 10000) / unitsCount;

  // Environmental value monetization (avoided carbon cost vs benchmark + resource savings)
  const avoidedTons = Math.max(0, (benchmarkCarbonKg * unitsCount) / 1000 - netCarbonTons);
  const greenBenefitValueWan =
    (avoidedTons * Math.max(80, params.carbonPricePerTon)) / 10000 + remanufacturingSavingsWan;

  // Composite Indices (0-100)
  const resourceEfficiencyPct = Math.min(
    99,
    46 + params.greenMaterialRatio * 0.24 + params.recyclingRate * 0.16 + params.loadConsolidationRate * 0.12
  );
  const circularityIndex = Math.min(
    99,
    12 + params.recyclingRate * 0.48 + params.remanufacturingRate * 0.36 + params.greenMaterialRatio * 0.1
  );
  const esgCompositeScore = Math.min(
    99,
    avgSupEsg * 0.42 + params.cleanEnergyShare * 0.28 + circularityIndex * 0.2 + Math.min(100, params.abatementInvestmentWan / 6) * 0.1
  );

  const carbonPerfScore = Math.max(15, Math.min(99, 60 + reductionVsBenchmarkPct * 0.95));
  const sustainabilityIndex = Math.min(
    99,
    carbonPerfScore * 0.38 + resourceEfficiencyPct * 0.22 + circularityIndex * 0.2 + esgCompositeScore * 0.2
  );

  const revenueProxyWan = procurementCostWan * 1.48;
  const ecoEfficiencyRatio = revenueProxyWan / Math.max(1, netCarbonTons);

  // LCA 5-Stage Breakdown
  const lcaStages: ComputedMetrics['lcaStages'] = [
    {
      stage: '原材料获取',
      key: 'raw',
      carbonKg: Number(rawMaterialPerUnitKg.toFixed(2)),
      energyMj: Number((rawMaterialPerUnitKg * 14.2).toFixed(1)),
      waterLiters: Number((rawMaterialPerUnitKg * 18.5 * (1 - params.greenMaterialRatio * 0.003)).toFixed(1)),
      acidificationG: Number((rawMaterialPerUnitKg * 2.1).toFixed(1)),
    },
    {
      stage: '生产制造',
      key: 'prod',
      carbonKg: Number((scope1PerUnitKg + scope2PerUnitKg).toFixed(2)),
      energyMj: Number((params.energyPerUnitKwh * 3.6).toFixed(1)),
      waterLiters: Number((params.energyPerUnitKwh * 3.1 * (1 - params.recyclingRate * 0.002)).toFixed(1)),
      acidificationG: Number(((scope1PerUnitKg + scope2PerUnitKg) * 1.75).toFixed(1)),
    },
    {
      stage: '物流运输',
      key: 'trans',
      carbonKg: Number(logisticsPerUnitKg.toFixed(2)),
      energyMj: Number((logisticsPerUnitKg * 12.8).toFixed(1)),
      waterLiters: Number((logisticsPerUnitKg * 2.4).toFixed(1)),
      acidificationG: Number((logisticsPerUnitKg * 2.6).toFixed(1)),
    },
    {
      stage: '产品使用',
      key: 'use',
      carbonKg: Number(usePhasePerUnitKg.toFixed(2)),
      energyMj: Number((usePhasePerUnitKg * 9.6).toFixed(1)),
      waterLiters: Number((usePhasePerUnitKg * 4.2).toFixed(1)),
      acidificationG: Number((usePhasePerUnitKg * 1.1).toFixed(1)),
    },
    {
      stage: '回收与处置',
      key: 'eol',
      carbonKg: Number((wastePhasePerUnitKg - (circularOffsetTons * 1000) / unitsCount).toFixed(2)),
      energyMj: Number((Math.max(1.2, wastePhasePerUnitKg * 4.5 - params.remanufacturingRate * 0.08)).toFixed(1)),
      waterLiters: Number((wastePhasePerUnitKg * 3.8).toFixed(1)),
      acidificationG: Number((Math.max(0.5, wastePhasePerUnitKg * 1.4)).toFixed(1)),
    },
  ];

  // Logistics Modes
  const logisticsModes: ComputedMetrics['logisticsModes'] = [
    {
      mode: '传统柴油公路货运',
      sharePct: Number(roadShare.toFixed(1)),
      distanceKm: params.transportDistanceKm,
      carbonTons: Number(roadTons.toFixed(1)),
      costWan: Number(roadCost.toFixed(1)),
    },
    {
      mode: '新能源电动重卡',
      sharePct: Number(evShare.toFixed(1)),
      distanceKm: params.transportDistanceKm,
      carbonTons: Number(evTons.toFixed(1)),
      costWan: Number(evCost.toFixed(1)),
    },
    {
      mode: '电气化铁路多式联运',
      sharePct: Number(railShare.toFixed(1)),
      distanceKm: Math.round(params.transportDistanceKm * 1.06),
      carbonTons: Number(railTons.toFixed(1)),
      costWan: Number(railCost.toFixed(1)),
    },
  ];

  // Circular Flows (tons of physical material)
  const totalProductionTons = unitsCount * unitWeightTons;
  const recycledInputTons = totalProductionTons * ((params.greenMaterialRatio * 0.45 + params.recyclingRate * params.remanufacturingRate * 0.0035) / 100);
  const virginMaterialTons = Math.max(0, totalProductionTons - recycledInputTons);
  const collectedEndOfLifeTons = totalProductionTons * (params.recyclingRate / 100);
  const remanufacturedTons = collectedEndOfLifeTons * (params.remanufacturingRate / 100) * 0.62;
  const materialRecoveredTons = collectedEndOfLifeTons - remanufacturedTons;
  const landfillTons = Math.max(0, totalProductionTons - collectedEndOfLifeTons);

  return {
    scope1Tons,
    scope2Tons,
    scope3UpstreamTons,
    scope3LogisticsTons,
    scope3DownstreamAndWasteTons,
    scope3Tons,
    grossCarbonTons,
    circularOffsetTons,
    netCarbonTons,
    carbonPerUnitKg,
    benchmarkCarbonKg,
    reductionVsBenchmarkPct,
    procurementCostWan,
    manufacturingEnergyCostWan,
    logisticsCostWan,
    reverseLogisticsCostWan,
    remanufacturingSavingsWan,
    carbonTaxOrTradingCostWan,
    abatementInvestmentWan: params.abatementInvestmentWan,
    netTotalCostWan,
    greenBenefitValueWan,
    costPerUnitYuan,
    resourceEfficiencyPct,
    circularityIndex,
    esgCompositeScore,
    sustainabilityIndex,
    ecoEfficiencyRatio,
    lcaStages,
    logisticsModes,
    circularFlows: {
      virginMaterialTons,
      recycledInputTons,
      totalProductionTons,
      collectedEndOfLifeTons,
      remanufacturedTons,
      materialRecoveredTons,
      landfillTons,
    },
  };
}
