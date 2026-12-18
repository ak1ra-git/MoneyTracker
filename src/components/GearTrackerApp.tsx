"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  PackageOpen,
  PiggyBank,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Table2,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import {
  calcNetPrice,
  formatBRL,
  getItemLowestNetPrice,
  sortOffersByNetPrice,
  type BackupPayload,
  type ItemDTO,
  type ListDTO,
  type OfferDTO,
  type Priority,
  type StorageMode,
} from "@/lib/types";
import { ItemCard } from "./ItemCard";
import {
  ConfirmDeleteModal,
  ItemModal,
  ListModal,
  OfferModal,
  PurchaseModal,
} from "./Modals";
import {
  AnimatedCurrency,
  BudgetDonut,
  PriceSparkline,
} from "./VisualWidgets";

interface GearTrackerAppProps {
  initialLists: ListDTO[];
  initialStorageMode: StorageMode;
}

type StatusFilter = "TODOS" | "PESQUISANDO" | "COMPRADO";
type SortMode = "PADRAO" | "MENOR_PRECO" | "MAIOR_PRECO" | "PRIORIDADE";
type ViewMode = "CARDS" | "TABELA";

interface ToastState {
  id: number;
  message: string;
  tone: "success" | "info" | "error";
}

const PRIORITY_RANK: Record<Priority, number> = {
  ALTA: 0,
  MEDIA: 1,
  BAIXA: 2,
};

