import React, { useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import {
  LayoutDashboard,
  FilePlus2,
  Files,
  BookOpen,
  PlusCircle,
  Save,
  Trash2,
  CheckCircle2,
  Printer,
  Building2,
  User,
  Users,
  Calendar,
  GraduationCap,
  Clock,
  BookMarked,
  Target,
  Brain,
  Lightbulb,
  FileText,
  Presentation,
  Search,
  Copy,
  ExternalLink,
  Sparkles,
  TrendingUp,
  Award,
  ArrowRight,
  X,
  ChevronRight,
  Info,
  AlertCircle,
  Hash,
} from "lucide-react";
import logoImage from "./logo.png";

/* ─────────────────────────────────────────────
   CONSTANTS & HELPERS
   ───────────────────────────────────────────── */
const STORAGE_KEYS = {
  plans: "plano-aula:planos:v2",
  draft: "plano-aula:rascunho:v2",
};

const createId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const createDisciplinaVazia = () => ({
  id: createId(),
  disciplina: "",
  conteudo: "",
  unidadeTematica: "",
  objetoConhecimento: "",
  habilidade: "",
  situacaoEnsino: "",
});

const createFormInicial = () => ({
  instituicao: "",
  professora: "",
  turma: "",
  data: "",
  etapaEnsino: "",
  qtdAulas: 1,
  disciplinas: [createDisciplinaVazia()],
});

const normalizarTexto = (value) => String(value ?? "").trim();

const formatarData = (value) => {
  if (!value) return "-";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [ano, mes, dia] = value.split("-");
    return `${dia}/${mes}/${ano}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("pt-BR");
};

const formatarDataHora = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const parseJSONSeguro = (raw, fallback) => {
  try {
    return JSON.parse(raw);
  } catch (_error) {
    return fallback;
  }
};

const sanitizeFileName = (value) =>
  normalizarTexto(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "Turma";

const normalizeFormData = (raw = {}) => {
  const disciplinasRaw =
    Array.isArray(raw.disciplinas) && raw.disciplinas.length > 0
      ? raw.disciplinas
      : [createDisciplinaVazia()];

  const qtdAulas = Number(raw.qtdAulas);

  return {
    instituicao: String(raw.instituicao ?? ""),
    professora: String(raw.professora ?? ""),
    turma: String(raw.turma ?? ""),
    data: String(raw.data ?? ""),
    etapaEnsino: String(raw.etapaEnsino ?? ""),
    qtdAulas: Number.isFinite(qtdAulas) && qtdAulas > 0 ? qtdAulas : 1,
    disciplinas: disciplinasRaw.map((disciplina) => ({
      id: disciplina?.id ?? createId(),
      disciplina: String(disciplina?.disciplina ?? ""),
      conteudo: String(disciplina?.conteudo ?? ""),
      unidadeTematica: String(disciplina?.unidadeTematica ?? ""),
      objetoConhecimento: String(disciplina?.objetoConhecimento ?? ""),
      habilidade: String(disciplina?.habilidade ?? ""),
      situacaoEnsino: String(disciplina?.situacaoEnsino ?? ""),
    })),
  };
};

const temConteudoParaImpressao = (formData) => {
  if (normalizarTexto(formData.professora) || normalizarTexto(formData.turma)) {
    return true;
  }
  return formData.disciplinas.some((disciplina) =>
    [
      disciplina.disciplina,
      disciplina.unidadeTematica,
      disciplina.objetoConhecimento,
      disciplina.habilidade,
      disciplina.conteudo,
      disciplina.situacaoEnsino,
    ].some((campo) => normalizarTexto(campo))
  );
};

const valorImpressao = (value) => normalizarTexto(value) || "Não informado";

/* ─────────────────────────────────────────────
   STAT CARD GRADIENTS
   ───────────────────────────────────────────── */
const statGradients = [
  {
    bg: "linear-gradient(135deg, hsl(230, 72%, 56%), hsl(250, 72%, 48%))",
    shadow: "0 8px 32px hsla(230, 72%, 56%, 0.3)",
    icon: FileText,
  },
  {
    bg: "linear-gradient(135deg, hsl(280, 65%, 55%), hsl(300, 65%, 50%))",
    shadow: "0 8px 32px hsla(280, 65%, 55%, 0.3)",
    icon: BookOpen,
  },
  {
    bg: "linear-gradient(135deg, hsl(152, 60%, 44%), hsl(160, 60%, 38%))",
    shadow: "0 8px 32px hsla(152, 60%, 44%, 0.3)",
    icon: Award,
  },
  {
    bg: "linear-gradient(135deg, hsl(30, 80%, 55%), hsl(20, 80%, 50%))",
    shadow: "0 8px 32px hsla(30, 80%, 55%, 0.3)",
    icon: Clock,
  },
];

/* ═══════════════════════════════════════════════
   MAIN APPLICATION COMPONENT
   ═══════════════════════════════════════════════ */
export default function PlanoAulasApp() {
  const [activeTab, setActiveTab] = useState("novo-plano");
  const [formData, setFormData] = useState(() => createFormInicial());
  const [savedPlans, setSavedPlans] = useState([]);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [alerta, setAlerta] = useState(null);
  const [historyQuery, setHistoryQuery] = useState("");

  const menuItems = useMemo(
    () => [
      {
        id: "dashboard",
        label: "Dashboard",
        shortLabel: "Dashboard",
        icon: LayoutDashboard,
      },
      {
        id: "novo-plano",
        label: "Novo Plano de Aula",
        shortLabel: "Novo Plano",
        icon: FilePlus2,
      },
      {
        id: "meus-planos",
        label: "Histórico de Planos",
        shortLabel: "Histórico",
        icon: Files,
      },
    ],
    []
  );

  const orderedPlans = useMemo(
    () =>
      [...savedPlans].sort((a, b) => {
        const dateA = new Date(a.updatedAt ?? a.createdAt ?? 0).getTime();
        const dateB = new Date(b.updatedAt ?? b.createdAt ?? 0).getTime();
        return dateB - dateA;
      }),
    [savedPlans]
  );

  const dashboardStats = useMemo(
    () => ({
      total: savedPlans.length,
      totalDisciplinas: savedPlans.reduce(
        (total, plan) => total + (plan.disciplinas?.length ?? 0),
        0
      ),
      multidisciplinar: savedPlans.filter(
        (plan) => (plan.disciplinas?.length ?? 0) > 1
      ).length,
      ultimaAtualizacao: orderedPlans[0]?.updatedAt ?? orderedPlans[0]?.createdAt,
    }),
    [orderedPlans, savedPlans]
  );

  const recentPlans = useMemo(() => orderedPlans.slice(0, 5), [orderedPlans]);

  const filteredPlans = useMemo(() => {
    const query = normalizarTexto(historyQuery).toLowerCase();
    if (!query) return orderedPlans;

    return orderedPlans.filter((plan) => {
      const searchable = [
        plan.turma,
        plan.professora,
        plan.instituicao,
        plan.etapaEnsino,
        plan.data,
      ]
        .map((value) => normalizarTexto(value).toLowerCase())
        .join(" ");

      return searchable.includes(query);
    });
  }, [historyQuery, orderedPlans]);

  const notificar = (tipo, mensagem) => {
    setAlerta({ tipo, mensagem });
  };

  /* ─── Effects ─────────────────── */
  useEffect(() => {
    const timer = setTimeout(() => setSaveSuccess(false), 3000);
    return () => clearTimeout(timer);
  }, [saveSuccess]);

  useEffect(() => {
    if (!alerta) return undefined;
    const timer = setTimeout(() => setAlerta(null), 4500);
    return () => clearTimeout(timer);
  }, [alerta]);

  useEffect(() => {
    const savedPlansRaw = localStorage.getItem(STORAGE_KEYS.plans);
    const draftRaw = localStorage.getItem(STORAGE_KEYS.draft);
    const parsedPlans = savedPlansRaw ? parseJSONSeguro(savedPlansRaw, []) : [];
    const parsedDraft = draftRaw ? parseJSONSeguro(draftRaw, null) : null;
    if (Array.isArray(parsedPlans)) setSavedPlans(parsedPlans);
    if (parsedDraft && typeof parsedDraft === "object") setFormData(normalizeFormData(parsedDraft));
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    localStorage.setItem(STORAGE_KEYS.plans, JSON.stringify(savedPlans));
  }, [savedPlans, storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(formData));
  }, [formData, storageReady]);

  /* ─── Handlers ────────────────── */
  const handleTabChange = (tabId) => setActiveTab(tabId);

  const handleInputChange = (field, value) => {
    if (field === "qtdAulas") {
      const numericValue = Number(value);
      setFormData((prev) => ({
        ...prev,
        qtdAulas: Number.isFinite(numericValue) && numericValue > 0 ? numericValue : 1,
      }));
      return;
    }
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleDisciplinaChange = (id, field, value) => {
    setFormData((prev) => ({
      ...prev,
      disciplinas: prev.disciplinas.map((disciplina) =>
        disciplina.id === id ? { ...disciplina, [field]: value } : disciplina
      ),
    }));
  };

  const adicionarDisciplina = () => {
    setFormData((prev) => ({
      ...prev,
      disciplinas: [...prev.disciplinas, createDisciplinaVazia()],
    }));
  };

  const removerDisciplina = (id) => {
    if (formData.disciplinas.length <= 1) {
      notificar("info", "O plano precisa ter ao menos uma disciplina.");
      return;
    }
    setFormData((prev) => ({
      ...prev,
      disciplinas: prev.disciplinas.filter((disciplina) => disciplina.id !== id),
    }));
  };

  const limparFormulario = () => {
    setFormData(createFormInicial());
    setEditingPlanId(null);
    setSaveSuccess(false);
    notificar("info", "Formulário limpo. Você pode começar um novo plano.");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const agora = new Date().toISOString();
    const planId = editingPlanId ?? createId();
    const normalized = normalizeFormData(formData);

    setSavedPlans((prev) => {
      const existing = prev.find((plan) => plan.id === planId);
      const planToPersist = {
        ...normalized,
        id: planId,
        createdAt: existing?.createdAt ?? agora,
        updatedAt: agora,
      };
      if (existing) {
        return prev.map((plan) => (plan.id === planId ? planToPersist : plan));
      }
      return [planToPersist, ...prev];
    });

    setEditingPlanId(planId);
    setSaveSuccess(true);
    notificar(
      "success",
      editingPlanId ? "Plano atualizado com sucesso!" : "Plano salvo com sucesso!"
    );
  };

  const carregarPlano = (plan) => {
    setFormData(normalizeFormData(plan));
    setEditingPlanId(plan.id);
    setActiveTab("novo-plano");
    notificar("info", "Plano carregado para edição.");
  };

  const duplicarPlano = (plan) => {
    const agora = new Date().toISOString();
    const copy = {
      ...normalizeFormData(plan),
      id: createId(),
      turma: normalizarTexto(plan.turma) ? `${plan.turma} (Cópia)` : "Turma (Cópia)",
      createdAt: agora,
      updatedAt: agora,
      disciplinas: normalizeFormData(plan).disciplinas.map((disciplina) => ({
        ...disciplina,
        id: createId(),
      })),
    };
    setSavedPlans((prev) => [copy, ...prev]);
    notificar("success", "Plano duplicado com sucesso!");
  };

  const excluirPlano = (planId) => {
    const hasConfirmed = window.confirm(
      "Deseja realmente excluir este plano? Essa ação não pode ser desfeita."
    );
    if (!hasConfirmed) return;
    setSavedPlans((prev) => prev.filter((plan) => plan.id !== planId));
    if (editingPlanId === planId) setEditingPlanId(null);
    notificar("success", "Plano removido com sucesso.");
  };

  const componentRef = useRef(null);
  const printFn = useReactToPrint({
    contentRef: componentRef,
    documentTitle: () => {
      const turma = sanitizeFileName(formData.turma || "Turma");
      const data = formData.data || new Date().toISOString().slice(0, 10);
      return `Plano_de_Aula_${turma}_${data}`;
    },
    pageStyle: `
      @page {
        size: A4 portrait;
        margin: 0;
      }

      * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0 !important;
        padding: 0 !important;
      }

      body {
        font-family: "Times New Roman", serif;
        color: #111111;
        font-size: 12pt;
        line-height: 1.45;
      }

      .print-doc {
        width: 210mm;
        min-height: 297mm;
        padding: 0 14mm 14mm;
        display: flex;
        flex-direction: column;
      }

      .print-header {
        margin: 0 -14mm 8mm;
        overflow: hidden;
      }

      .print-logo {
        width: 100%;
        height: 34mm;
        object-fit: contain;
        object-position: center;
        display: block;
        margin: 0;
        background: #ffffff;
      }

      .print-identification {
        padding: 4mm 14mm 2mm;
        text-align: center;
      }

      .print-ident-school {
        margin: 0 0 4.5mm;
        font-size: 15pt;
        font-weight: 700;
        text-transform: uppercase;
      }

      .print-ident-row {
        display: grid;
        gap: 6mm;
      }

      .print-ident-row-2 {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        margin-bottom: 2.8mm;
      }

      .print-ident-row-3 {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }

      .print-ident-item {
        margin: 0;
        font-size: 11.5pt;
        font-weight: 700;
        text-transform: uppercase;
      }

      .print-ident-value {
        font-weight: 400;
        text-transform: none;
      }

      .print-title {
        margin: 0 0 5mm;
        text-align: center;
        font-size: 15pt;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0;
      }

      .print-divider {
        border: 0;
        border-top: 1px solid #111111;
        margin: 0 0 5mm;
      }

      .print-section-title {
        margin: 0 0 2mm;
        font-size: 12pt;
        font-weight: 700;
        text-transform: uppercase;
      }

      .print-main {
        flex: 1;
      }

      .print-info-list {
        margin: 0 0 7mm;
        padding: 0;
        list-style: none;
      }

      .print-info-item {
        margin: 0 0 2mm;
      }

      .print-info-label {
        font-weight: 700;
      }

      .print-meta-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 6mm;
      }

      .print-field {
        border: 1px solid #111111;
        padding: 2mm 3mm;
        vertical-align: top;
      }

      .print-field-label {
        margin: 0 0 1mm;
        font-size: 9pt;
        letter-spacing: 0.02em;
        text-transform: uppercase;
        font-weight: 700;
      }

      .print-field-value {
        margin: 0;
        font-size: 11pt;
      }

      .print-disciplina {
        margin-bottom: 7mm;
        page-break-inside: avoid;
        break-inside: avoid;
      }

      .print-page-break {
        break-before: auto;
        page-break-before: auto;
      }

      .print-disciplina-header {
        margin-bottom: 1.5mm;
      }

      .print-pill {
        display: none;
      }

      .print-disciplina-title {
        margin: 0;
        font-size: 12pt;
        font-weight: 700;
      }

      .print-block {
        border: none;
        padding: 0;
        margin: 0 0 2mm;
      }

      .print-block-title {
        margin: 0;
        font-size: 11pt;
        font-weight: 700;
        display: inline;
      }

      .print-block-content {
        margin: 0 0 0 1mm;
        display: inline;
        white-space: pre-line;
        font-size: 12pt;
      }

      .print-footer {
        margin-top: auto;
        padding-top: 8mm;
      }
    `,
    onPrintError: (_location, error) => {
      notificar("error", `Falha ao abrir impressão: ${error.message}`);
    },
  });

  const handlePrint = () => {
    if (!temConteudoParaImpressao(formData)) {
      notificar("info", "Preencha os campos do plano antes de gerar o PDF.");
      return;
    }
    printFn();
  };

  /* ═══════════════════════════════════════════════
     RENDER: DASHBOARD
     ═══════════════════════════════════════════════ */
  const renderDashboard = () => {
    const statData = [
      { label: "Total de Planos", value: dashboardStats.total },
      { label: "Total de Disciplinas", value: dashboardStats.totalDisciplinas },
      { label: "Multidisciplinares", value: dashboardStats.multidisciplinar },
      { label: "Última Atualização", value: formatarDataHora(dashboardStats.ultimaAtualizacao), isDate: true },
    ];

    return (
      <div className="space-y-8 animate-fade-in-up">
        {/* Page Header */}
        <div className="glass-card-static rounded-2xl p-6 md:p-8">
          <div className="flex items-center gap-4">
            <div className="section-icon" style={{ background: "linear-gradient(135deg, hsl(230, 72%, 56%), hsl(250, 72%, 48%))" }}>
              <LayoutDashboard size={20} color="white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold" style={{ color: "hsl(230, 20%, 20%)" }}>
                Dashboard
              </h2>
              <p className="text-sm mt-0.5" style={{ color: "hsl(230, 15%, 55%)" }}>
                Painel consolidado com os dados dos seus planos de aula.
              </p>
            </div>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statData.map((stat, i) => {
            const Icon = statGradients[i].icon;
            return (
              <div
                key={stat.label}
                className={`stat-card animate-fade-in-up animate-delay-${i + 1}`}
                style={{
                  background: statGradients[i].bg,
                  boxShadow: statGradients[i].shadow,
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <Icon size={22} color="rgba(255,255,255,0.7)" />
                  <TrendingUp size={16} color="rgba(255,255,255,0.4)" />
                </div>
                <p className="text-[0.7rem] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.7)" }}>
                  {stat.label}
                </p>
                <p className={`font-bold mt-1 text-white ${stat.isDate ? "text-base" : "text-3xl"}`}>
                  {stat.value}
                </p>
              </div>
            );
          })}
        </div>

        {/* Recent Plans */}
        <div className="glass-card-static rounded-2xl p-6 md:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: "hsl(230, 20%, 20%)" }}>
              <Sparkles size={18} style={{ color: "hsl(230, 72%, 56%)" }} />
              Últimos Planos
            </h3>
            <button
              onClick={() => handleTabChange("meus-planos")}
              className="btn btn-outline text-sm py-2.5 px-5"
            >
              Ver histórico
              <ChevronRight size={16} />
            </button>
          </div>

          {recentPlans.length === 0 ? (
            <div className="text-center py-12 animate-fade-in" style={{ borderRadius: 20, border: "2px dashed hsl(230, 15%, 88%)", background: "hsla(230, 25%, 97%, 0.5)" }}>
              <FilePlus2 size={48} style={{ color: "hsl(230, 15%, 75%)", margin: "0 auto 16px" }} />
              <p className="font-medium mb-4" style={{ color: "hsl(230, 15%, 50%)" }}>
                Nenhum plano salvo ainda.
              </p>
              <button onClick={() => handleTabChange("novo-plano")} className="btn btn-primary text-sm">
                <PlusCircle size={18} />
                Criar o primeiro plano
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto" style={{ borderRadius: 16 }}>
                <table className="w-full min-w-[700px]" style={{ fontSize: "0.88rem" }}>
                  <thead>
                    <tr style={{ borderBottom: "1.5px solid hsl(230, 15%, 91%)" }}>
                      {["Turma", "Professora", "Instituição", "Data", "Etapa", "Atualizado", ""].map((h) => (
                        <th key={h} className="text-left py-3 pr-4 font-semibold" style={{ color: "hsl(230, 15%, 50%)", fontSize: "0.78rem", letterSpacing: "0.04em", textTransform: "uppercase" }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {recentPlans.map((plan) => (
                      <tr key={plan.id} style={{ borderBottom: "1px solid hsl(230, 15%, 94%)" }}>
                        <td className="py-3.5 pr-4 font-semibold" style={{ color: "hsl(230, 20%, 20%)" }}>
                          {valorImpressao(plan.turma)}
                        </td>
                        <td className="py-3.5 pr-4" style={{ color: "hsl(230, 15%, 40%)" }}>
                          {valorImpressao(plan.professora)}
                        </td>
                        <td className="py-3.5 pr-4" style={{ color: "hsl(230, 15%, 40%)" }}>
                          {valorImpressao(plan.instituicao)}
                        </td>
                        <td className="py-3.5 pr-4" style={{ color: "hsl(230, 15%, 40%)" }}>
                          {formatarData(plan.data)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="badge badge-primary">{valorImpressao(plan.etapaEnsino)}</span>
                        </td>
                        <td className="py-3.5 pr-4" style={{ color: "hsl(230, 15%, 50%)", fontSize: "0.82rem" }}>
                          {formatarDataHora(plan.updatedAt)}
                        </td>
                        <td className="py-3.5">
                          <button onClick={() => carregarPlano(plan)} className="btn btn-primary text-xs py-2 px-4">
                            Abrir
                            <ArrowRight size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {recentPlans.map((plan) => (
                  <div key={plan.id} className="glass-card rounded-2xl p-5 flex justify-between items-center gap-3">
                    <div className="min-w-0">
                      <p className="font-bold truncate" style={{ color: "hsl(230, 20%, 20%)" }}>
                        {valorImpressao(plan.turma)}
                      </p>
                      <p className="text-xs mt-1" style={{ color: "hsl(230, 15%, 55%)" }}>
                        {formatarData(plan.data)} · {valorImpressao(plan.professora)}
                      </p>
                    </div>
                    <button onClick={() => carregarPlano(plan)} className="btn btn-primary text-xs py-2 px-4 shrink-0">
                      Abrir
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Quick Actions – Desktop only */}
        <div className="hidden md:block glass-card-static rounded-2xl p-6 md:p-8">
          <h3 className="text-lg font-bold mb-5 flex items-center gap-2" style={{ color: "hsl(230, 20%, 20%)" }}>
            <Sparkles size={18} style={{ color: "hsl(230, 72%, 56%)" }} />
            Ações Rápidas
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button onClick={() => handleTabChange("novo-plano")} className="btn btn-primary py-5 text-base">
              <PlusCircle size={22} />
              Criar novo plano
            </button>
            <button onClick={() => handleTabChange("meus-planos")} className="btn btn-outline py-5 text-base">
              <Files size={22} />
              Abrir histórico
            </button>
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════════════════════════════════
     RENDER: NOVO PLANO (FORM)
     ═══════════════════════════════════════════════ */
  const renderNovoPlano = () => (
    <form onSubmit={handleSubmit} className="space-y-8 pb-16 md:pb-8 animate-fade-in-up">
      {/* Page Header */}
      <div className="glass-card-static rounded-2xl p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="section-icon"
              style={{
                background: editingPlanId
                  ? "linear-gradient(135deg, hsl(30, 80%, 55%), hsl(20, 80%, 50%))"
                  : "linear-gradient(135deg, hsl(152, 60%, 44%), hsl(160, 60%, 38%))",
              }}
            >
              {editingPlanId ? <FileText size={20} color="white" /> : <FilePlus2 size={20} color="white" />}
            </div>
            <div>
              <h2 className="text-2xl font-bold" style={{ color: "hsl(230, 20%, 20%)" }}>
                {editingPlanId ? "Editar Plano de Aula" : "Novo Plano de Aula"}
              </h2>
              <p className="text-sm mt-0.5" style={{ color: "hsl(230, 15%, 55%)" }}>
                Preencha os dados para gerar e imprimir seu plano.
              </p>
            </div>
          </div>
          {saveSuccess && (
            <div className="inline-flex items-center gap-2 animate-slide-down" style={{
              background: "hsla(152, 60%, 96%, 0.95)",
              border: "1px solid hsl(152, 60%, 82%)",
              color: "hsl(152, 60%, 30%)",
              borderRadius: 12,
              padding: "10px 16px",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}>
              <CheckCircle2 size={18} />
              Plano salvo!
            </div>
          )}
        </div>
      </div>

      {/* ── Section: Cabeçalho da Unidade ── */}
      <div className="glass-card-static rounded-2xl p-6 md:p-8">
        <div className="section-header">
          <div className="section-icon" style={{ background: "linear-gradient(135deg, hsl(230, 72%, 56%), hsl(250, 72%, 48%))" }}>
            <BookOpen size={20} color="white" />
          </div>
          <div>
            <h3 className="text-lg font-bold" style={{ color: "hsl(230, 20%, 20%)" }}>
              Cabeçalho da Unidade
            </h3>
            <p className="text-xs" style={{ color: "hsl(230, 15%, 55%)" }}>
              Informações gerais do plano de aula
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Instituição */}
          <div className="lg:col-span-3">
            <label className="form-label">
              <Building2 /> Nome da Instituição
            </label>
            <input
              type="text"
              value={formData.instituicao}
              onChange={(e) => handleInputChange("instituicao", e.target.value)}
              className="form-input"
              placeholder="Ex: Escola Municipal Eliel Peixoto"
            />
          </div>

          {/* Professora */}
          <div>
            <label className="form-label">
              <User /> Professora <span style={{ color: "hsl(0, 70%, 55%)", marginLeft: 2 }}>*</span>
            </label>
            <input
              type="text"
              required
              value={formData.professora}
              onChange={(e) => handleInputChange("professora", e.target.value)}
              className="form-input"
              placeholder="Nome do(a) docente"
            />
          </div>

          {/* Turma */}
          <div>
            <label className="form-label">
              <Users /> Turma <span style={{ color: "hsl(0, 70%, 55%)", marginLeft: 2 }}>*</span>
            </label>
            <input
              type="text"
              required
              value={formData.turma}
              onChange={(e) => handleInputChange("turma", e.target.value)}
              className="form-input"
              placeholder="Ex: 6º Ano A"
            />
          </div>

          {/* Data */}
          <div>
            <label className="form-label">
              <Calendar /> Data <span style={{ color: "hsl(0, 70%, 55%)", marginLeft: 2 }}>*</span>
            </label>
            <input
              type="date"
              required
              value={formData.data}
              onChange={(e) => handleInputChange("data", e.target.value)}
              className="form-input"
            />
          </div>

          {/* Etapa de Ensino */}
          <div className="md:col-span-2">
            <label className="form-label">
              <GraduationCap /> Etapa de Ensino
            </label>
            <select
              value={formData.etapaEnsino}
              onChange={(e) => handleInputChange("etapaEnsino", e.target.value)}
              className="form-input form-select"
            >
              <option value="">Selecione a etapa...</option>
              <option value="Educação Infantil">Educação Infantil</option>
              <option value="Ensino Fundamental I">Ensino Fundamental Anos Iniciais</option>
              <option value="Ensino Fundamental II">Ensino Fundamental Anos Finais</option>
              <option value="Ensino Médio">Ensino Médio</option>
            </select>
          </div>

          {/* Qtd. Aulas */}
          <div>
            <label className="form-label">
              <Hash /> Qtd. Aulas
            </label>
            <input
              type="number"
              min="1"
              value={formData.qtdAulas}
              onChange={(e) => handleInputChange("qtdAulas", e.target.value)}
              className="form-input"
              style={{ textAlign: "center" }}
            />
          </div>
        </div>
      </div>

      {/* ── Disciplinas ── */}
      <div className="space-y-6">
        {formData.disciplinas.map((disciplina, index) => (
          <div key={disciplina.id} className={`glass-card-static rounded-2xl p-6 md:p-8 animate-fade-in-up animate-delay-${Math.min(index + 1, 4)}`}>
            {/* Discipline Header */}
            <div className="section-header">
              <div className="flex items-center gap-3 flex-1">
                <span className="discipline-number">{index + 1}</span>
                <div>
                  <h3 className="text-lg font-bold" style={{ color: "hsl(230, 20%, 20%)" }}>
                    Disciplina
                  </h3>
                  <p className="text-xs" style={{ color: "hsl(230, 15%, 55%)" }}>
                    Conteúdo pedagógico e metodologia
                  </p>
                </div>
              </div>
              {formData.disciplinas.length > 1 && (
                <button
                  type="button"
                  onClick={() => removerDisciplina(disciplina.id)}
                  title="Remover Disciplina"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    border: "1px solid hsl(0, 70%, 90%)",
                    background: "hsl(0, 82%, 97%)",
                    color: "hsl(0, 70%, 55%)",
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                  }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Disciplina */}
              <div className="md:col-span-2">
                <label className="form-label">
                  <BookMarked /> Disciplina
                </label>
                <input
                  type="text"
                  value={disciplina.disciplina}
                  onChange={(e) => handleDisciplinaChange(disciplina.id, "disciplina", e.target.value)}
                  className="form-input"
                  placeholder="Ex: Língua Portuguesa, Matemática..."
                />
              </div>

              {/* Unidade Temática */}
              <div className="md:col-span-2">
                <label className="form-label">
                  <Target /> Unidade Temática
                </label>
                <input
                  type="text"
                  value={disciplina.unidadeTematica}
                  onChange={(e) => handleDisciplinaChange(disciplina.id, "unidadeTematica", e.target.value)}
                  className="form-input"
                  placeholder="Tema central da aula"
                />
              </div>

              {/* Objeto de Conhecimento */}
              <div>
                <label className="form-label">
                  <Brain /> Objeto de Conhecimento
                </label>
                <textarea
                  rows="3"
                  value={disciplina.objetoConhecimento}
                  onChange={(e) => handleDisciplinaChange(disciplina.id, "objetoConhecimento", e.target.value)}
                  className="form-input form-textarea"
                  placeholder="O que será ensinado..."
                />
              </div>

              {/* Habilidade BNCC */}
              <div>
                <label className="form-label">
                  <Lightbulb /> Habilidade (BNCC)
                </label>
                <textarea
                  rows="3"
                  value={disciplina.habilidade}
                  onChange={(e) => handleDisciplinaChange(disciplina.id, "habilidade", e.target.value)}
                  className="form-input form-textarea"
                  placeholder="Ex: EF06LP01..."
                />
              </div>

              {/* Conteúdo / Desenvolvimento */}
              <div className="md:col-span-2">
                <label className="form-label">
                  <FileText /> Conteúdo / Desenvolvimento
                </label>
                <textarea
                  rows="4"
                  value={disciplina.conteudo}
                  onChange={(e) => handleDisciplinaChange(disciplina.id, "conteudo", e.target.value)}
                  className="form-input form-textarea"
                  placeholder="Detalhamento do conteúdo abordado..."
                />
              </div>

              {/* Situação de Ensino */}
              <div className="md:col-span-2">
                <label className="form-label">
                  <Presentation /> Situação de Ensino (Metodologia)
                </label>
                <textarea
                  rows="4"
                  value={disciplina.situacaoEnsino}
                  onChange={(e) => handleDisciplinaChange(disciplina.id, "situacaoEnsino", e.target.value)}
                  className="form-input form-textarea"
                  placeholder="Como a aula será conduzida..."
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Action Buttons ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button type="button" onClick={adicionarDisciplina} className="btn btn-outline py-4">
          <PlusCircle size={20} style={{ color: "hsl(230, 72%, 56%)" }} />
          Adicionar Disciplina
        </button>
        <button type="button" onClick={limparFormulario} className="btn btn-outline py-4">
          <Trash2 size={18} />
          Limpar Formulário
        </button>
        <button type="submit" className="btn btn-primary py-4">
          <Save size={20} />
          {editingPlanId ? "Atualizar Plano" : "Salvar Plano"}
        </button>
        <button type="button" onClick={handlePrint} className="btn btn-dark py-4">
          <Printer size={20} />
          Gerar PDF
        </button>
      </div>
    </form>
  );

  /* ═══════════════════════════════════════════════
     RENDER: HISTÓRICO DE PLANOS
     ═══════════════════════════════════════════════ */
  const renderMeusPlanos = () => (
    <div className="space-y-8 animate-fade-in-up">
      {/* Page Header + Search */}
      <div className="glass-card-static rounded-2xl p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="section-icon" style={{ background: "linear-gradient(135deg, hsl(280, 65%, 55%), hsl(300, 65%, 50%))" }}>
              <Files size={20} color="white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold" style={{ color: "hsl(230, 20%, 20%)" }}>
                Histórico de Planos
              </h2>
              <p className="text-sm mt-0.5" style={{ color: "hsl(230, 15%, 55%)" }}>
                Visualize, pesquise e gerencie os planos salvos.
              </p>
            </div>
          </div>
          <span className="badge badge-slate">
            {filteredPlans.length} resultado(s)
          </span>
        </div>

        {/* Search */}
        <div>
          <label className="form-label">
            <Search /> Buscar plano
          </label>
          <input
            type="text"
            value={historyQuery}
            onChange={(e) => setHistoryQuery(e.target.value)}
            placeholder="Turma, professora, instituição, etapa..."
            className="form-input"
          />
        </div>
      </div>

      {/* Plans List */}
      {filteredPlans.length === 0 ? (
        <div className="text-center py-16 animate-fade-in" style={{ borderRadius: 20, border: "2px dashed hsl(230, 15%, 88%)", background: "hsla(230, 25%, 97%, 0.5)" }}>
          <Files size={48} style={{ color: "hsl(230, 15%, 75%)", margin: "0 auto 16px" }} />
          <p className="font-medium mb-1 text-base" style={{ color: "hsl(230, 15%, 40%)" }}>
            {savedPlans.length === 0 ? "Nenhum plano salvo ainda." : "Nenhum plano encontrado."}
          </p>
          <p className="text-sm mb-6" style={{ color: "hsl(230, 15%, 60%)" }}>
            {savedPlans.length === 0
              ? "Comece criando seu primeiro plano de aula."
              : "Tente ajustar os termos de busca."}
          </p>
          <button onClick={() => handleTabChange("novo-plano")} className="btn btn-primary text-sm">
            <PlusCircle size={18} />
            {savedPlans.length === 0 ? "Criar o primeiro plano" : "Criar novo plano"}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredPlans.map((plan, i) => (
            <article
              key={plan.id}
              className={`glass-card rounded-2xl p-6 md:p-7 animate-fade-in-up animate-delay-${Math.min(i + 1, 4)}`}
            >
              {/* Card Header */}
              <div className="flex justify-between items-start gap-4 mb-5">
                <div className="min-w-0">
                  <h3 className="text-lg font-bold truncate" style={{ color: "hsl(230, 20%, 20%)" }}>
                    {valorImpressao(plan.turma)}
                  </h3>
                  <p className="text-sm mt-1 flex items-center gap-1.5" style={{ color: "hsl(230, 15%, 50%)" }}>
                    <User size={14} />
                    {valorImpressao(plan.professora)}
                  </p>
                </div>
                <span className="badge badge-primary shrink-0">
                  <BookOpen size={12} />
                  {plan.disciplinas?.length ?? 0} disciplina(s)
                </span>
              </div>

              {/* Info Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
                <div className="info-box">
                  <p className="info-box-label flex items-center gap-1">
                    <Building2 size={10} /> Instituição
                  </p>
                  <p className="info-box-value">{valorImpressao(plan.instituicao)}</p>
                </div>
                <div className="info-box">
                  <p className="info-box-label flex items-center gap-1">
                    <Calendar size={10} /> Data da Aula
                  </p>
                  <p className="info-box-value">{formatarData(plan.data)}</p>
                </div>
                <div className="info-box">
                  <p className="info-box-label flex items-center gap-1">
                    <GraduationCap size={10} /> Etapa
                  </p>
                  <p className="info-box-value">{valorImpressao(plan.etapaEnsino)}</p>
                </div>
                <div className="info-box">
                  <p className="info-box-label flex items-center gap-1">
                    <Hash size={10} /> Qtd. Aulas
                  </p>
                  <p className="info-box-value">{valorImpressao(plan.qtdAulas)}</p>
                </div>
                <div className="info-box">
                  <p className="info-box-label flex items-center gap-1">
                    <Clock size={10} /> Criado em
                  </p>
                  <p className="info-box-value">{formatarDataHora(plan.createdAt)}</p>
                </div>
                <div className="info-box">
                  <p className="info-box-label flex items-center gap-1">
                    <Clock size={10} /> Atualizado
                  </p>
                  <p className="info-box-value">{formatarDataHora(plan.updatedAt)}</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <button onClick={() => carregarPlano(plan)} className="btn btn-primary text-xs py-2.5 px-5">
                  <ExternalLink size={14} />
                  Abrir
                </button>
                <button onClick={() => duplicarPlano(plan)} className="btn btn-outline text-xs py-2.5 px-5">
                  <Copy size={14} />
                  Duplicar
                </button>
                <button onClick={() => excluirPlano(plan.id)} className="btn btn-danger text-xs py-2.5 px-5">
                  <Trash2 size={14} />
                  Excluir
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );

  /* ═══════════════════════════════════════════════
     TOAST ICONS
     ═══════════════════════════════════════════════ */
  const toastIcons = {
    success: <CheckCircle2 size={18} />,
    error: <AlertCircle size={18} />,
    info: <Info size={18} />,
  };

  /* ═══════════════════════════════════════════════
     MAIN RETURN
     ═══════════════════════════════════════════════ */
  return (
    <div className="flex h-screen overflow-hidden" style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" }}>

      {/* ── TOAST NOTIFICATION ── */}
      {alerta && (
        <div className={`toast toast-${alerta.tipo}`}>
          <div className="flex items-center gap-3">
            {toastIcons[alerta.tipo] ?? toastIcons.info}
            <span>{alerta.mensagem}</span>
            <button
              onClick={() => setAlerta(null)}
              style={{ marginLeft: 8, opacity: 0.6, cursor: "pointer", background: "none", border: "none", color: "inherit", display: "flex" }}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ── SIDEBAR (Desktop) ── */}
      <aside
        className="hidden md:flex flex-col shrink-0 h-full"
        style={{
          width: 280,
          background: "rgba(255, 255, 255, 0.85)",
          backdropFilter: "blur(24px) saturate(1.5)",
          WebkitBackdropFilter: "blur(24px) saturate(1.5)",
          borderRight: "1px solid hsla(230, 15%, 91%, 0.7)",
        }}
      >
        {/* Logo Area */}
        <div style={{ padding: "28px 24px 24px", borderBottom: "1px solid hsla(230, 15%, 91%, 0.5)" }}>
          <div className="flex items-center gap-3">
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: "linear-gradient(135deg, hsl(230, 72%, 56%), hsl(250, 72%, 48%))",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 4px 16px hsla(230, 72%, 56%, 0.3)",
              }}
            >
              <BookOpen size={20} color="white" />
            </div>
            <div>
              <h1 className="text-lg font-bold" style={{ color: "hsl(230, 72%, 48%)", letterSpacing: "-0.02em" }}>
                Construtor
              </h1>
              <p style={{ fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "hsl(230, 15%, 60%)" }}>
                Planos de Aula
              </p>
            </div>
          </div>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 overflow-y-auto" style={{ padding: "20px 16px" }}>
          <ul style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <li key={item.id}>
                  <button
                    onClick={() => handleTabChange(item.id)}
                    className={`sidebar-item ${isActive ? "active" : ""}`}
                  >
                    <Icon size={20} />
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div style={{ padding: "16px 20px", borderTop: "1px solid hsla(230, 15%, 91%, 0.5)" }}>
          <p style={{ fontSize: "0.7rem", color: "hsl(230, 15%, 65%)", textAlign: "center" }}>
            © 2026 · Construtor de Planos
          </p>
        </div>
      </aside>

      {/* ── MAIN CONTENT AREA ── */}
      <div className="flex-1 flex flex-col h-full w-full overflow-hidden">
        {/* Mobile Header */}
        <header
          className="md:hidden"
          style={{
            background: "rgba(255, 255, 255, 0.82)",
            backdropFilter: "blur(20px) saturate(1.5)",
            WebkitBackdropFilter: "blur(20px) saturate(1.5)",
            borderBottom: "1px solid hsla(230, 15%, 91%, 0.5)",
            padding: "16px 20px",
            position: "sticky",
            top: 0,
            zIndex: 30,
          }}
        >
          <div className="flex items-center gap-3">
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "linear-gradient(135deg, hsl(230, 72%, 56%), hsl(250, 72%, 48%))",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 2px 12px hsla(230, 72%, 56%, 0.3)",
              }}
            >
              <BookOpen size={18} color="white" />
            </div>
            <div>
              <h1 className="font-bold" style={{ fontSize: "1.05rem", color: "hsl(230, 20%, 20%)" }}>
                Planos de Aula
              </h1>
              <p style={{ fontSize: "0.68rem", color: "hsl(230, 15%, 60%)" }}>
                Navegação no menu inferior
              </p>
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <main
          className="flex-1 overflow-y-auto"
          style={{
            padding: "24px 16px 120px",
            background: "transparent",
          }}
        >
          <div style={{ maxWidth: 960, margin: "0 auto" }}>
            {activeTab === "dashboard" && renderDashboard()}
            {activeTab === "novo-plano" && renderNovoPlano()}
            {activeTab === "meus-planos" && renderMeusPlanos()}
          </div>
        </main>
      </div>

      {/* ── MOBILE FLOATING NAVIGATION ── */}
      <nav className="mobile-nav md:hidden">
        <ul style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 4,
        }}>
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isPrimary = item.id === "novo-plano";

            return (
              <li key={item.id} style={{ listStyle: "none" }}>
                {isPrimary ? (
                  <div className="flex flex-col items-center">
                    <button
                      onClick={() => handleTabChange(item.id)}
                      className={`mobile-nav-fab ${isActive ? "active" : ""}`}
                    >
                      <Icon size={22} />
                    </button>
                    <span style={{
                      fontSize: "0.65rem",
                      fontWeight: 600,
                      color: isActive ? "hsl(230, 72%, 48%)" : "hsl(230, 10%, 55%)",
                      marginTop: 2,
                    }}>
                      {item.shortLabel}
                    </span>
                  </div>
                ) : (
                  <button
                    onClick={() => handleTabChange(item.id)}
                    className={`mobile-nav-item ${isActive ? "active" : ""}`}
                  >
                    <Icon size={20} />
                    <span>{item.shortLabel}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* ── PRINT TEMPLATE (hidden) ── */}
      <div style={{ display: "none" }}>
        <article ref={componentRef} className="print-doc">
          <header className="print-header">
            <img src={logoImage} alt="Logo da instituição" className="print-logo" />
            <div className="print-identification">
              <h2 className="print-ident-school">{valorImpressao(formData.instituicao)}</h2>

              <div className="print-ident-row print-ident-row-2">
                <p className="print-ident-item">
                  Professora: <span className="print-ident-value">{valorImpressao(formData.professora)}</span>
                </p>
                <p className="print-ident-item">
                  Turma: <span className="print-ident-value">{valorImpressao(formData.turma)}</span>
                </p>
              </div>

              <div className="print-ident-row print-ident-row-3">
                <p className="print-ident-item">
                  Data: <span className="print-ident-value">{formatarData(formData.data)}</span>
                </p>
                <p className="print-ident-item">
                  Etapa de Ensino: <span className="print-ident-value">{valorImpressao(formData.etapaEnsino)}</span>
                </p>
                <p className="print-ident-item">
                  Quantidade de Aulas: <span className="print-ident-value">{valorImpressao(formData.qtdAulas)}</span>
                </p>
              </div>
            </div>
          </header>

          <div className="print-main">
            <h1 className="print-title">Plano de Aula</h1>
            <hr className="print-divider" />

            <h2 className="print-section-title">Planejamento por Disciplina</h2>
            <section>
              {formData.disciplinas.map((disciplina, index) => (
                <article
                  key={disciplina.id}
                  className={`print-disciplina ${index > 0 ? "print-page-break" : ""}`}
                >
                  <header className="print-disciplina-header">
                    <span className="print-pill">Disciplina {index + 1}</span>
                    <h2 className="print-disciplina-title">
                      {valorImpressao(disciplina.disciplina)}
                    </h2>
                  </header>

                  <div className="print-block">
                    <h3 className="print-block-title">Unidade Temática:</h3>
                    <p className="print-block-content">
                      {valorImpressao(disciplina.unidadeTematica)}
                    </p>
                  </div>

                  <div className="print-block">
                    <h3 className="print-block-title">Habilidade (BNCC):</h3>
                    <p className="print-block-content">
                      {valorImpressao(disciplina.habilidade)}
                    </p>
                  </div>

                  <div className="print-block">
                    <h3 className="print-block-title">Objeto de Conhecimento:</h3>
                    <p className="print-block-content">
                      {valorImpressao(disciplina.objetoConhecimento)}
                    </p>
                  </div>

                  <div className="print-block">
                    <h3 className="print-block-title">Conteúdo / Desenvolvimento:</h3>
                    <p className="print-block-content">
                      {valorImpressao(disciplina.conteudo)}
                    </p>
                  </div>

                  <div className="print-block">
                    <h3 className="print-block-title">Situação de Ensino (Metodologia):</h3>
                    <p className="print-block-content">
                      {valorImpressao(disciplina.situacaoEnsino)}
                    </p>
                  </div>
                </article>
              ))}
            </section>
          </div>

          <footer className="print-footer" />
        </article>
      </div>
    </div>
  );
}
