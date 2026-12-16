"use client";

import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Edit3,
  FolderPlus,
  HardDrive,
  PackageOpen,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import {
  formatBRL,
  getItemLowestNetPrice,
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

interface GearTrackerAppProps {
  initialLists: ListDTO[];
  initialStorageMode: StorageMode;
}

type StatusFilter = "TODOS" | "PESQUISANDO" | "COMPRADO";

interface ToastState {
  id: number;
  message: string;
  tone: "success" | "info" | "error";
}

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

  // Filters
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("TODOS");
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function showToast(
    message: string,
    tone: ToastState["tone"] = "success"
  ) {
    const id = Date.now();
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

  // Real-time KPIs
  const kpis = useMemo(() => {
    if (!activeList) {
      return {
        totalEstimado: 0,
        jaInvestido: 0,
        faltaInvestir: 0,
        purchasedCount: 0,
        researchingCount: 0,
        budgetPercent: 0,
        isOverBudget: false,
      };
    }

    let totalEstimado = 0;
    let jaInvestido = 0;
    let purchasedCount = 0;
    let researchingCount = 0;

    for (const item of activeList.items) {
      const lowestNet = getItemLowestNetPrice(item);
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
      }
    }

    const faltaInvestir = Math.max(0, totalEstimado - jaInvestido);
    const budgetLimit = activeList.budgetLimit;
    const budgetPercent =
      budgetLimit && budgetLimit > 0 ? (totalEstimado / budgetLimit) * 100 : 0;
    const isOverBudget =
      budgetLimit !== null && budgetLimit > 0 && totalEstimado > budgetLimit;

    return {
      totalEstimado,
      jaInvestido,
      faltaInvestir,
      purchasedCount,
      researchingCount,
      budgetPercent,
      isOverBudget,
    };
  }, [activeList]);

  // Filtered items
  const filteredItems = useMemo(() => {
    if (!activeList) return [];
    const query = searchQuery.trim().toLowerCase();

    return activeList.items.filter((item) => {
      if (statusFilter !== "TODOS" && item.status !== statusFilter) {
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
  }, [activeList, statusFilter, searchQuery]);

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
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#27272a] bg-[#09090b]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3b82f6]/15 border border-[#3b82f6]/40 text-[#3b82f6]">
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

        {/* Lists Tabs Bar */}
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
                    setSearchQuery("");
                  }}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium border transition-colors ${
                    isActive
                      ? "border-[#3b82f6] bg-[#3b82f6]/15 text-white"
                      : "border-[#27272a] bg-[#18181b] text-zinc-400 hover:text-zinc-200 hover:border-zinc-700"
                  }`}
                >
                  <span>{list.name}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[11px] tabular-nums ${
                      isActive
                        ? "bg-[#3b82f6]/25 text-blue-200"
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

          {activeList && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setListModalState({ open: true, editing: activeList })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-600 transition-colors"
              >
                <Edit3 className="h-3 w-3" />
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
                className="inline-flex items-center gap-1 rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1.5 text-xs text-zinc-400 hover:text-red-400 hover:border-red-500/40 transition-colors"
              >
                <Trash2 className="h-3 w-3" />
                Excluir
              </button>
            </div>
          )}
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
            {/* KPI Summary Dashboard */}
            <section
              aria-label="Resumo da lista"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
            >
              {/* Total Estimado */}
              <div className="rounded-2xl border border-[#27272a] bg-[#18181b] p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">
                    Total Estimado (Menor Preço)
                  </span>
                  <span className="rounded-lg bg-[#3b82f6]/15 p-1.5 text-[#3b82f6]">
                    <ShoppingCart className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-zinc-100">
                  {formatBRL(kpis.totalEstimado)}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {activeList.items.length}{" "}
                  {activeList.items.length === 1 ? "item" : "itens"} na lista
                </p>
              </div>

              {/* Já Investido */}
              <div className="rounded-2xl border border-[#27272a] bg-[#18181b] p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">
                    Já Investido
                  </span>
                  <span className="rounded-lg bg-emerald-500/15 p-1.5 text-[#10b981]">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#10b981]">
                  {formatBRL(kpis.jaInvestido)}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {kpis.purchasedCount}{" "}
                  {kpis.purchasedCount === 1
                    ? "item comprado"
                    : "itens comprados"}
                </p>
              </div>

              {/* Falta Investir */}
              <div className="rounded-2xl border border-[#27272a] bg-[#18181b] p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">
                    Falta Investir
                  </span>
                  <span className="rounded-lg bg-zinc-800 p-1.5 text-zinc-300">
                    <Wallet className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-zinc-100">
                  {formatBRL(kpis.faltaInvestir)}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {kpis.researchingCount}{" "}
                  {kpis.researchingCount === 1
                    ? "item em pesquisa"
                    : "itens em pesquisa"}
                </p>
              </div>

              {/* Barra de Orçamento */}
              <div
                className={`rounded-2xl border p-4 sm:p-5 bg-[#18181b] ${
                  kpis.isOverBudget
                    ? "border-red-500/50"
                    : "border-[#27272a]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-400">
                    Orçamento da Lista
                  </span>
                  {activeList.budgetLimit !== null && (
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        kpis.isOverBudget ? "text-red-400" : "text-[#3b82f6]"
                      }`}
                    >
                      {kpis.budgetPercent.toFixed(1).replace(".", ",")}%
                    </span>
                  )}
                </div>

                {activeList.budgetLimit !== null &&
                activeList.budgetLimit > 0 ? (
                  <>
                    <div className="mt-2.5 flex items-baseline justify-between gap-2">
                      <p className="text-xl font-bold tabular-nums text-zinc-100">
                        {formatBRL(activeList.budgetLimit)}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setListModalState({ open: true, editing: activeList })
                        }
                        className="text-[11px] text-[#3b82f6] hover:underline"
                      >
                        Alterar
                      </button>
                    </div>

                    <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#09090b] border border-[#27272a]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          kpis.isOverBudget ? "bg-red-500" : "bg-[#3b82f6]"
                        }`}
                        style={{
                          width: `${Math.min(100, kpis.budgetPercent)}%`,
                        }}
                      />
                    </div>

                    <p
                      className={`mt-1.5 text-[11px] tabular-nums ${
                        kpis.isOverBudget ? "text-red-400" : "text-zinc-500"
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
                  <div className="mt-3 space-y-2">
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
            </section>

            {/* Filter & Search Toolbar */}
            <section className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-2">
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
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? "border-[#3b82f6] bg-[#3b82f6]/15 text-blue-300"
                          : "border-[#27272a] bg-[#18181b] text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className="rounded bg-zinc-800/80 px-1.5 py-0.5 text-[10px] tabular-nums text-zinc-300">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 md:max-w-lg md:justify-end">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-zinc-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por peça, categoria ou loja..."
                    className="w-full rounded-xl border border-[#27272a] bg-[#18181b] pl-10 pr-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#3b82f6] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setItemModalState({ open: true, editing: null })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3b82f6] px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  Novo Item
                </button>
              </div>
            </section>

            {/* Items List */}
            <section className="space-y-4">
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
                        setSearchQuery("");
                      }}
                      className="text-xs font-medium text-[#3b82f6] hover:underline"
                    >
                      Limpar filtros
                    </button>
                  )}
                </div>
              ) : (
                filteredItems.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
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
                ))
              )}
            </section>
          </>
        )}
      </main>

      {/* Modals */}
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

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-[#27272a] bg-[#18181b] px-4 py-3 shadow-2xl">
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
        </div>
      )}
    </div>
  );
}