export function GearTrackerApp({
  initialLists,
  initialStorageMode,
}: GearTrackerAppProps) {
  const [lists, setLists] = useState<ListDTO[]>(initialLists);
  const [storageMode, setStorageMode] =
    useState<StorageMode>(initialStorageMode);
  const [activeListId, setActiveListId] = useState<string>(
    initialLists[0]?.id ?? ""
  );

  // Filters & view state
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("TODOS");
  const [categoryFilter, setCategoryFilter] = useState<string>("TODAS");
  const [sortMode, setSortMode] = useState<SortMode>("PADRAO");
  const [viewMode, setViewMode] = useState<ViewMode>("CARDS");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [listModalState, setListModalState] = useState<{
    open: boolean;
    editing: ListDTO | null;
  }>({ open: false, editing: null });
  const [itemModalState, setItemModalState] = useState<{
    open: boolean;
    editing: ItemDTO | null;
  }>({ open: false, editing: null });
  const [offerModalState, setOfferModalState] = useState<{
    open: boolean;
    item: ItemDTO | null;
    editing: OfferDTO | null;
  }>({ open: false, item: null, editing: null });
  const [purchaseModalItem, setPurchaseModalItem] = useState<ItemDTO | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "list" | "item" | "offer";
    id: string;
    title: string;
    description: string;
  } | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastSeqRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function showToast(
    message: string,
    tone: ToastState["tone"] = "success"
  ) {
    toastSeqRef.current += 1;
    const id = toastSeqRef.current;
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4000);
  }

  async function refreshLists(preferredActiveId?: string) {
    const res = await fetch("/api/lists", { cache: "no-store" });
    if (!res.ok) throw new Error("Falha ao sincronizar listas.");
    const data = (await res.json()) as {
      lists: ListDTO[];
      storageMode: StorageMode;
    };
    setLists(data.lists);
    setStorageMode(data.storageMode);
    if (preferredActiveId) {
      setActiveListId(preferredActiveId);
    } else if (!data.lists.some((l) => l.id === activeListId)) {
      setActiveListId(data.lists[0]?.id ?? "");
    }
  }

  const activeList = useMemo(
    () => lists.find((l) => l.id === activeListId) ?? lists[0] ?? null,
    [lists, activeListId]
  );

  const categories = useMemo(() => {
    if (!activeList) return [];
    const set = new Set<string>();
    for (const item of activeList.items) {
      if (item.category.trim()) set.add(item.category.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [activeList]);

  // Real-time KPIs
  const kpis = useMemo(() => {
    if (!activeList) {
      return {
        totalEstimado: 0,
        jaInvestido: 0,
        faltaInvestir: 0,
        potentialSavings: 0,
        purchasedCount: 0,
        researchingCount: 0,
        highPriorityPendingCount: 0,
        budgetPercent: 0,
        investedPercentOfBudget: 0,
        remainingPercentOfBudget: 0,
        isOverBudget: false,
      };
    }

    let totalEstimado = 0;
    let jaInvestido = 0;
    let potentialSavings = 0;
    let purchasedCount = 0;
    let researchingCount = 0;
    let highPriorityPendingCount = 0;

    for (const item of activeList.items) {
      const sorted = sortOffersByNetPrice(item.offers);
      const lowestNet =
        sorted.length > 0
          ? calcNetPrice(
              sorted[0].cashPrice,
              sorted[0].shippingCost,
              sorted[0].couponDiscount
            )
          : null;

      if (sorted.length > 1 && lowestNet !== null) {
        const last = sorted[sorted.length - 1];
        const highestNet = calcNetPrice(
          last.cashPrice,
          last.shippingCost,
          last.couponDiscount
        );
        if (highestNet > lowestNet) {
          potentialSavings += highestNet - lowestNet;
        }
      }

      const itemEstimate =
        lowestNet !== null
          ? lowestNet
          : item.status === "COMPRADO" && item.purchasedPrice !== null
          ? item.purchasedPrice
          : 0;

      totalEstimado += itemEstimate;

      if (item.status === "COMPRADO") {
        purchasedCount += 1;
        jaInvestido += item.purchasedPrice ?? lowestNet ?? 0;
      } else {
        researchingCount += 1;
        if (item.priority === "ALTA") highPriorityPendingCount += 1;
      }
    }

    const faltaInvestir = Math.max(0, totalEstimado - jaInvestido);
    const budgetLimit = activeList.budgetLimit;
    const budgetPercent =
      budgetLimit && budgetLimit > 0 ? (totalEstimado / budgetLimit) * 100 : 0;
    const investedPercentOfBudget =
      budgetLimit && budgetLimit > 0
        ? Math.min(100, (jaInvestido / budgetLimit) * 100)
        : 0;
    const remainingPercentOfBudget =
      budgetLimit && budgetLimit > 0
        ? Math.min(
            Math.max(0, 100 - investedPercentOfBudget),
            (faltaInvestir / budgetLimit) * 100
          )
        : 0;
    const isOverBudget =
      budgetLimit !== null && budgetLimit > 0 && totalEstimado > budgetLimit;

    return {
      totalEstimado,
      jaInvestido,
      faltaInvestir,
      potentialSavings,
      purchasedCount,
      researchingCount,
      highPriorityPendingCount,
      budgetPercent,
      investedPercentOfBudget,
      remainingPercentOfBudget,
      isOverBudget,
    };
  }, [activeList]);

  // Filtered & sorted items
  const filteredItems = useMemo(() => {
    if (!activeList) return [];
    const query = searchQuery.trim().toLowerCase();

    const filtered = activeList.items.filter((item) => {
      if (statusFilter !== "TODOS" && item.status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== "TODAS" && item.category !== categoryFilter) {
        return false;
      }
      if (!query) return true;

      const matchesItem =
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        (item.notes?.toLowerCase().includes(query) ?? false);

      const matchesOffer = item.offers.some((offer) =>
        offer.storeName.toLowerCase().includes(query)
      );

      return matchesItem || matchesOffer;
    });

    if (sortMode === "PADRAO") return filtered;

    return [...filtered].sort((a, b) => {
      if (sortMode === "PRIORIDADE") {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      const priceA = getItemLowestNetPrice(a) ?? a.purchasedPrice ?? Infinity;
      const priceB = getItemLowestNetPrice(b) ?? b.purchasedPrice ?? Infinity;
      return sortMode === "MENOR_PRECO" ? priceA - priceB : priceB - priceA;
    });
  }, [activeList, statusFilter, categoryFilter, sortMode, searchQuery]);

  /* ------------------------------ CRUD Handlers ----------------------------- */

  async function handleSaveList(data: {
    name: string;
    budgetLimit: number | null;
  }) {
    if (listModalState.editing) {
      const res = await fetch(`/api/lists/${listModalState.editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao atualizar lista.");
      }
      await refreshLists(listModalState.editing.id);
      showToast("Lista atualizada com sucesso.");
    } else {
      const res = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao criar lista.");
      }
      const created = (await res.json()) as { list: ListDTO };
      await refreshLists(created.list.id);
      showToast(`Lista "${created.list.name}" criada.`);
    }
  }

  async function handleSaveItem(data: {
    name: string;
    category: string;
    priority: Priority;
    notes: string | null;
    initialOffer?: {
      storeName: string;
      url: string;
      cashPrice: number;
      installmentPrice: number | null;
      shippingCost: number;
      couponDiscount: number;
    };
  }) {
    if (!activeList) return;
    if (itemModalState.editing) {
      const res = await fetch(`/api/items/${itemModalState.editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao atualizar item.");
      }
      await refreshLists(activeList.id);
      showToast("Item atualizado.");
    } else {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, listId: activeList.id }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao criar item.");
      }
      await refreshLists(activeList.id);
      showToast(`"${data.name}" adicionado à lista.`);
    }
  }

  async function handleSaveOffer(data: {
    storeName: string;
    url: string;
    cashPrice: number;
    installmentPrice: number | null;
    shippingCost: number;
    couponDiscount: number;
  }) {
    if (!offerModalState.item || !activeList) return;
    if (offerModalState.editing) {
      const res = await fetch(`/api/offers/${offerModalState.editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao atualizar oferta.");
      }
      await refreshLists(activeList.id);
      showToast("Oferta atualizada.");
    } else {
      const res = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, itemId: offerModalState.item.id }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao adicionar oferta.");
      }
      await refreshLists(activeList.id);
      showToast(`Oferta de ${data.storeName} adicionada.`);
    }
  }

  async function handleConfirmPurchase(purchasedPrice: number) {
    if (!purchaseModalItem || !activeList) return;
    const res = await fetch(`/api/items/${purchaseModalItem.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "COMPRADO",
        purchasedPrice,
      }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Erro ao registrar compra.");
    }
    await refreshLists(activeList.id);
    showToast(
      `"${purchaseModalItem.name}" marcado como comprado (${formatBRL(
        purchasedPrice
      )}).`
    );
  }

  async function handleReopenItem(item: ItemDTO) {
    if (!activeList) return;
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "PESQUISANDO",
        purchasedPrice: null,
      }),
    });
    if (!res.ok) {
      showToast("Erro ao reabrir pesquisa do item.", "error");
      return;
    }
    await refreshLists(activeList.id);
    showToast(`"${item.name}" voltou para Pesquisando.`, "info");
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const endpoint =
      deleteTarget.type === "list"
        ? `/api/lists/${deleteTarget.id}`
        : deleteTarget.type === "item"
        ? `/api/items/${deleteTarget.id}`
        : `/api/offers/${deleteTarget.id}`;

    const res = await fetch(endpoint, { method: "DELETE" });
    if (!res.ok) {
      showToast("Erro ao excluir registro.", "error");
      return;
    }

    const nextPreferred =
      deleteTarget.type === "list" ? undefined : activeList?.id;
    await refreshLists(nextPreferred);
    showToast("Exclusão concluída.", "info");
  }

  function handleOpenAllLinks(item: ItemDTO) {
    if (item.offers.length === 0) return;
    let opened = 0;
    for (const offer of item.offers) {
      const win = window.open(offer.url, "_blank", "noopener,noreferrer");
      if (win) opened += 1;
    }
    if (opened < item.offers.length) {
      showToast(
        `${opened} de ${item.offers.length} abas abertas (verifique se o navegador bloqueou pop-ups).`,
        "info"
      );
    } else {
      showToast(
        `${opened} ${opened === 1 ? "link aberto" : "links abertos"} em novas abas.`,
        "info"
      );
    }
  }

  /* --------------------------- Portable JSON Backup -------------------------- */

  function handleExportJson() {
    if (!activeList) return;
    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      list: {
        name: activeList.name,
        budgetLimit: activeList.budgetLimit,
        items: activeList.items.map((item) => ({
          name: item.name,
          category: item.category,
          priority: item.priority,
          status: item.status,
          purchasedPrice: item.purchasedPrice,
          notes: item.notes,
          offers: item.offers.map((offer) => ({
            storeName: offer.storeName,
            url: offer.url,
            cashPrice: offer.cashPrice,
            installmentPrice: offer.installmentPrice,
            shippingCost: offer.shippingCost,
            couponDiscount: offer.couponDiscount,
            priceHistory: offer.priceHistory.map((ph) => ({
              netPrice: ph.netPrice,
              recordedAt: ph.recordedAt,
            })),
          })),
        })),
      },
    };

    const slug = activeList.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `geartracker-${slug || "lista"}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Backup de "${activeList.name}" exportado.`);
  }

  async function handleImportJsonFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      const res = await fetch("/api/lists/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Arquivo JSON inválido.");
      }
      const { list } = (await res.json()) as { list: ListDTO };
      await refreshLists(list.id);
      showToast(`Lista "${list.name}" importada com sucesso!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erro ao importar backup JSON.",
        "error"
      );
    }
  }

  return (
    <div className="min-h-screen text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#27272a]/90 bg-[#09090b]/85 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#3b82f6]/25 to-emerald-500/15 border border-[#3b82f6]/40 text-[#3b82f6] shadow-sm shadow-blue-500/15">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-zinc-100">
                  GearTracker
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                    storageMode === "postgres"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-zinc-700 bg-zinc-800/80 text-zinc-400"
                  }`}
                  title={
                    storageMode === "postgres"
                      ? "Conectado ao PostgreSQL (Neon)"
                      : "Rodando em armazenamento local JSON (.data/geartracker.json)"
                  }
                >
                  {storageMode === "postgres" ? (
                    <Database className="h-2.5 w-2.5" />
                  ) : (
                    <HardDrive className="h-2.5 w-2.5" />
                  )}
                  {storageMode === "postgres" ? "PostgreSQL" : "Local JSON"}
                </span>
              </div>
              <p className="text-xs text-zinc-400 hidden sm:block">
                Comparador de preços & controle de orçamento para seu setup
              </p>
            </div>
          </div>

          {/* Portable Backup Controls */}
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#18181b] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800 transition-colors"
            >
              <Upload className="h-3.5 w-3.5 text-[#3b82f6]" />
              <span>Importar JSON</span>
            </button>
            <button
              type="button"
              disabled={!activeList}
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#18181b] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800 disabled:opacity-40 transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#10b981]" />
              <span>Exportar JSON</span>
            </button>
          </div>
        </div>

        {/* Lists Tabs Bar with Sliding Active Indicator */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 max-w-full">
            {lists.map((list) => {
              const isActive = activeList?.id === list.id;
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => {
                    setActiveListId(list.id);
                    setStatusFilter("TODOS");
                    setCategoryFilter("TODAS");
                    setSearchQuery("");
                  }}
                  className={`relative inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium border transition-colors ${
                    isActive
                      ? "border-[#3b82f6]/60 text-white"
                      : "border-[#27272a] bg-[#18181b]/70 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="active-list-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-[#3b82f6]/20 -z-0"
                    />
                  )}
                  <span className="relative z-10">{list.name}</span>
                  <span
                    className={`relative z-10 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums ${
                      isActive
                        ? "bg-[#3b82f6]/30 text-blue-100"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {list.items.length}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setListModalState({ open: true, editing: null })}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-dashed border-[#27272a] bg-transparent px-3 py-2 text-xs sm:text-sm font-medium text-zinc-400 hover:border-[#3b82f6] hover:text-[#3b82f6] transition-colors"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Nova Lista
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {!activeList ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#18181b] p-10 text-center space-y-4">
            <PackageOpen className="mx-auto h-10 w-10 text-zinc-500" />
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">
                Nenhuma lista encontrada
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Crie sua primeira lista de compras ou importe um arquivo JSON.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setListModalState({ open: true, editing: null })}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3b82f6] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Criar Lista
            </button>
          </div>
        ) : (
          <>
            {/* Editorial Project Header (Inspired by Image 2) */}
            <motion.section
              key={`header-${activeList.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#27272a]/80"
            >
              <div className="flex items-stretch gap-3.5">
                <div className="w-1 rounded-full bg-gradient-to-b from-[#3b82f6] via-blue-400 to-[#10b981]" />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#3b82f6]">
                    Projeto Ativo • Comparador de Preços
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100 mt-0.5">
                    {activeList.name}
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
                    {activeList.items.length}{" "}
                    {activeList.items.length === 1
                      ? "peça monitorada"
                      : "peças monitoradas"}{" "}
                    • {kpis.purchasedCount}{" "}
                    {kpis.purchasedCount === 1 ? "comprada" : "compradas"}
                    {kpis.potentialSavings > 0 && (
                      <span className="text-emerald-400 font-medium">
                        {" "}
                        • economia potencial de{" "}
                        <span className="tabular-nums">
                          {formatBRL(kpis.potentialSavings)}
                        </span>
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setListModalState({ open: true, editing: activeList })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#18181b] px-3 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-600 hover:text-zinc-100 transition-colors"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar Meta
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      type: "list",
                      id: activeList.id,
                      title: "Excluir Lista",
                      description: `Tem certeza que deseja excluir "${activeList.name}" e todos os seus itens e histórico?`,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#18181b] px-3 py-2 text-xs font-medium text-zinc-400 hover:text-red-400 hover:border-red-500/40 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Excluir Lista
                </button>
              </div>
            </motion.section>

            {/* KPI Summary Dashboard with Top Accent Strips & Animated Numbers */}
            <section
              aria-label="Resumo da lista"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
            >
              {/* Total Estimado */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.02 }}
                className="relative overflow-hidden rounded-2xl border border-[#27272a] bg-[#18181b] shadow-lg shadow-black/20 hover:border-blue-500/40 transition-colors"
              >
                <div className="h-[3px] w-full bg-gradient-to-r from-[#3b82f6] to-indigo-400" />
                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-400">
                      Total Estimado (Menor Preço)
                    </span>
                    <span className="rounded-xl bg-[#3b82f6]/15 border border-[#3b82f6]/25 p-2 text-[#3b82f6]">
                      <ShoppingCart className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-2.5 text-2xl font-bold text-zinc-100">
                    <AnimatedCurrency value={kpis.totalEstimado} />
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-500">
                    {kpis.potentialSavings > 0 ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium tabular-nums">
                        <PiggyBank className="h-3.5 w-3.5" />
                        Economia de {formatBRL(kpis.potentialSavings)}
                      </span>
                    ) : (
                      <span>
                        {activeList.items.length}{" "}
                        {activeList.items.length === 1 ? "item" : "itens"} na
                        lista
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>

              {/* Já Investido */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.06 }}
                className="relative overflow-hidden rounded-2xl border border-[#27272a] bg-[#18181b] shadow-lg shadow-black/20 hover:border-emerald-500/40 transition-colors"
              >
                <div className="h-[3px] w-full bg-gradient-to-r from-[#10b981] to-teal-400" />
                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-400">
                      Já Investido
                    </span>
                    <span className="rounded-xl bg-emerald-500/15 border border-emerald-500/25 p-2 text-[#10b981]">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-2.5 text-2xl font-bold text-[#10b981]">
                    <AnimatedCurrency value={kpis.jaInvestido} />
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-zinc-400">
                    <span>
                      {kpis.purchasedCount} de {activeList.items.length}{" "}
                      {activeList.items.length === 1 ? "peça" : "peças"}
                    </span>
                    <span className="tabular-nums text-emerald-400 font-medium">
                      {activeList.items.length > 0
                        ? `${Math.round(
                            (kpis.purchasedCount / activeList.items.length) *
                              100
                          )}% concluído`
                        : "0%"}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Falta Investir */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.1 }}
                className="relative overflow-hidden rounded-2xl border border-[#27272a] bg-[#18181b] shadow-lg shadow-black/20 hover:border-amber-500/40 transition-colors"
              >
                <div className="h-[3px] w-full bg-gradient-to-r from-amber-400 to-orange-500" />
                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-400">
                      Falta Investir
                    </span>
                    <span className="rounded-xl bg-amber-500/15 border border-amber-500/25 p-2 text-amber-400">
                      <Wallet className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-2.5 text-2xl font-bold text-zinc-100">
                    <AnimatedCurrency value={kpis.faltaInvestir} />
                  </p>
                  <p className="mt-2 text-xs text-zinc-400">
                    {kpis.researchingCount}{" "}
                    {kpis.researchingCount === 1
                      ? "item em pesquisa"
                      : "itens em pesquisa"}
                    {kpis.highPriorityPendingCount > 0 && (
                      <span className="text-rose-400 font-medium">
                        {" "}
                        ({kpis.highPriorityPendingCount} alta)
                      </span>
                    )}
                  </p>
                </div>
              </motion.div>

              {/* Orçamento da Lista com Donut + Barra Segmentada */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.14 }}
                className={`relative overflow-hidden rounded-2xl border bg-[#18181b] shadow-lg shadow-black/20 transition-colors ${
                  kpis.isOverBudget
                    ? "border-red-500/50"
                    : "border-[#27272a] hover:border-zinc-600"
                }`}
              >
                <div
                  className={`h-[3px] w-full ${
                    kpis.isOverBudget
                      ? "bg-gradient-to-r from-red-500 to-rose-400"
                      : "bg-gradient-to-r from-[#10b981] via-[#3b82f6] to-indigo-400"
                  }`}
                />
                <div className="p-4 sm:p-5">
                  {activeList.budgetLimit !== null &&
                  activeList.budgetLimit > 0 ? (
                    <>
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-xs font-medium text-zinc-400">
                            Orçamento da Lista
                          </span>
                          <div className="mt-1 flex items-baseline gap-2">
                            <p className="text-xl font-bold tabular-nums text-zinc-100">
                              {formatBRL(activeList.budgetLimit)}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setListModalState({
                                  open: true,
                                  editing: activeList,
                                })
                              }
                              className="text-[11px] text-[#3b82f6] hover:underline"
                            >
                              Alterar
                            </button>
                          </div>
                        </div>

                        <BudgetDonut
                          invested={kpis.jaInvestido}
                          estimated={kpis.totalEstimado}
                          limit={activeList.budgetLimit}
                        />
                      </div>

                      {/* Segmented dual progress bar */}
                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#09090b] border border-[#27272a] flex">
                        {kpis.isOverBudget ? (
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: "100%" }}
                            transition={{ duration: 0.5, ease: "easeOut" }}
                            className="h-full bg-red-500"
                          />
                        ) : (
                          <>
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{
                                width: `${kpis.investedPercentOfBudget}%`,
                              }}
                              transition={{ duration: 0.5, ease: "easeOut" }}
                              className="h-full bg-[#10b981]"
                              title="Já Investido"
                            />
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{
                                width: `${kpis.remainingPercentOfBudget}%`,
                              }}
                              transition={{
                                duration: 0.55,
                                ease: "easeOut",
                                delay: 0.05,
                              }}
                              className="h-full bg-[#3b82f6]"
                              title="Falta Investir"
                            />
                          </>
                        )}
                      </div>

                      <p
                        className={`mt-1.5 text-[11px] tabular-nums ${
                          kpis.isOverBudget ? "text-red-400 font-medium" : "text-zinc-500"
                        }`}
                      >
                        {kpis.isOverBudget
                          ? `Excedido em ${formatBRL(
                              kpis.totalEstimado - activeList.budgetLimit
                            )}`
                          : `Disponível: ${formatBRL(
                              activeList.budgetLimit - kpis.totalEstimado
                            )}`}
                      </p>
                    </>
                  ) : (
                    <div className="space-y-2.5">
                      <span className="text-xs font-medium text-zinc-400">
                        Orçamento da Lista
                      </span>
                      <p className="text-sm text-zinc-400">Sem meta definida</p>
                      <button
                        type="button"
                        onClick={() =>
                          setListModalState({ open: true, editing: activeList })
                        }
                        className="text-xs font-medium text-[#3b82f6] hover:underline"
                      >
                        + Definir limite de orçamento
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            </section>

            {/* Unified Filter & Control Capsule (Inspired by Image 1) */}
            <section className="rounded-2xl border border-[#27272a] bg-[#18181b]/95 p-4 shadow-lg shadow-black/20">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
                {/* Status Segmented Control */}
                <div className="md:col-span-4">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                    Status
                  </span>
                  <div className="inline-flex w-full rounded-xl border border-[#27272a] bg-[#09090b] p-1">
                    {(
                      [
                        { key: "TODOS", label: "Todos" },
                        { key: "PESQUISANDO", label: "Pesquisando" },
                        { key: "COMPRADO", label: "Comprado" },
                      ] as const
                    ).map((tab) => {
                      const count =
                        tab.key === "TODOS"
                          ? activeList.items.length
                          : activeList.items.filter((i) => i.status === tab.key)
                              .length;
                      const active = statusFilter === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setStatusFilter(tab.key)}
                          className={`relative flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? "text-white"
                              : "text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="status-filter-pill"
                              transition={{
                                type: "spring",
                                stiffness: 450,
                                damping: 34,
                              }}
                              className="absolute inset-0 rounded-lg bg-[#3b82f6] shadow-sm shadow-blue-500/25"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                          <span
                            className={`relative z-10 rounded px-1 py-0.2 text-[10px] tabular-nums ${
                              active
                                ? "bg-white/20 text-white"
                                : "bg-zinc-800 text-zinc-400"
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Category Select */}
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                    Categoria
                  </label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-xs text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
                  >
                    <option value="TODAS">Todas ({activeList.items.length})</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sort Select */}
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                    Ordenar
                  </label>
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-xs text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
                  >
                    <option value="PADRAO">Ordem Padrão</option>
                    <option value="MENOR_PRECO">Menor Preço</option>
                    <option value="MAIOR_PRECO">Maior Preço</option>
                    <option value="PRIORIDADE">Prioridade</option>
                  </select>
                </div>

                {/* Search + View Toggle + New Item */}
                <div className="md:col-span-4 flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Buscar
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Peça ou loja..."
                        className="w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-8.5 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#3b82f6] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* View Switcher */}
                  <div className="inline-flex rounded-xl border border-[#27272a] bg-[#09090b] p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewMode("CARDS")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        viewMode === "CARDS"
                          ? "bg-zinc-800 text-zinc-100"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                      title="Visualização em Cards"
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Cards</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("TABELA")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        viewMode === "TABELA"
                          ? "bg-zinc-800 text-zinc-100"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                      title="Visualização em Tabela Executiva"
                    >
                      <Table2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Tabela</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setItemModalState({ open: true, editing: null })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3b82f6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 shadow-sm shadow-blue-500/25 transition-all active:scale-[0.98] shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    Novo Item
                  </button>
                </div>
              </div>
            </section>

            {/* Items Section (Cards View OR Executive Table View) */}
            <section>
              {filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#27272a] bg-[#18181b]/60 p-10 text-center space-y-3">
                  <p className="text-sm font-medium text-zinc-300">
                    {activeList.items.length === 0
                      ? "Esta lista ainda não possui peças cadastradas."
                      : "Nenhum item corresponde aos filtros atuais."}
                  </p>
                  {activeList.items.length === 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setItemModalState({ open: true, editing: null })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#3b82f6] px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      Adicionar primeira peça
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter("TODOS");
                        setCategoryFilter("TODAS");
                        setSortMode("PADRAO");
                        setSearchQuery("");
                      }}
                      className="text-xs font-medium text-[#3b82f6] hover:underline"
                    >
                      Limpar filtros
                    </button>
                  )}
                </div>
              ) : viewMode === "CARDS" ? (
                <div className="space-y-4">
                  <AnimatePresence mode="popLayout">
                    {filteredItems.map((item, idx) => (
                      <ItemCard
                        key={item.id}
                        item={item}
                        index={idx}
                        onEditItem={(it) =>
                          setItemModalState({ open: true, editing: it })
                        }
                        onDeleteItem={(it) =>
                          setDeleteTarget({
                            type: "item",
                            id: it.id,
                            title: "Excluir Item",
                            description: `Deseja remover "${it.name}" e todas as suas ofertas?`,
                          })
                        }
                        onAddOffer={(it) =>
                          setOfferModalState({
                            open: true,
                            item: it,
                            editing: null,
                          })
                        }
                        onEditOffer={(it, offer) =>
                          setOfferModalState({
                            open: true,
                            item: it,
                            editing: offer,
                          })
                        }
                        onDeleteOffer={(it, offer) =>
                          setDeleteTarget({
                            type: "offer",
                            id: offer.id,
                            title: "Excluir Oferta",
                            description: `Deseja remover a oferta de "${offer.storeName}" do item "${it.name}"?`,
                          })
                        }
                        onOpenPurchaseModal={(it) => setPurchaseModalItem(it)}
                        onReopenItem={handleReopenItem}
                        onOpenAllLinks={handleOpenAllLinks}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                /* Executive Table View (Inspired by Image 1) */
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden rounded-2xl border border-[#27272a] bg-[#18181b] shadow-lg shadow-black/20"
                >
                  {/* Table Top Bar with Summary KPI */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272a] px-4 sm:px-5 py-3.5 bg-[#09090b]/40">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <span className="font-semibold text-zinc-200">
                        {filteredItems.length}{" "}
                        {filteredItems.length === 1 ? "peça" : "peças"}
                      </span>
                      <span>•</span>
                      <span>Ordenadas por menor preço líquido por loja</span>
                    </div>
                    <div className="flex items-center gap-4 text-xs sm:text-sm">
                      <span className="text-zinc-400">
                        Total Filtrado:{" "}
                        <strong className="tabular-nums text-zinc-100">
                          {formatBRL(
                            filteredItems.reduce((acc, it) => {
                              const low = getItemLowestNetPrice(it);
                              return (
                                acc +
                                (low ??
                                  (it.status === "COMPRADO"
                                    ? it.purchasedPrice ?? 0
                                    : 0))
                              );
                            }, 0)
                          )}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#27272a] bg-[#09090b]/60 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                          <th className="py-3 px-4">Peça / Produto</th>
                          <th className="py-3 px-3">Categoria</th>
                          <th className="py-3 px-3">Prioridade</th>
                          <th className="py-3 px-3">Melhor Loja</th>
                          <th className="py-3 px-3 text-right">
                            Menor Líquido
                          </th>
                          <th className="py-3 px-3 text-center">Tendência</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-4 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#27272a]/70 text-xs sm:text-sm">
                        {filteredItems.map((item) => {
                          const sorted = sortOffersByNetPrice(item.offers);
                          const best = sorted[0] ?? null;
                          const bestNet = best
                            ? calcNetPrice(
                                best.cashPrice,
                                best.shippingCost,
                                best.couponDiscount
                              )
                            : null;
                          const sparkValues = best
                            ? [
                                ...[...best.priceHistory]
                                  .reverse()
                                  .map((h) => h.netPrice),
                                bestNet!,
                              ]
                            : [];
                          const isPurchased = item.status === "COMPRADO";

                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-zinc-800/35 transition-colors"
                            >
                              <td className="py-3.5 px-4 max-w-[260px]">
                                <p className="font-semibold text-zinc-100 truncate">
                                  {item.name}
                                </p>
                                {item.notes && (
                                  <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                                    {item.notes}
                                  </p>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-xs text-zinc-300 whitespace-nowrap">
                                <span className="rounded-md border border-[#27272a] bg-[#09090b] px-2 py-0.5">
                                  {item.category}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                    item.priority === "ALTA"
                                      ? "bg-rose-500/15 text-rose-300"
                                      : item.priority === "MEDIA"
                                      ? "bg-blue-500/15 text-blue-300"
                                      : "bg-zinc-800 text-zinc-400"
                                  }`}
                                >
                                  {item.priority === "ALTA"
                                    ? "Alta"
                                    : item.priority === "MEDIA"
                                    ? "Média"
                                    : "Baixa"}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {best ? (
                                  <a
                                    href={best.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-medium text-zinc-200 hover:text-[#3b82f6]"
                                  >
                                    <span>{best.storeName}</span>
                                    <ExternalLink className="h-3 w-3 text-zinc-500" />
                                  </a>
                                ) : (
                                  <span className="text-zinc-500">—</span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-right whitespace-nowrap font-bold tabular-nums text-[#10b981]">
                                {bestNet !== null ? formatBRL(bestNet) : "—"}
                              </td>
                              <td className="py-3.5 px-3">
                                <div className="flex justify-center">
                                  {sparkValues.length >= 2 ? (
                                    <PriceSparkline
                                      values={sparkValues}
                                      width={68}
                                      height={20}
                                    />
                                  ) : (
                                    <span className="text-xs text-zinc-600">
                                      —
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {isPurchased ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-[#10b981] tabular-nums">
                                    <CheckCircle2 className="h-3 w-3" />
                                    {item.purchasedPrice !== null
                                      ? formatBRL(item.purchasedPrice)
                                      : "Comprado"}
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-[#3b82f6]">
                                    Pesquisando ({sorted.length})
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  {sorted.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenAllLinks(item)}
                                      className="rounded-lg border border-[#27272a] bg-[#09090b] p-1.5 text-zinc-400 hover:text-[#3b82f6] transition-colors"
                                      title="Abrir todos os links"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  {isPurchased ? (
                                    <button
                                      type="button"
                                      onClick={() => handleReopenItem(item)}
                                      className="rounded-lg border border-[#27272a] bg-[#09090b] p-1.5 text-zinc-400 hover:text-zinc-200 transition-colors"
                                      title="Reabrir Pesquisa"
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setPurchaseModalItem(item)}
                                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-1.5 text-[#10b981] hover:bg-emerald-500/20 transition-colors"
                                      title="Marcar como Comprado"
                                    >
                                      <ShoppingBag className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOfferModalState({
                                        open: true,
                                        item,
                                        editing: null,
                                      })
                                    }
                                    className="rounded-lg border border-[#27272a] bg-[#09090b] p-1.5 text-zinc-400 hover:text-zinc-100 transition-colors"
                                    title="Adicionar Oferta"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setItemModalState({
                                        open: true,
                                        editing: item,
                                      })
                                    }
                                    className="rounded-lg border border-[#27272a] bg-[#09090b] p-1.5 text-zinc-400 hover:text-zinc-100 transition-colors"
                                    title="Editar Item"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Modals with AnimatePresence */}
      <AnimatePresence>
        {listModalState.open && (
          <ListModal
            initialList={listModalState.editing}
            onClose={() => setListModalState({ open: false, editing: null })}
            onSubmit={handleSaveList}
          />
        )}

        {itemModalState.open && (
          <ItemModal
            initialItem={itemModalState.editing}
            onClose={() => setItemModalState({ open: false, editing: null })}
            onSubmit={handleSaveItem}
          />
        )}

        {offerModalState.open && offerModalState.item && (
          <OfferModal
            itemName={offerModalState.item.name}
            initialOffer={offerModalState.editing}
            onClose={() =>
              setOfferModalState({ open: false, item: null, editing: null })
            }
            onSubmit={handleSaveOffer}
          />
        )}

        {purchaseModalItem && (
          <PurchaseModal
            item={purchaseModalItem}
            onClose={() => setPurchaseModalItem(null)}
            onConfirm={handleConfirmPurchase}
          />
        )}

        {deleteTarget && (
          <ConfirmDeleteModal
            title={deleteTarget.title}
            description={deleteTarget.description}
            onClose={() => setDeleteTarget(null)}
            onConfirm={handleConfirmDelete}
          />
        )}
      </AnimatePresence>

      {/* Animated Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-[#27272a] bg-[#18181b]/95 backdrop-blur-md px-4 py-3 shadow-2xl"
          >
            <p
              className={`text-xs sm:text-sm font-medium ${
                toast.tone === "error"
                  ? "text-red-400"
                  : toast.tone === "success"
                  ? "text-[#10b981]"
                  : "text-blue-300"
              }`}
            >
              {toast.message}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
