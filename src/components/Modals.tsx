"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Link as LinkIcon,
  Plus,
  ShoppingBag,
  X,
} from "lucide-react";
import {
  calcNetPrice,
  formatBRL,
  sortOffersByNetPrice,
  type ItemDTO,
  type ListDTO,
  type OfferDTO,
  type Priority,
} from "@/lib/types";

const CATEGORY_PRESETS = [
  "Hardware",
  "Periféricos",
  "Áudio",
  "Monitores",
  "Armazenamento",
  "Refrigeração",
  "Mobiliário",
];

const STORE_PRESETS = [
  "KaBuM!",
  "Pichau",
  "Terabyte",
  "Amazon",
  "AliExpress",
  "Mercado Livre",
];

interface ModalBackdropProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalBackdrop({
  title,
  subtitle,
  onClose,
  children,
}: ModalBackdropProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#27272a] bg-[#18181b] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#27272a] bg-[#18181b]/95 backdrop-blur px-5 py-4">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-zinc-100">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-zinc-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors"
            aria-label="Fechar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 List Modal                                 */
/* -------------------------------------------------------------------------- */

interface ListModalProps {
  initialList?: ListDTO | null;
  onClose: () => void;
  onSubmit: (data: { name: string; budgetLimit: number | null }) => Promise<void>;
}

export function ListModal({ initialList, onClose, onSubmit }: ListModalProps) {
  const [name, setName] = useState(initialList?.name ?? "");
  const [budgetStr, setBudgetStr] = useState(
    initialList?.budgetLimit !== null && initialList?.budgetLimit !== undefined
      ? String(initialList.budgetLimit)
      : ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Informe um nome para a lista.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const parsedBudget =
        budgetStr.trim() === "" ? null : Number(budgetStr.replace(",", "."));
      if (parsedBudget !== null && (!Number.isFinite(parsedBudget) || parsedBudget < 0)) {
        setError("Meta de orçamento inválida.");
        setSaving(false);
        return;
      }
      await onSubmit({ name: name.trim(), budgetLimit: parsedBudget });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar lista.");
      setSaving(false);
    }
  }

  return (
    <ModalBackdrop
      title={initialList ? "Editar Lista" : "Nova Lista de Compras"}
      subtitle="Organize um projeto como Setup 2027, Stream & Áudio ou Upgrade."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Nome da Lista *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Setup 2027"
            className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#3b82f6] focus:outline-none"
            autoFocus
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Meta de Orçamento (R$, opcional)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={budgetStr}
            onChange={(e) => setBudgetStr(e.target.value)}
            placeholder="Ex: 15000.00"
            className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm tabular-nums text-zinc-100 placeholder:text-zinc-500 focus:border-[#3b82f6] focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-zinc-500">
            Deixe em branco se não quiser definir um limite de orçamento.
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto rounded-xl border border-[#27272a] px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto rounded-xl bg-[#3b82f6] px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
          >
            {saving ? "Salvando..." : initialList ? "Salvar Alterações" : "Criar Lista"}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Item Modal                                 */
/* -------------------------------------------------------------------------- */

interface ItemModalProps {
  initialItem?: ItemDTO | null;
  onClose: () => void;
  onSubmit: (data: {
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
  }) => Promise<void>;
}

export function ItemModal({ initialItem, onClose, onSubmit }: ItemModalProps) {
  const [name, setName] = useState(initialItem?.name ?? "");
  const [category, setCategory] = useState(initialItem?.category ?? "Hardware");
  const [priority, setPriority] = useState<Priority>(
    initialItem?.priority ?? "ALTA"
  );
  const [notes, setNotes] = useState(initialItem?.notes ?? "");

  // Optional initial offer when creating a new item
  const [includeOffer, setIncludeOffer] = useState(false);
  const [storeName, setStoreName] = useState("KaBuM!");
  const [url, setUrl] = useState("");
  const [cashPrice, setCashPrice] = useState("");
  const [installmentPrice, setInstallmentPrice] = useState("");
  const [shippingCost, setShippingCost] = useState("0");
  const [couponDiscount, setCouponDiscount] = useState("0");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Informe o nome da peça ou produto.");
      return;
    }

    if (!initialItem && includeOffer) {
      if (!storeName.trim() || !url.trim() || !cashPrice.trim()) {
        setError("Preencha loja, URL e preço à vista da oferta inicial.");
        return;
      }
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        category: category.trim() || "Hardware",
        priority,
        notes: notes.trim() || null,
        ...(!initialItem && includeOffer
          ? {
              initialOffer: {
                storeName: storeName.trim(),
                url: url.trim(),
                cashPrice: Number(cashPrice.replace(",", ".")),
                installmentPrice:
                  installmentPrice.trim() === ""
                    ? null
                    : Number(installmentPrice.replace(",", ".")),
                shippingCost: Number(shippingCost.replace(",", ".") || 0),
                couponDiscount: Number(couponDiscount.replace(",", ".") || 0),
              },
            }
          : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar item.");
      setSaving(false);
    }
  }

  return (
    <ModalBackdrop
      title={initialItem ? "Editar Item" : "Adicionar Peça / Produto"}
      subtitle="Cadastre o item que deseja monitorar e comparar ofertas."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Nome do Produto / Peça *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Placa de Vídeo RTX 5070 Ti"
            className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#3b82f6] focus:outline-none"
            autoFocus
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Categoria
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              list="category-presets"
              placeholder="Ex: Hardware"
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#3b82f6] focus:outline-none"
            />
            <datalist id="category-presets">
              {CATEGORY_PRESETS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Prioridade
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
            >
              <option value="ALTA">Alta</option>
              <option value="MEDIA">Média</option>
              <option value="BAIXA">Baixa</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Observações (opcional)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Especificações desejadas, modelo exato, garantia..."
            className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#3b82f6] focus:outline-none resize-none"
          />
        </div>

        {!initialItem && (
          <div className="rounded-xl border border-[#27272a] bg-[#09090b]/60 p-3.5">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                <Plus className="h-4 w-4 text-[#3b82f6]" />
                Já adicionar primeira oferta de loja
              </span>
              <input
                type="checkbox"
                checked={includeOffer}
                onChange={(e) => setIncludeOffer(e.target.checked)}
                className="h-4 w-4 accent-[#3b82f6] rounded"
              />
            </label>

            {includeOffer && (
              <div className="mt-3 pt-3 border-t border-[#27272a] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Loja *
                    </label>
                    <input
                      type="text"
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      list="store-presets-item"
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
                    />
                    <datalist id="store-presets-item">
                      {STORE_PRESETS.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Preço à Vista (R$) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={cashPrice}
                      onChange={(e) => setCashPrice(e.target.value)}
                      placeholder="1299.90"
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm tabular-nums text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    URL da Oferta *
                  </label>
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://www.kabum.com.br/..."
                    className="w-full rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Parcelado (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={installmentPrice}
                      onChange={(e) => setInstallmentPrice(e.target.value)}
                      placeholder="Opcional"
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm tabular-nums text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Frete (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={shippingCost}
                      onChange={(e) => setShippingCost(e.target.value)}
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm tabular-nums text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Cupom (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={couponDiscount}
                      onChange={(e) => setCouponDiscount(e.target.value)}
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181b] px-3 py-2 text-sm tabular-nums text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto rounded-xl border border-[#27272a] px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto rounded-xl bg-[#3b82f6] px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
          >
            {saving
              ? "Salvando..."
              : initialItem
              ? "Salvar Alterações"
              : "Adicionar Item"}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Offer Modal                                */
/* -------------------------------------------------------------------------- */

interface OfferModalProps {
  itemName: string;
  initialOffer?: OfferDTO | null;
  onClose: () => void;
  onSubmit: (data: {
    storeName: string;
    url: string;
    cashPrice: number;
    installmentPrice: number | null;
    shippingCost: number;
    couponDiscount: number;
  }) => Promise<void>;
}

export function OfferModal({
  itemName,
  initialOffer,
  onClose,
  onSubmit,
}: OfferModalProps) {
  const [storeName, setStoreName] = useState(initialOffer?.storeName ?? "KaBuM!");
  const [url, setUrl] = useState(initialOffer?.url ?? "");
  const [cashPrice, setCashPrice] = useState(
    initialOffer ? String(initialOffer.cashPrice) : ""
  );
  const [installmentPrice, setInstallmentPrice] = useState(
    initialOffer?.installmentPrice !== null &&
      initialOffer?.installmentPrice !== undefined
      ? String(initialOffer.installmentPrice)
      : ""
  );
  const [shippingCost, setShippingCost] = useState(
    initialOffer ? String(initialOffer.shippingCost) : "0"
  );
  const [couponDiscount, setCouponDiscount] = useState(
    initialOffer ? String(initialOffer.couponDiscount) : "0"
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedCash = Number(cashPrice.replace(",", ".")) || 0;
  const parsedShipping = Number(shippingCost.replace(",", ".")) || 0;
  const parsedCoupon = Number(couponDiscount.replace(",", ".")) || 0;
  const previewNet = calcNetPrice(parsedCash, parsedShipping, parsedCoupon);

  const willRecordHistory =
    Boolean(initialOffer) &&
    (parsedCash !== initialOffer!.cashPrice ||
      parsedShipping !== initialOffer!.shippingCost ||
      parsedCoupon !== initialOffer!.couponDiscount);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!storeName.trim() || !url.trim() || !cashPrice.trim()) {
      setError("Preencha loja, link e preço à vista.");
      return;
    }

    const cash = Number(cashPrice.replace(",", "."));
    const shipping = Number(shippingCost.replace(",", ".") || 0);
    const coupon = Number(couponDiscount.replace(",", ".") || 0);
    const installment =
      installmentPrice.trim() === ""
        ? null
        : Number(installmentPrice.replace(",", "."));

    if (
      !Number.isFinite(cash) ||
      cash < 0 ||
      !Number.isFinite(shipping) ||
      shipping < 0 ||
      !Number.isFinite(coupon) ||
      coupon < 0 ||
      (installment !== null && (!Number.isFinite(installment) || installment < 0))
    ) {
      setError("Informe valores numéricos válidos.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        storeName: storeName.trim(),
        url: url.trim(),
        cashPrice: cash,
        installmentPrice: installment,
        shippingCost: shipping,
        couponDiscount: coupon,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar oferta.");
      setSaving(false);
    }
  }

  return (
    <ModalBackdrop
      title={initialOffer ? "Editar Oferta" : "Adicionar Oferta de Loja"}
      subtitle={itemName}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Loja *
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {STORE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setStoreName(preset)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                  storeName === preset
                    ? "border-[#3b82f6] bg-[#3b82f6]/15 text-blue-300"
                    : "border-[#27272a] bg-[#09090b] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="Nome da loja"
            className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Link do Produto (URL) *
          </label>
          <div className="relative">
            <LinkIcon className="absolute left-3.5 top-3 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.kabum.com.br/produto/..."
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-10 pr-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#3b82f6] focus:outline-none"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Preço à Vista (PIX/Boleto) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              value={cashPrice}
              onChange={(e) => setCashPrice(e.target.value)}
              placeholder="1299.90"
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm tabular-nums text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Preço Parcelado (opcional)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              value={installmentPrice}
              onChange={(e) => setInstallmentPrice(e.target.value)}
              placeholder="1449.90"
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm tabular-nums text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Frete (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              value={shippingCost}
              onChange={(e) => setShippingCost(e.target.value)}
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm tabular-nums text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Desconto de Cupom (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              value={couponDiscount}
              onChange={(e) => setCouponDiscount(e.target.value)}
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-sm tabular-nums text-zinc-100 focus:border-[#3b82f6] focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-300">
              Preço Líquido Calculado
            </p>
            <p className="text-[11px] text-emerald-400/75">
              À vista + Frete − Cupom
            </p>
          </div>
          <p className="text-lg font-bold tabular-nums text-[#10b981]">
            {formatBRL(previewNet)}
          </p>
        </div>

        {willRecordHistory && (
          <div className="flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-300">
            <History className="h-4 w-4 shrink-0" />
            <span>
              O valor líquido anterior (
              <strong className="tabular-nums">
                {formatBRL(
                  calcNetPrice(
                    initialOffer!.cashPrice,
                    initialOffer!.shippingCost,
                    initialOffer!.couponDiscount
                  )
                )}
              </strong>
              ) será salvo automaticamente no histórico.
            </span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto rounded-xl border border-[#27272a] px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto rounded-xl bg-[#3b82f6] px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
          >
            {saving
              ? "Salvando..."
              : initialOffer
              ? "Salvar Oferta"
              : "Adicionar Oferta"}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Purchase Modal                               */
/* -------------------------------------------------------------------------- */

interface PurchaseModalProps {
  item: ItemDTO;
  onClose: () => void;
  onConfirm: (purchasedPrice: number) => Promise<void>;
}

export function PurchaseModal({ item, onClose, onConfirm }: PurchaseModalProps) {
  const sortedOffers = sortOffersByNetPrice(item.offers);
  const firstOfferNet =
    sortedOffers.length > 0
      ? calcNetPrice(
          sortedOffers[0].cashPrice,
          sortedOffers[0].shippingCost,
          sortedOffers[0].couponDiscount
        )
      : 0;

  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    sortedOffers[0]?.id ?? "custom"
  );
  const [finalPrice, setFinalPrice] = useState<string>(
    item.purchasedPrice !== null
      ? String(item.purchasedPrice)
      : sortedOffers.length > 0
      ? String(firstOfferNet)
      : ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function selectOffer(offer: OfferDTO) {
    setSelectedOfferId(offer.id);
    const net = calcNetPrice(
      offer.cashPrice,
      offer.shippingCost,
      offer.couponDiscount
    );
    setFinalPrice(String(net));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(finalPrice.replace(",", "."));
    if (!finalPrice.trim() || !Number.isFinite(numeric) || numeric < 0) {
      setError("Informe um valor final válido.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onConfirm(numeric);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao registrar compra.");
      setSaving(false);
    }
  }

  return (
    <ModalBackdrop
      title="Marcar como Comprado"
      subtitle={`Registrar compra de: ${item.name}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        {sortedOffers.length > 0 && (
          <div>
            <p className="text-xs font-medium text-zinc-300 mb-2">
              Escolha a oferta comprada:
            </p>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {sortedOffers.map((offer, idx) => {
                const net = calcNetPrice(
                  offer.cashPrice,
                  offer.shippingCost,
                  offer.couponDiscount
                );
                const selected = selectedOfferId === offer.id;
                return (
                  <button
                    key={offer.id}
                    type="button"
                    onClick={() => selectOffer(offer)}
                    className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      selected
                        ? "border-[#10b981] bg-emerald-500/10"
                        : "border-[#27272a] bg-[#09090b] hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ShoppingBag
                        className={`h-4 w-4 shrink-0 ${
                          selected ? "text-[#10b981]" : "text-zinc-500"
                        }`}
                      />
                      <div className="truncate">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-zinc-100">
                            {offer.storeName}
                          </span>
                          {idx === 0 && (
                            <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#10b981]">
                              MELHOR PREÇO
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500 truncate">
                          À vista {formatBRL(offer.cashPrice)}
                          {offer.shippingCost > 0
                            ? ` + ${formatBRL(offer.shippingCost)} frete`
                            : ""}
                          {offer.couponDiscount > 0
                            ? ` − ${formatBRL(offer.couponDiscount)} cupom`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold tabular-nums text-zinc-100 ml-3 shrink-0">
                      {formatBRL(net)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Valor Final Pago (R$) *
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={finalPrice}
            onChange={(e) => {
              setSelectedOfferId("custom");
              setFinalPrice(e.target.value);
            }}
            placeholder="0.00"
            className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-base font-semibold tabular-nums text-[#10b981] focus:border-[#10b981] focus:outline-none"
            required
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto rounded-xl border border-[#27272a] px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#10b981] px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors"
          >
            <CheckCircle2 className="h-4 w-4" />
            {saving ? "Confirmando..." : "Confirmar Compra"}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Confirm Delete Modal                            */
/* -------------------------------------------------------------------------- */

interface ConfirmDeleteModalProps {
  title: string;
  description: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  title,
  description,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const [deleting, setDeleting] = useState(false);

  async function handleConfirm() {
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      setDeleting(false);
    }
  }

  return (
    <ModalBackdrop title={title} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5">
          <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
          <p className="text-sm text-zinc-200">{description}</p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto rounded-xl border border-[#27272a] px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="w-full sm:w-auto rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50 transition-colors"
          >
            {deleting ? "Excluindo..." : "Sim, Excluir"}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}
