import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Edit3,
  FileDown,
  FileSpreadsheet,
  FolderKanban,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  BUSINESS_TOOL_META,
  computeWorkspaceAnalytics,
  createDefaultWorkspace,
  createProjectFromWorkspaceTemplate,
  formatToolCurrency,
  formatToolPercent,
  getReportingPeriodMeta,
  isBusinessToolId,
  normalizeWorkspaceData,
  syncWorkspaceWithProject,
  type BusinessToolId,
  type ReportingPeriodId,
  type SmartWorkspaceData,
  type ToolEvaluationResult,
  type WorkspacePriceOption,
  type WorkspaceProduct,
  type WorkspaceProject,
  type WorkspaceSavedCalculation,
  type WorkspaceScenario,
} from '../utils/financialTools';
import {
  evaluateBusinessToolOnServer,
  evaluateFinancialToolOnServer,
  fetchBusinessWorkspace,
  resetBusinessWorkspace,
  saveBusinessWorkspace,
  type AuthUser,
  type CloudCalculationItem,
} from '../utils/paystackClient';
import { PLANS, type PlanId, type SupportedCurrency } from '../utils/plans';
import {
  downloadBusinessWorkspaceCsv,
  downloadBusinessWorkspacePdfReport,
  downloadToolPdfReport,
} from '../utils/reportExport';

interface BusinessSuitePanelProps {
  plan: PlanId;
  currency: SupportedCurrency;
  authUser: AuthUser | null;
  initialSubView?: 'calculators' | 'workspace';
  initialToolId?: BusinessToolId;
  onRequestUpgrade: () => void;
  onOpenAuth: () => void;
  onSavedCalculation?: (record: CloudCalculationItem) => void;
}

interface FieldSpec {
  key: string;
  label: string;
  defaultValue: string;
  unit?: 'currency' | 'percent' | 'units';
}

const BUSINESS_FIELDS: Record<BusinessToolId, FieldSpec[]> = {
  business_profit: [
    { key: 'revenue', label: 'Total Revenue', defaultValue: '1500000', unit: 'currency' },
    { key: 'cogs', label: 'Cost of Goods Sold (COGS)', defaultValue: '650000', unit: 'currency' },
    { key: 'operatingExpenses', label: 'Operating Expenses', defaultValue: '350000', unit: 'currency' },
    { key: 'taxRatePct', label: 'Tax Rate', defaultValue: '15', unit: 'percent' },
  ],
  product_pricing: [
    { key: 'unitCost', label: 'Unit Cost', defaultValue: '3000', unit: 'currency' },
    { key: 'packagingShipping', label: 'Packaging & Shipping', defaultValue: '450', unit: 'currency' },
    { key: 'overheadPerUnit', label: 'Allocated Overhead / Unit', defaultValue: '300', unit: 'currency' },
    { key: 'targetMarginPct', label: 'Target Profit Margin', defaultValue: '35', unit: 'percent' },
    { key: 'platformFeePct', label: 'Payment / Platform Fee', defaultValue: '2.5', unit: 'percent' },
  ],
  profit_and_loss: [
    { key: 'grossSales', label: 'Gross Sales', defaultValue: '2200000', unit: 'currency' },
    { key: 'discountsReturns', label: 'Discounts & Returns', defaultValue: '120000', unit: 'currency' },
    { key: 'cogs', label: 'Cost of Goods Sold', defaultValue: '880000', unit: 'currency' },
    { key: 'payrollRent', label: 'Payroll & Rent', defaultValue: '420000', unit: 'currency' },
    { key: 'marketingOps', label: 'Marketing & Operations', defaultValue: '180000', unit: 'currency' },
    { key: 'taxes', label: 'Income / Business Taxes', defaultValue: '90000', unit: 'currency' },
  ],
  business_expenses: [
    { key: 'rentUtilities', label: 'Rent & Utilities', defaultValue: '200000', unit: 'currency' },
    { key: 'payroll', label: 'Payroll & Contractors', defaultValue: '320000', unit: 'currency' },
    { key: 'inventorySupplies', label: 'Inventory & Supplies', defaultValue: '280000', unit: 'currency' },
    { key: 'marketingSoftware', label: 'Marketing & Software', defaultValue: '95000', unit: 'currency' },
    { key: 'miscExpenses', label: 'Miscellaneous Expenses', defaultValue: '45000', unit: 'currency' },
    { key: 'monthlyRevenue', label: 'Monthly Revenue Baseline', defaultValue: '1400000', unit: 'currency' },
  ],
  sales_revenue: [
    { key: 'unitsSold', label: 'Units Sold', defaultValue: '450', unit: 'units' },
    { key: 'unitPrice', label: 'Unit Selling Price', defaultValue: '5500', unit: 'currency' },
    { key: 'discountPct', label: 'Average Discount', defaultValue: '5', unit: 'percent' },
    { key: 'refundPct', label: 'Refund / Return Rate', defaultValue: '2', unit: 'percent' },
    { key: 'taxRatePct', label: 'Sales Tax / VAT Rate', defaultValue: '7.5', unit: 'percent' },
  ],
  business_break_even: [
    { key: 'monthlyOverhead', label: 'Monthly Fixed Overhead', defaultValue: '450000', unit: 'currency' },
    { key: 'avgUnitPrice', label: 'Average Selling Price / Order', defaultValue: '8000', unit: 'currency' },
    { key: 'avgVariableCost', label: 'Average Variable Cost / Order', defaultValue: '3800', unit: 'currency' },
    { key: 'targetProfit', label: 'Target Monthly Profit', defaultValue: '300000', unit: 'currency' },
  ],
  business_discount: [
    { key: 'originalPrice', label: 'Original Unit Price', defaultValue: '12000', unit: 'currency' },
    { key: 'unitCost', label: 'Unit Cost', defaultValue: '6500', unit: 'currency' },
    { key: 'discountPct', label: 'Discount Offered', defaultValue: '15', unit: 'percent' },
    { key: 'quantity', label: 'Order Quantity', defaultValue: '25', unit: 'units' },
  ],
};

function buildDefaults(toolId: BusinessToolId): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of BUSINESS_FIELDS[toolId]) {
    out[field.key] = field.defaultValue;
  }
  return out;
}

export function BusinessSuitePanel({
  plan,
  currency,
  authUser,
  initialSubView,
  initialToolId,
  onRequestUpgrade,
  onOpenAuth,
  onSavedCalculation,
}: BusinessSuitePanelProps) {
  const [subView, setSubView] = useState<'calculators' | 'workspace'>(
    initialSubView ?? 'calculators'
  );
  const [activeTool, setActiveTool] = useState<BusinessToolId>(
    initialToolId ?? 'business_profit'
  );
  const [inputsByTool, setInputsByTool] = useState<
    Record<BusinessToolId, Record<string, string>>
  >(() => ({
    business_profit: buildDefaults('business_profit'),
    product_pricing: buildDefaults('product_pricing'),
    profit_and_loss: buildDefaults('profit_and_loss'),
    business_expenses: buildDefaults('business_expenses'),
    sales_revenue: buildDefaults('sales_revenue'),
    business_break_even: buildDefaults('business_break_even'),
    business_discount: buildDefaults('business_discount'),
  }));
  const [saveToHistory, setSaveToHistory] = useState(true);
  const [calcCurrency, setCalcCurrency] = useState<SupportedCurrency>(currency);
  const [isCalculating, setIsCalculating] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [calcResult, setCalcResult] = useState<Extract<ToolEvaluationResult, { ok: true }> | null>(
    null
  );

  const [workspace, setWorkspace] = useState<SmartWorkspaceData>(() =>
    normalizeWorkspaceData(createDefaultWorkspace())
  );
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceSaving, setWorkspaceSaving] = useState(false);
  const [workspaceNotice, setWorkspaceNotice] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectCurrency, setNewProjectCurrency] = useState<SupportedCurrency>(currency);
  const [showNewProjectForm, setShowNewProjectForm] = useState(false);
  const [editingCalcId, setEditingCalcId] = useState<string | null>(null);
  const [editingCalcName, setEditingCalcName] = useState('');
  const [editingCalcNote, setEditingCalcNote] = useState('');
  const [editingCalcInputs, setEditingCalcInputs] = useState<Record<string, string>>({});
  const [isRecalculatingSaved, setIsRecalculatingSaved] = useState(false);
  const [calcProjectNotice, setCalcProjectNotice] = useState<string | null>(null);
  const [addProjectCalcToolId, setAddProjectCalcToolId] = useState<BusinessToolId>('business_profit');
  const [addProjectCalcName, setAddProjectCalcName] = useState('');
  const [showAddProjectCalc, setShowAddProjectCalc] = useState(false);

  const canAccess = plan === 'business';
  const calcCurrencySymbol = calcCurrency === 'NGN' ? '₦' : '$';

  useEffect(() => {
    setCalcCurrency(currency);
    setNewProjectCurrency(currency);
    setCalcResult(null);
    setCalcError(null);
    setCalcProjectNotice(null);
  }, [currency]);

  useEffect(() => {
    if (initialSubView) {
      setSubView(initialSubView);
    }
  }, [initialSubView]);

  useEffect(() => {
    if (initialToolId) {
      setActiveTool(initialToolId);
      setSubView('calculators');
      setCalcResult(null);
      setCalcError(null);
    }
  }, [initialToolId]);

  useEffect(() => {
    if (!authUser || !canAccess) return;
    let cancelled = false;
    setWorkspaceLoading(true);
    fetchBusinessWorkspace()
      .then((res) => {
        if (!cancelled && res.workspace) {
          setWorkspace(normalizeWorkspaceData(res.workspace));
        }
      })
      .catch(() => {
        // retain default starter template in UI
      })
      .finally(() => {
        if (!cancelled) setWorkspaceLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, canAccess]);

  const analytics = useMemo(() => computeWorkspaceAnalytics(workspace), [workspace]);
  const projects = workspace.projects ?? [];
  const activeProject =
    projects.find((p) => p.id === workspace.activeProjectId) ?? projects[0];
  const workspaceCurrency: SupportedCurrency =
    activeProject?.currency === 'USD' || activeProject?.currency === 'NGN'
      ? activeProject.currency
      : workspace.currency === 'USD'
        ? 'USD'
        : 'NGN';
  const currencySymbol = workspaceCurrency === 'NGN' ? '₦' : '$';
  const money = (n: number) => formatToolCurrency(n, workspaceCurrency);
  const savedCalculations = activeProject?.savedCalculations ?? workspace.savedCalculations ?? [];
  const mixedSavedCalculations = savedCalculations.filter(
    (item) => item.currency !== workspaceCurrency
  );
  const priceOptions = activeProject?.priceOptions ?? workspace.priceOptions ?? [];

  const updateActiveProject = (
    updater: (project: WorkspaceProject) => WorkspaceProject,
    baseWorkspace: SmartWorkspaceData = workspace
  ): SmartWorkspaceData => {
    const normalized = normalizeWorkspaceData(baseWorkspace);
    const list = normalized.projects ?? [];
    const targetId = normalized.activeProjectId ?? list[0]?.id;
    const nowIso = new Date().toISOString();
    const nextProjects = list.map((proj) =>
      proj.id === targetId ? { ...updater(proj), updatedAt: nowIso } : proj
    );
    return syncWorkspaceWithProject(
      {
        ...normalized,
        projects: nextProjects,
        updatedAt: nowIso,
      },
      targetId
    );
  };

  const currentMeta = BUSINESS_TOOL_META.find((m) => m.id === activeTool)!;
  const fields = BUSINESS_FIELDS[activeTool];
  const activeInputs = inputsByTool[activeTool];

  const handleToolSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!canAccess) {
      onRequestUpgrade();
      return;
    }

    setCalcError(null);
    setCalcProjectNotice(null);
    setIsCalculating(true);
    try {
      const payload = await evaluateBusinessToolOnServer({
        toolId: activeTool,
        inputs: activeInputs,
        currency: calcCurrency,
        saveToHistory,
      });
      setCalcResult(payload);
      if (payload.savedCalculation && onSavedCalculation) {
        onSavedCalculation(payload.savedCalculation);
      }
    } catch (err) {
      const apiErr = err as Error & { upgradeRequired?: boolean };
      if (apiErr.upgradeRequired) {
        onRequestUpgrade();
      }
      setCalcError(apiErr.message || 'Unable to evaluate business calculation.');
    } finally {
      setIsCalculating(false);
    }
  };

  const persistWorkspacePayload = async (
    nextWorkspace: SmartWorkspaceData,
    successMessage: string
  ) => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!canAccess) {
      onRequestUpgrade();
      return;
    }
    setWorkspaceSaving(true);
    setWorkspaceNotice(null);
    try {
      const res = await saveBusinessWorkspace(nextWorkspace);
      setWorkspace(normalizeWorkspaceData(res.workspace));
      setWorkspaceNotice({
        tone: 'success',
        text: successMessage,
      });
    } catch (err) {
      setWorkspaceNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to save workspace.',
      });
    } finally {
      setWorkspaceSaving(false);
    }
  };

  const handleSaveWorkspace = async () => {
    await persistWorkspacePayload(
      workspace,
      `Saved project "${activeProject?.name ?? workspace.businessName}" to your Business workspace.`
    );
  };

  const handleSaveCurrentCalculatorToProject = async () => {
    if (!calcResult || !authUser || !canAccess) return;
    const nowIso = new Date().toISOString();
    const primary = calcResult.metrics[0];
    const cleanInputs: Record<string, string> = {};
    for (const [k, v] of Object.entries(activeInputs)) {
      cleanInputs[k] = String(v);
    }
    const entryCurrency: SupportedCurrency = calcResult.currency ?? calcCurrency;
    const newEntry: WorkspaceSavedCalculation = {
      id: `wscalc_${Date.now()}`,
      name: `${calcResult.title} (${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`,
      toolId: calcResult.toolId,
      inputs: cleanInputs,
      currency: entryCurrency,
      primaryMetricLabel: primary?.label ?? 'Result',
      primaryMetricValue: primary?.value ?? calcResult.summary.slice(0, 50),
      summary: calcResult.summary,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const nextWs = updateActiveProject((proj) => ({
      ...proj,
      savedCalculations: [newEntry, ...proj.savedCalculations],
    }));
    setWorkspace(nextWs);
    setWorkspaceSaving(true);
    try {
      const res = await saveBusinessWorkspace(nextWs);
      setWorkspace(normalizeWorkspaceData(res.workspace));
      setCalcProjectNotice(
        entryCurrency !== workspaceCurrency
          ? `Saved in ${entryCurrency} to project "${activeProject?.name ?? workspace.businessName}" (${workspaceCurrency}). Kept separate with no automatic FX conversion.`
          : `Saved to project "${activeProject?.name ?? workspace.businessName}".`
      );
    } catch (err) {
      setCalcError(err instanceof Error ? err.message : 'Unable to save to project.');
    } finally {
      setWorkspaceSaving(false);
    }
  };

  const handleResetWorkspace = async () => {
    if (!authUser || !canAccess) return;
    setWorkspaceSaving(true);
    setWorkspaceNotice(null);
    try {
      const res = await resetBusinessWorkspace();
      setWorkspace(normalizeWorkspaceData(res.workspace));
      setEditingCalcId(null);
      setWorkspaceNotice({
        tone: 'success',
        text: 'Workspace reset to starter template.',
      });
    } catch (err) {
      setWorkspaceNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to reset workspace.',
      });
    } finally {
      setWorkspaceSaving(false);
    }
  };

  const handleSelectProject = (projectId: string) => {
    setEditingCalcId(null);
    setWorkspaceNotice(null);
    setWorkspace((prev) => syncWorkspaceWithProject(normalizeWorkspaceData(prev), projectId));
  };

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    const created = createProjectFromWorkspaceTemplate({
      id: `proj_${Date.now()}`,
      name: trimmed,
      businessName: trimmed,
      currency: newProjectCurrency,
      savedCalculations: [],
    });
    const normalized = normalizeWorkspaceData(workspace);
    const nextWs = syncWorkspaceWithProject(
      {
        ...normalized,
        projects: [...(normalized.projects ?? []), created],
        updatedAt: new Date().toISOString(),
      },
      created.id
    );
    setWorkspace(nextWs);
    setNewProjectName('');
    setShowNewProjectForm(false);
    await persistWorkspacePayload(nextWs, `Created ${created.currency} project "${created.name}".`);
  };

  const handleDeleteActiveProject = async () => {
    if (projects.length <= 1 || !activeProject) return;
    const remaining = projects.filter((p) => p.id !== activeProject.id);
    const nextWs = syncWorkspaceWithProject(
      {
        ...normalizeWorkspaceData(workspace),
        projects: remaining,
        updatedAt: new Date().toISOString(),
      },
      remaining[0].id
    );
    setWorkspace(nextWs);
    setEditingCalcId(null);
    await persistWorkspacePayload(nextWs, `Removed project "${activeProject.name}".`);
  };

  const handleAddCalculationToProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!canAccess) {
      onRequestUpgrade();
      return;
    }
    setIsRecalculatingSaved(true);
    setWorkspaceNotice(null);
    try {
      const defaults = buildDefaults(addProjectCalcToolId);
      const res = await evaluateBusinessToolOnServer({
        toolId: addProjectCalcToolId,
        inputs: defaults,
        currency: workspaceCurrency,
        saveToHistory: false,
      });
      const nowIso = new Date().toISOString();
      const primary = res.metrics[0];
      const newEntry: WorkspaceSavedCalculation = {
        id: `wscalc_${Date.now()}`,
        name: addProjectCalcName.trim() || res.title,
        toolId: addProjectCalcToolId,
        inputs: defaults,
        currency: workspaceCurrency,
        primaryMetricLabel: primary?.label ?? 'Result',
        primaryMetricValue: primary?.value ?? res.summary.slice(0, 50),
        summary: res.summary,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const nextWs = updateActiveProject((proj) => ({
        ...proj,
        savedCalculations: [newEntry, ...proj.savedCalculations],
      }));
      setWorkspace(nextWs);
      setAddProjectCalcName('');
      setShowAddProjectCalc(false);
      await persistWorkspacePayload(
        nextWs,
        `Added "${newEntry.name}" to "${activeProject?.name ?? 'project'}". Click Edit Inputs anytime to customize figures.`
      );
      setEditingCalcId(newEntry.id);
      setEditingCalcName(newEntry.name);
      setEditingCalcNote(newEntry.note ?? '');
      setEditingCalcInputs(newEntry.inputs);
    } catch (err) {
      setWorkspaceNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to add calculation to project.',
      });
    } finally {
      setIsRecalculatingSaved(false);
    }
  };

  const handleStartEditSavedCalc = (item: WorkspaceSavedCalculation) => {
    setEditingCalcId(item.id);
    setEditingCalcName(item.name);
    setEditingCalcNote(item.note ?? '');
    setEditingCalcInputs({ ...item.inputs });
  };

  const handleRecalculateSavedCalc = async (item: WorkspaceSavedCalculation) => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!canAccess) {
      onRequestUpgrade();
      return;
    }
    setIsRecalculatingSaved(true);
    setWorkspaceNotice(null);
    try {
      const evaluated = isBusinessToolId(item.toolId)
        ? await evaluateBusinessToolOnServer({
            toolId: item.toolId,
            inputs: editingCalcInputs,
            currency: item.currency,
            saveToHistory: false,
          })
        : await evaluateFinancialToolOnServer({
            toolId: item.toolId,
            inputs: editingCalcInputs,
            currency: item.currency,
            saveToHistory: false,
          });

      const primary = evaluated.metrics[0];
      const nowIso = new Date().toISOString();
      const nextWs = updateActiveProject((proj) => ({
        ...proj,
        savedCalculations: proj.savedCalculations.map((c) =>
          c.id === item.id
            ? {
                ...c,
                name: editingCalcName.trim() || c.name,
                note: editingCalcNote.trim() || undefined,
                inputs: { ...editingCalcInputs },
                primaryMetricLabel: primary?.label ?? c.primaryMetricLabel,
                primaryMetricValue: primary?.value ?? evaluated.summary.slice(0, 50),
                summary: evaluated.summary,
                updatedAt: nowIso,
              }
            : c
        ),
      }));
      setWorkspace(nextWs);
      const res = await saveBusinessWorkspace(nextWs);
      setWorkspace(normalizeWorkspaceData(res.workspace));
      setEditingCalcId(null);
      setWorkspaceNotice({
        tone: 'success',
        text: `Recalculated and saved "${editingCalcName.trim() || item.name}".`,
      });
    } catch (err) {
      setWorkspaceNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to recalculate saved inputs.',
      });
    } finally {
      setIsRecalculatingSaved(false);
    }
  };

  const handleRemoveSavedCalc = async (calcId: string) => {
    const nextWs = updateActiveProject((proj) => ({
      ...proj,
      savedCalculations: proj.savedCalculations.filter((c) => c.id !== calcId),
    }));
    setWorkspace(nextWs);
    if (editingCalcId === calcId) setEditingCalcId(null);
    await persistWorkspacePayload(nextWs, 'Removed calculation from project.');
  };

  const updateProduct = (id: string, patch: Partial<WorkspaceProduct>) => {
    setWorkspace((prev) =>
      updateActiveProject(
        (proj) => ({
          ...proj,
          products: proj.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }),
        prev
      )
    );
  };

  const addProduct = () => {
    const idx = workspace.products.length + 1;
    setWorkspace((prev) =>
      updateActiveProject(
        (proj) => ({
          ...proj,
          products: [
            ...proj.products,
            {
              id: `prod_${Date.now()}_${idx}`,
              name: `Product ${idx}`,
              unitCost: 2500,
              sellingPrice: 5000,
              monthlyUnits: 100,
              allocatedOverhead: 20000,
            },
          ],
        }),
        prev
      )
    );
  };

  const removeProduct = (id: string) => {
    setWorkspace((prev) =>
      updateActiveProject(
        (proj) => ({
          ...proj,
          products: proj.products.filter((p) => p.id !== id),
        }),
        prev
      )
    );
  };

  const updatePriceOption = (id: string, patch: Partial<WorkspacePriceOption>) => {
    setWorkspace((prev) =>
      updateActiveProject(
        (proj) => ({
          ...proj,
          priceOptions: proj.priceOptions.map((o) => (o.id === id ? { ...o, ...patch } : o)),
        }),
        prev
      )
    );
  };

  const addPriceOption = () => {
    const idx = priceOptions.length;
    const letter = String.fromCharCode(65 + (idx % 26));
    const last = priceOptions[priceOptions.length - 1];
    setWorkspace((prev) =>
      updateActiveProject(
        (proj) => ({
          ...proj,
          priceOptions: [
            ...proj.priceOptions,
            {
              id: `opt_${Date.now()}_${idx}`,
              label: `Option ${letter}`,
              sellingPrice: (last?.sellingPrice ?? 5000) + 1000,
              unitCost: last?.unitCost ?? 3000,
              expectedUnits: Math.max(10, (last?.expectedUnits ?? 120) - 10),
              fixedOverhead: last?.fixedOverhead ?? 120000,
            },
          ],
        }),
        prev
      )
    );
  };

  const removePriceOption = (id: string) => {
    setWorkspace((prev) =>
      updateActiveProject(
        (proj) => ({
          ...proj,
          priceOptions: proj.priceOptions.filter((o) => o.id !== id),
        }),
        prev
      )
    );
  };

  const updateScenario = (id: string, patch: Partial<WorkspaceScenario>) => {
    setWorkspace((prev) =>
      updateActiveProject(
        (proj) => ({
          ...proj,
          scenarios: proj.scenarios.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        }),
        prev
      )
    );
  };

  const addScenario = () => {
    const idx = workspace.scenarios.length + 1;
    setWorkspace((prev) =>
      updateActiveProject(
        (proj) => ({
          ...proj,
          scenarios: [
            ...proj.scenarios,
            {
              id: `scen_${Date.now()}_${idx}`,
              name: `Scenario ${idx}`,
              priceChangePct: 5,
              costChangePct: -5,
              volumeChangePct: 10,
              overheadChangePct: 0,
            },
          ],
        }),
        prev
      )
    );
  };

  const removeScenario = (id: string) => {
    setWorkspace((prev) =>
      updateActiveProject(
        (proj) => ({
          ...proj,
          scenarios: proj.scenarios.filter((s) => s.id !== id),
        }),
        prev
      )
    );
  };

  return (
    <section
      data-testid="business-suite-panel"
      className="space-y-5 min-w-0"
    >
      {/* Business Suite Header & Sub-View Switcher */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Business Suite &amp; Smart Workspace
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            7 business calculators, revenue &amp; margin summaries, product comparisons, what-if scenarios, and PDF/CSV exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Business suite views"
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            <button
              type="button"
              aria-pressed={subView === 'calculators'}
              onClick={() => setSubView('calculators')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subView === 'calculators'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Business Calculators (7)
            </button>
            <button
              type="button"
              aria-pressed={subView === 'workspace'}
              onClick={() => setSubView('workspace')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subView === 'workspace'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Smart Workspace &amp; Reports
            </button>
          </div>

          {!canAccess && (
            <button
              type="button"
              onClick={onRequestUpgrade}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unlock Business</span>
            </button>
          )}
        </div>
      </div>

      {!canAccess ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-10 text-center space-y-4">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Business Plan Required ({PLANS.business.prices[currency].label}/month)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Upgrade to Business to access all 7 business calculators (Profit, Pricing, P&amp;L, Expenses, Sales Revenue, Business Break-Even, Discount), your saved Smart Workspace, product performance comparisons, what-if scenarios, and PDF/CSV exports.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {BUSINESS_TOOL_META.map((tool) => (
              <span
                key={tool.id}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300"
              >
                {tool.shortTitle}
              </span>
            ))}
          </div>
          <div>
            <button
              type="button"
              onClick={onRequestUpgrade}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
            >
              Upgrade to Business ({PLANS.business.prices[currency].label}/mo)
            </button>
          </div>
        </div>
      ) : subView === 'calculators' ? (
        <>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {BUSINESS_TOOL_META.map((tool) => {
              const selected = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setActiveTool(tool.id);
                    setCalcError(null);
                    setCalcResult(null);
                  }}
                  className={`text-left px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    selected
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-500/50'
                  }`}
                >
                  <span className="block truncate">{tool.shortTitle}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleToolSubmit}
              className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 min-w-0"
            >
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {currentMeta.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {currentMeta.description}
                </p>
              </div>

              <div className="space-y-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="biz-calc-currency"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Calculation Currency
                  </label>
                  <select
                    id="biz-calc-currency"
                    value={calcCurrency}
                    onChange={(e) => {
                      const next = e.target.value === 'USD' ? 'USD' : 'NGN';
                      setCalcCurrency(next);
                      setCalcResult(null);
                      setCalcError(null);
                      setCalcProjectNotice(null);
                    }}
                    className="h-8 px-2.5 text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="NGN">NGN (₦)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  No automatic NGN ↔ USD conversion.
                </p>
              </div>

              <div className="space-y-3">
                {fields.map((field) => {
                  const inputId = `biz-${activeTool}-${field.key}`;
                  const suffix = field.unit === 'percent' ? '%' : field.unit === 'units' ? 'units' : null;
                  return (
                    <div key={field.key} className="space-y-1">
                      <label
                        htmlFor={inputId}
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        {field.label}
                      </label>
                      <div className="relative flex items-center">
                        {field.unit === 'currency' && (
                          <span className="absolute left-3 text-xs font-mono text-slate-500 dark:text-slate-400">
                            {calcCurrencySymbol}
                          </span>
                        )}
                        <input
                          id={inputId}
                          type="number"
                          step="any"
                          value={activeInputs[field.key] ?? field.defaultValue}
                          onChange={(e) =>
                            setInputsByTool((prev) => ({
                              ...prev,
                              [activeTool]: {
                                ...prev[activeTool],
                                [field.key]: e.target.value,
                              },
                            }))
                          }
                          className={`w-full h-10 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                            field.unit === 'currency' ? 'pl-7 pr-3' : suffix ? 'pl-3 pr-12' : 'px-3'
                          }`}
                        />
                        {suffix && (
                          <span className="absolute right-3 text-xs font-mono text-slate-400">
                            {suffix}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToHistory}
                  onChange={(e) => setSaveToHistory(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Save summary result to cloud history</span>
              </label>

              {calcError && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {calcError}
                </p>
              )}

              <button
                type="submit"
                disabled={isCalculating}
                className="w-full h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors disabled:opacity-60"
              >
                {isCalculating ? 'Calculating...' : `Run ${currentMeta.shortTitle}`}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5 min-w-0">
              {!calcResult ? (
                <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg space-y-1.5 px-4">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Ready to analyze {currentMeta.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Submit your figures on the left to inspect margins, itemized breakdown, and download a PDF report.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Business Analysis Ready</span>
                        <span className="ml-1 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          · {calcResult.currency} ({calcResult.currency === 'NGN' ? '₦' : '$'})
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">
                        {calcResult.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {calcResult.summary}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={workspaceSaving}
                        onClick={handleSaveCurrentCalculatorToProject}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 text-blue-700 dark:text-blue-300 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                      >
                        <FolderKanban className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Save to Project</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadToolPdfReport({
                            result: calcResult,
                            accountEmail: authUser?.email,
                            planName: 'Business',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap"
                      >
                        <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Export PDF</span>
                      </button>
                    </div>
                  </div>

                  {calcProjectNotice && (
                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 flex items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-300">
                      <span>{calcProjectNotice}</span>
                      <button
                        type="button"
                        onClick={() => setSubView('workspace')}
                        className="font-semibold underline whitespace-nowrap"
                      >
                        Open Smart Workspace
                      </button>
                    </div>
                  )}

                  {calcResult.warning && (
                    <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                      {calcResult.warning}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {calcResult.metrics.map((metric) => (
                      <div
                        key={metric.label}
                        className={`rounded-xl border p-3.5 ${
                          metric.highlight
                            ? 'border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50'
                        }`}
                      >
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {metric.label}
                        </p>
                        <p className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {metric.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {calcResult.enteredValues.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        Input Values
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {calcResult.enteredValues.map((item) => (
                          <div
                            key={item.label}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3 py-2"
                          >
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {item.label}
                            </p>
                            <p className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                              {item.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {calcResult.breakdown.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        Line-Item Breakdown
                      </p>
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {calcResult.breakdown.map((row) => (
                          <div
                            key={row.label}
                            className="py-2 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <span className="text-slate-700 dark:text-slate-300">
                                {row.label}
                              </span>
                              {row.note && (
                                <span className="ml-2 text-[11px] text-slate-500 dark:text-slate-400">
                                  · {row.note}
                                </span>
                              )}
                            </div>
                            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white shrink-0">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Formula &amp; Steps
                    </p>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono text-xs text-blue-700 dark:text-blue-400 overflow-x-auto">
                      {calcResult.formula}
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      {calcResult.explanationSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        /* SMART WORKSPACE & ADVANCED FINANCIAL REPORTS */
        <div className="space-y-6">
          {/* 0. Calculation Projects Bar (Create, Switch, Rename, Revisit) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <FolderKanban className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Calculation Projects ({projects.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Organize saved calculations, compare pricing options, and revisit any previous project.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowNewProjectForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>New Project</span>
                </button>
                {projects.length > 1 && (
                  <button
                    type="button"
                    disabled={workspaceSaving}
                    onClick={handleDeleteActiveProject}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete Project</span>
                  </button>
                )}
              </div>
            </div>

            {/* Project Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {projects.map((proj) => {
                const isActive = proj.id === activeProject?.id;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleSelectProject(proj.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-500/50'
                    }`}
                  >
                    <span>{proj.name}</span>
                    <span className={`ml-1.5 font-mono text-[10px] ${isActive ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                      {proj.currency}
                    </span>
                    <span className={`ml-1 text-[10px] ${isActive ? 'text-blue-100' : 'text-slate-400'}`}>
                      ({proj.savedCalculations.length})
                    </span>
                  </button>
                );
              })}
            </div>

            {showNewProjectForm && (
              <form
                onSubmit={handleCreateProject}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800"
              >
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="Enter new project name (e.g. Q2 Product Expansion)..."
                  maxLength={80}
                  required
                  className="flex-1 h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <select
                  aria-label="New project currency"
                  value={newProjectCurrency}
                  onChange={(e) =>
                    setNewProjectCurrency(e.target.value === 'USD' ? 'USD' : 'NGN')
                  }
                  className="h-9 px-2.5 text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="NGN">NGN (₦)</option>
                  <option value="USD">USD ($)</option>
                </select>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={workspaceSaving}
                    className="px-3.5 h-9 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
                  >
                    Create Project
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewProjectForm(false)}
                    className="px-3 h-9 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Project Settings, Reporting Period & Export Actions */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 flex-1">
                <div className="space-y-1">
                  <label
                    htmlFor="ws-project-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Project Name
                  </label>
                  <input
                    id="ws-project-name"
                    type="text"
                    value={activeProject?.name ?? ''}
                    onChange={(e) =>
                      setWorkspace((prev) =>
                        updateActiveProject(
                          (proj) => ({ ...proj, name: e.target.value, businessName: e.target.value || proj.businessName }),
                          prev
                        )
                      )
                    }
                    className="w-full h-10 px-3 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="ws-project-currency"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Project Currency
                  </label>
                  <select
                    id="ws-project-currency"
                    value={workspaceCurrency}
                    onChange={(e) => {
                      const nextCurrency: SupportedCurrency =
                        e.target.value === 'USD' ? 'USD' : 'NGN';
                      setWorkspace((prev) =>
                        updateActiveProject(
                          (proj) => ({ ...proj, currency: nextCurrency }),
                          prev
                        )
                      );
                    }}
                    className="w-full h-10 px-3 text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="NGN">NGN (₦)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="ws-reporting-period"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Reporting Period
                  </label>
                  <select
                    id="ws-reporting-period"
                    value={analytics.reportingPeriod}
                    onChange={(e) => {
                      const nextPeriod = e.target.value as ReportingPeriodId;
                      const meta = getReportingPeriodMeta(nextPeriod);
                      setWorkspace((prev) =>
                        updateActiveProject(
                          (proj) => ({
                            ...proj,
                            reportingPeriod: nextPeriod,
                            reportingPeriodLabel:
                              nextPeriod === 'custom'
                                ? proj.reportingPeriodLabel || 'Custom Reporting Period'
                                : meta.label,
                          }),
                          prev
                        )
                      );
                    }}
                    className="w-full h-10 px-3 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="monthly">Monthly (1 Month)</option>
                    <option value="quarterly">Quarterly (3 Months)</option>
                    <option value="annual">Annual (12 Months)</option>
                    <option value="custom">Custom Period</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="ws-fixed-overhead"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Shared Monthly Overhead ({currencySymbol})
                  </label>
                  <input
                    id="ws-fixed-overhead"
                    type="number"
                    min="0"
                    value={workspace.monthlyFixedOverhead}
                    onChange={(e) =>
                      setWorkspace((prev) =>
                        updateActiveProject(
                          (proj) => ({
                            ...proj,
                            monthlyFixedOverhead: Math.max(0, Number(e.target.value) || 0),
                          }),
                          prev
                        )
                      )
                    }
                    className="w-full h-10 px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="ws-tax-rate"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Effective Tax Rate (%)
                  </label>
                  <input
                    id="ws-tax-rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={workspace.taxRatePct}
                    onChange={(e) =>
                      setWorkspace((prev) =>
                        updateActiveProject(
                          (proj) => ({
                            ...proj,
                            taxRatePct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          }),
                          prev
                        )
                      )
                    }
                    className="w-full h-10 px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={workspaceSaving || workspaceLoading}
                  onClick={handleSaveWorkspace}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{workspaceSaving ? 'Saving...' : 'Save Workspace'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBusinessWorkspacePdfReport({
                      workspace,
                      analytics,
                      currency: workspaceCurrency,
                      accountEmail: authUser?.email,
                      projectName: activeProject?.name,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 whitespace-nowrap"
                >
                  <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export Report (PDF)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBusinessWorkspaceCsv({
                      workspace,
                      analytics,
                      currency: workspaceCurrency,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  disabled={workspaceSaving}
                  onClick={handleResetWorkspace}
                  title="Reset workspace to default template"
                  className="inline-flex items-center gap-1 px-2.5 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Project Currency sets the unit label for this project only — NGN (₦) and USD ($) values are never auto-converted or summed together.
            </p>

            {analytics.reportingPeriod === 'custom' && (
              <div className="max-w-sm space-y-1">
                <label
                  htmlFor="ws-custom-period-label"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Custom Reporting Period Label
                </label>
                <input
                  id="ws-custom-period-label"
                  type="text"
                  value={activeProject?.reportingPeriodLabel ?? ''}
                  onChange={(e) =>
                    setWorkspace((prev) =>
                      updateActiveProject(
                        (proj) => ({ ...proj, reportingPeriodLabel: e.target.value }),
                        prev
                      )
                    )
                  }
                  placeholder="e.g. Jan – Feb 2026"
                  maxLength={60}
                  className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {workspaceNotice && (
              <p
                role="status"
                className={`text-xs ${
                  workspaceNotice.tone === 'success'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {workspaceNotice.text}
              </p>
            )}
          </div>

          {/* 1. Financial Report Summary for Selected Reporting Period */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>Financial Report · {analytics.reportingPeriodLabel}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Generated from your manually entered figures and saved Numera calculations (no external bank link).
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: `Revenue (${analytics.reportingPeriodLabel})`,
                  value: money(analytics.summary.periodRevenue),
                  sub: `${(analytics.summary.totalUnitsSold * analytics.periodMultiplier).toLocaleString('en-US')} projected units`,
                },
                {
                  label: `Expenses (${analytics.reportingPeriodLabel})`,
                  value: money(analytics.summary.periodExpenses),
                  sub: `COGS ${money(analytics.summary.totalMonthlyCogs * analytics.periodMultiplier)} + Overhead ${money(analytics.summary.totalMonthlyOverhead * analytics.periodMultiplier)}`,
                },
                {
                  label: 'Gross Profit & Margin',
                  value: money(analytics.summary.periodGrossProfit),
                  sub: `${formatToolPercent(analytics.summary.grossMarginPct)} gross margin`,
                },
                {
                  label: 'Net Profit After Tax',
                  value: money(analytics.summary.periodNetProfitAfterTax),
                  sub: `${formatToolPercent(analytics.summary.netMarginPct)} net margin`,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1"
                >
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    {kpi.label}
                  </p>
                  <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {kpi.value}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {kpi.sub}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Saved Calculations in Active Project (Edit Inputs & Recalculate) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Saved Calculations in &ldquo;{activeProject?.name ?? 'Project'}&rdquo; ({savedCalculations.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Organize Business calculations inside this project, edit saved inputs, and recalculate updated results anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddProjectCalc((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Calculation to Project</span>
              </button>
            </div>

            {showAddProjectCalc && (
              <form
                onSubmit={handleAddCalculationToProject}
                className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
              >
                <select
                  aria-label="Calculator type"
                  value={addProjectCalcToolId}
                  onChange={(e) => setAddProjectCalcToolId(e.target.value as BusinessToolId)}
                  className="h-9 px-3 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                >
                  {BUSINESS_TOOL_META.map((tool) => (
                    <option key={tool.id} value={tool.id}>
                      {tool.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={addProjectCalcName}
                  onChange={(e) => setAddProjectCalcName(e.target.value)}
                  placeholder="Optional custom label (e.g. April Pricing Run)..."
                  maxLength={80}
                  className="flex-1 h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isRecalculatingSaved}
                    className="px-3.5 h-9 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap disabled:opacity-60"
                  >
                    {isRecalculatingSaved ? 'Adding...' : 'Add & Customize'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddProjectCalc(false)}
                    className="px-3 h-9 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="p-4 sm:p-5 space-y-3">
              {mixedSavedCalculations.length > 0 && (
                <div
                  role="alert"
                  className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300"
                >
                  {mixedSavedCalculations.length} saved calculation{mixedSavedCalculations.length === 1 ? '' : 's'} use a different currency than this project ({workspaceCurrency}). Cross-currency saved items are kept separate in their original currency and are never summed into project totals or auto-converted.
                </div>
              )}

              {savedCalculations.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-4">
                  No saved calculations in this project yet. Click &ldquo;Add Calculation to Project&rdquo; above or use &ldquo;Save to Project&rdquo; from any Business Calculator.
                </p>
              ) : (
                <div className="space-y-3">
                  {savedCalculations.map((item) => {
                    const isEditing = editingCalcId === item.id;
                    const toolFields = isBusinessToolId(item.toolId)
                      ? BUSINESS_FIELDS[item.toolId]
                      : null;
                    const itemCurrencyDiffers = item.currency !== workspaceCurrency;

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-4 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-white">
                                {item.name}
                              </span>
                              <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                                {item.toolId.replaceAll('_', ' ')}
                              </span>
                              <span
                                className={`px-2 py-0.5 font-mono text-[10px] font-semibold rounded ${
                                  itemCurrencyDiffers
                                    ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                                    : 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {item.currency} ({item.currency === 'NGN' ? '₦' : '$'})
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              {item.summary}
                            </p>
                            {item.note && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                                Note: {item.note}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right mr-2">
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {item.primaryMetricLabel}
                              </p>
                              <p className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                {item.primaryMetricValue}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                isEditing
                                  ? setEditingCalcId(null)
                                  : handleStartEditSavedCalc(item)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500"
                            >
                              <Edit3 className="w-3 h-3" aria-hidden="true" />
                              <span>{isEditing ? 'Close' : 'Edit Inputs'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveSavedCalc(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div className="space-y-1">
                                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                  Calculation Name
                                </label>
                                <input
                                  type="text"
                                  value={editingCalcName}
                                  onChange={(e) => setEditingCalcName(e.target.value)}
                                  className="w-full h-9 px-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                  Project Note (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={editingCalcNote}
                                  onChange={(e) => setEditingCalcNote(e.target.value)}
                                  placeholder="Add assumption or context..."
                                  className="w-full h-9 px-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                              {(toolFields
                                ? toolFields.map((f) => ({
                                    key: f.key,
                                    label:
                                      f.unit === 'currency'
                                        ? `${f.label} (${item.currency === 'NGN' ? '₦' : '$'})`
                                        : f.label,
                                  }))
                                : Object.keys(editingCalcInputs).map((k) => ({ key: k, label: k }))
                              ).map((field) => (
                                <div key={field.key} className="space-y-1">
                                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate">
                                    {field.label}
                                  </label>
                                  <input
                                    type="text"
                                    value={editingCalcInputs[field.key] ?? ''}
                                    onChange={(e) =>
                                      setEditingCalcInputs((prev) => ({
                                        ...prev,
                                        [field.key]: e.target.value,
                                      }))
                                    }
                                    className="w-full h-9 px-2.5 text-xs font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                                  />
                                </div>
                              ))}
                            </div>

                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isRecalculatingSaved}
                                onClick={() => handleRecalculateSavedCalc(item)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
                              >
                                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{isRecalculatingSaved ? 'Recalculating...' : 'Recalculate & Save'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 3. Product Performance Comparisons & Profit Margin Analysis */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Product Performance &amp; Profit Margin Analysis
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {analytics.topProfitProduct
                    ? `Top earner: ${analytics.topProfitProduct} · Lowest margin: ${analytics.lowestMarginProduct}`
                    : 'Add products to compare unit margin, markup, and monthly profit.'}
                </p>
              </div>
              <button
                type="button"
                onClick={addProduct}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Product</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Product</th>
                    <th className="py-2.5 px-3 font-medium">Unit Cost</th>
                    <th className="py-2.5 px-3 font-medium">Price</th>
                    <th className="py-2.5 px-3 font-medium">Units / mo</th>
                    <th className="py-2.5 px-3 font-medium">Overhead</th>
                    <th className="py-2.5 px-3 font-medium text-right">Margin / Markup</th>
                    <th className="py-2.5 px-3 font-medium text-right">Revenue</th>
                    <th className="py-2.5 px-4 font-medium text-right">Net Profit</th>
                    <th className="py-2.5 px-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analytics.productPerformance.map((prod) => (
                    <tr key={prod.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 px-4 min-w-[150px]">
                        <input
                          type="text"
                          aria-label={`Product name ${prod.name}`}
                          value={prod.name}
                          onChange={(e) => updateProduct(prod.id, { name: e.target.value })}
                          className="w-full px-2 py-1 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </td>
                      <td className="py-2.5 px-3 min-w-[95px]">
                        <input
                          type="number"
                          min="0"
                          aria-label={`Unit cost for ${prod.name}`}
                          value={prod.unitCost}
                          onChange={(e) =>
                            updateProduct(prod.id, {
                              unitCost: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </td>
                      <td className="py-2.5 px-3 min-w-[95px]">
                        <input
                          type="number"
                          min="0"
                          aria-label={`Selling price for ${prod.name}`}
                          value={prod.sellingPrice}
                          onChange={(e) =>
                            updateProduct(prod.id, {
                              sellingPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </td>
                      <td className="py-2.5 px-3 min-w-[85px]">
                        <input
                          type="number"
                          min="0"
                          aria-label={`Monthly units for ${prod.name}`}
                          value={prod.monthlyUnits}
                          onChange={(e) =>
                            updateProduct(prod.id, {
                              monthlyUnits: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </td>
                      <td className="py-2.5 px-3 min-w-[95px]">
                        <input
                          type="number"
                          min="0"
                          aria-label={`Overhead for ${prod.name}`}
                          value={prod.allocatedOverhead}
                          onChange={(e) =>
                            updateProduct(prod.id, {
                              allocatedOverhead: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            prod.grossMarginPct < 15
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {formatToolPercent(prod.grossMarginPct)}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          {formatToolPercent(prod.markupPct)} markup
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {money(prod.monthlyRevenue)}
                        <span className="block text-[10px] text-slate-400">
                          {formatToolPercent(prod.revenueSharePct)} share
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                        {money(prod.monthlyNetProfit)}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeProduct(prod.id)}
                          aria-label={`Remove ${prod.name}`}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. Direct Price-Option What-If Comparisons (Option A / B / C) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Price Option What-If Comparisons
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Compare candidate selling prices side-by-side (e.g., Option A, B, C). Results recalculate automatically when inputs change.
                  {analytics.bestPriceOption ? ` Highest net profit: ${analytics.bestPriceOption}.` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={addPriceOption}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Price Option</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Option</th>
                    <th className="py-2.5 px-3 font-medium">Selling Price</th>
                    <th className="py-2.5 px-3 font-medium">Unit Cost</th>
                    <th className="py-2.5 px-3 font-medium">Units</th>
                    <th className="py-2.5 px-3 font-medium">Fixed Overhead</th>
                    <th className="py-2.5 px-3 font-medium text-right">Revenue</th>
                    <th className="py-2.5 px-3 font-medium text-right">Expenses</th>
                    <th className="py-2.5 px-4 font-medium text-right">Net Profit</th>
                    <th className="py-2.5 px-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analytics.priceOptionComparisons.map((opt) => {
                    const isBest = analytics.bestPriceOption === opt.label;
                    return (
                      <tr
                        key={opt.id}
                        className={isBest ? 'bg-blue-50/40 dark:bg-blue-950/20' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'}
                      >
                        <td className="py-2.5 px-4 min-w-[125px]">
                          <input
                            type="text"
                            aria-label={`Option name ${opt.label}`}
                            value={opt.label}
                            onChange={(e) => updatePriceOption(opt.id, { label: e.target.value })}
                            className="w-full px-2 py-1 text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </td>
                        <td className="py-2.5 px-3 min-w-[100px]">
                          <input
                            type="number"
                            min="0"
                            aria-label={`Selling price for ${opt.label}`}
                            value={opt.sellingPrice}
                            onChange={(e) =>
                              updatePriceOption(opt.id, {
                                sellingPrice: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </td>
                        <td className="py-2.5 px-3 min-w-[95px]">
                          <input
                            type="number"
                            min="0"
                            aria-label={`Unit cost for ${opt.label}`}
                            value={opt.unitCost}
                            onChange={(e) =>
                              updatePriceOption(opt.id, {
                                unitCost: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </td>
                        <td className="py-2.5 px-3 min-w-[80px]">
                          <input
                            type="number"
                            min="0"
                            aria-label={`Expected units for ${opt.label}`}
                            value={opt.expectedUnits}
                            onChange={(e) =>
                              updatePriceOption(opt.id, {
                                expectedUnits: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </td>
                        <td className="py-2.5 px-3 min-w-[100px]">
                          <input
                            type="number"
                            min="0"
                            aria-label={`Fixed overhead for ${opt.label}`}
                            value={opt.fixedOverhead}
                            onChange={(e) =>
                              updatePriceOption(opt.id, {
                                fixedOverhead: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {money(opt.revenue)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {money(opt.totalExpenses)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                          {money(opt.netProfitAfterTax)}
                          <span className="block text-[10px] font-normal text-slate-400">
                            {formatToolPercent(opt.netMarginPct)} margin
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => removePriceOption(opt.id)}
                            aria-label={`Remove ${opt.label}`}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5. Portfolio What-If Scenario Comparisons */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  What-If Scenario Comparisons
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Test price, unit cost, sales volume, and overhead adjustments against your baseline.
                </p>
              </div>
              <button
                type="button"
                onClick={addScenario}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Scenario</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {workspace.scenarios.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {workspace.scenarios.map((scen) => (
                    <div
                      key={scen.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          aria-label={`Scenario name ${scen.name}`}
                          value={scen.name}
                          onChange={(e) => updateScenario(scen.id, { name: e.target.value })}
                          className="flex-1 px-2.5 py-1 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => removeScenario(scen.id)}
                          aria-label={`Remove ${scen.name}`}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        <label className="space-y-1">
                          <span className="text-slate-500 dark:text-slate-400">Price %</span>
                          <input
                            type="number"
                            value={scen.priceChangePct}
                            onChange={(e) =>
                              updateScenario(scen.id, {
                                priceChangePct: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-500 dark:text-slate-400">Cost %</span>
                          <input
                            type="number"
                            value={scen.costChangePct}
                            onChange={(e) =>
                              updateScenario(scen.id, {
                                costChangePct: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-500 dark:text-slate-400">Volume %</span>
                          <input
                            type="number"
                            value={scen.volumeChangePct}
                            onChange={(e) =>
                              updateScenario(scen.id, {
                                volumeChangePct: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-500 dark:text-slate-400">Overhead %</span>
                          <input
                            type="number"
                            value={scen.overheadChangePct}
                            onChange={(e) =>
                              updateScenario(scen.id, {
                                overheadChangePct: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-3 font-medium">Scenario</th>
                      <th className="py-2.5 px-3 font-medium text-right">Monthly Revenue</th>
                      <th className="py-2.5 px-3 font-medium text-right">Total Expenses</th>
                      <th className="py-2.5 px-3 font-medium text-right">Net Profit After Tax</th>
                      <th className="py-2.5 px-3 font-medium text-right">Net Margin</th>
                      <th className="py-2.5 px-3 font-medium text-right">Break-Even Rev</th>
                      <th className="py-2.5 px-3 font-medium text-right">Profit Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {analytics.scenarioComparisons.map((scen) => (
                      <tr
                        key={scen.id}
                        className={scen.isBaseline ? 'bg-slate-50/70 dark:bg-slate-800/30 font-medium' : ''}
                      >
                        <td className="py-2.5 px-3 text-slate-900 dark:text-white whitespace-nowrap">
                          {scen.name}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {money(scen.monthlyRevenue)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {money(scen.monthlyExpenses)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                          {money(scen.netProfitAfterTax)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatToolPercent(scen.netMarginPct)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {scen.breakEvenRevenue !== null ? money(scen.breakEvenRevenue) : '—'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            scen.isBaseline
                              ? 'text-slate-400'
                              : scen.profitDelta >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {scen.isBaseline
                            ? 'Baseline'
                            : `${scen.profitDelta >= 0 ? '+' : ''}${money(scen.profitDelta)} (${scen.profitDeltaPct >= 0 ? '+' : ''}${scen.profitDeltaPct.toFixed(1)}%)`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
