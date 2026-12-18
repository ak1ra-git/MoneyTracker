"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  History,
  Layers,
  PiggyBank,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  calcNetPrice,
  formatBRL,
  formatShortDate,
  sortOffersByNetPrice,
  type ItemDTO,
  type OfferDTO,
} from "@/lib/types";
import { PriceSparkline } from "./VisualWidgets";

interface ItemCardProps {
  item: ItemDTO;
  index?: number;
  onEditItem: (item: ItemDTO) => void;
  onDeleteItem: (item: ItemDTO) => void;
  onAddOffer: (item: ItemDTO) => void;
  onEditOffer: (item: ItemDTO, offer: OfferDTO) => void;
  onDeleteOffer: (item: ItemDTO, offer: OfferDTO) => void;
  onOpenPurchaseModal: (item: ItemDTO) => void;
  onReopenItem: (item: ItemDTO) => void;
  onOpenAllLinks: (item: ItemDTO) => void;
}

const PRIORITY_STYLES = {
  ALTA: {
    label: "Alta",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  },
  MEDIA: {
    label: "Média",
    className: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  },
  BAIXA: {
    label: "Baixa",
    className: "border-zinc-700 bg-zinc-800/80 text-zinc-400",
  },
} as const;

function formatPercentDelta(current: number, previous: number): string {
  if (previous <= 0) return "0,0%";
  const pct = ((current - previous) / previous) * 100;
  const formatted = Math.abs(pct).toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (pct < -0.05) return `-${formatted}%`;
  if (pct > 0.05) return `+${formatted}%`;
  return "0,0%";
}

export function ItemCard({
  item,
  index = 0,
  onEditItem,
  onDeleteItem,
  onAddOffer,
  onEditOffer,
  onDeleteOffer,
  onOpenPurchaseModal,
  onReopenItem,
  onOpenAllLinks,
}: ItemCardProps) {
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<
    Record<string, boolean>
  >({});

  const sortedOffers = sortOffersByNetPrice(item.offers);
  const bestOffer = sortedOffers[0] ?? null;
  const worstOffer =
    sortedOffers.length > 1 ? sortedOffers[sortedOffers.length - 1] : null;

  const bestNetPrice = bestOffer
    ? calcNetPrice(
        bestOffer.cashPrice,
        bestOffer.shippingCost,
        bestOffer.couponDiscount
      )
    : null;

  const worstNetPrice = worstOffer
    ? calcNetPrice(
        worstOffer.cashPrice,
        worstOffer.shippingCost,
        worstOffer.couponDiscount
      )
    : null;

  const savingsAmount =
    bestNetPrice !== null &&
    worstNetPrice !== null &&
    worstNetPrice - bestNetPrice > 0.01
      ? worstNetPrice - bestNetPrice
      : 0;

  const isPurchased = item.status === "COMPRADO";
  const priorityStyle = PRIORITY_STYLES[item.priority];

  function toggleHistory(offerId: string) {
    setExpandedHistoryIds((prev) => ({ ...prev, [offerId]: !prev[offerId] }));
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.04, 0.24),
        ease: [0.16, 1, 0.3, 1],
      }}
      className={`group relative overflow-hidden rounded-2xl border transition-all duration-200 bg-[#18181b]/95 shadow-lg shadow-black/20 ${
        isPurchased
          ? "border-emerald-500/35"
          : "border-[#27272a] hover:border-zinc-600/80"
      }`}
    >
      {/* Colored top accent strip */}
      <div
        className={`h-[3px] w-full ${
          isPurchased
            ? "bg-gradient-to-r from-[#10b981] via-emerald-400 to-teal-500"
            : item.priority === "ALTA"
            ? "bg-gradient-to-r from-[#3b82f6] via-blue-400 to-indigo-500"
            : "bg-gradient-to-r from-zinc-700 via-zinc-600 to-zinc-700"
        }`}
      />

      {/* Item Header */}
      <div className="p-4 sm:p-5 border-b border-[#27272a]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#27272a] bg-[#09090b] px-2.5 py-0.5 text-xs font-medium text-zinc-300">
                <Tag className="h-3 w-3 text-[#3b82f6]" />
                {item.category}
              </span>
              <span
                className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-medium ${priorityStyle.className}`}
              >
                Prioridade {priorityStyle.label}
              </span>
              {isPurchased ? (
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-[#10b981]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Comprado
                  {item.purchasedPrice !== null && (
                    <span className="tabular-nums ml-1">
                      • {formatBRL(item.purchasedPrice)}
                    </span>
                  )}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-xs font-medium text-[#3b82f6]">
                  Pesquisando
                </span>
              )}

              {savingsAmount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium tabular-nums text-emerald-300">
                  <PiggyBank className="h-3 w-3 text-[#10b981]" />
                  Economia de {formatBRL(savingsAmount)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="text-lg font-semibold text-zinc-100 break-words">
                {item.name}
              </h3>
              {bestNetPrice !== null && (
                <span className="text-sm text-zinc-400">
                  Menor líquido:{" "}
                  <strong className="tabular-nums text-[#10b981]">
                    {formatBRL(bestNetPrice)}
                  </strong>
                </span>
              )}
            </div>

            {item.notes && (
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                {item.notes}
              </p>
            )}
          </div>

          {/* Item Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {sortedOffers.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenAllLinks(item)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-[#3b82f6]/60 hover:text-blue-300 transition-colors"
                title="Abrir todos os links cadastrados desta peça em novas abas"
              >
                <Layers className="h-3.5 w-3.5 text-[#3b82f6]" />
                Abrir todos os links ({sortedOffers.length})
              </button>
            )}

            {isPurchased ? (
              <button
                type="button"
                onClick={() => onReopenItem(item)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reabrir Pesquisa
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenPurchaseModal(item)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#10b981]/15 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-[#10b981] hover:bg-[#10b981]/25 transition-colors"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Marcar como Comprado
              </button>
            )}

            <button
              type="button"
              onClick={() => onAddOffer(item)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3b82f6] px-3 py-2 text-xs font-medium text-white hover:bg-blue-500 shadow-sm shadow-blue-500/20 transition-all active:scale-[0.98]"
            >
              <Plus className="h-3.5 w-3.5" />
              Oferta
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEditItem(item)}
                className="rounded-xl border border-[#27272a] bg-[#09090b] p-2 text-zinc-400 hover:text-zinc-100 hover:border-zinc-600 transition-colors"
                aria-label="Editar item"
                title="Editar item"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteItem(item)}
                className="rounded-xl border border-[#27272a] bg-[#09090b] p-2 text-zinc-400 hover:text-red-400 hover:border-red-500/40 transition-colors"
                aria-label="Excluir item"
                title="Excluir item"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Offers Comparison List */}
      <div className="p-4 sm:p-5">
        {sortedOffers.length === 0 ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-dashed border-[#27272a] bg-[#09090b]/50 px-4 py-5 text-center sm:text-left">
            <div>
              <p className="text-sm font-medium text-zinc-300">
                Nenhuma oferta cadastrada ainda
              </p>
              <p className="text-xs text-zinc-500">
                Adicione links de lojas para comparar o menor preço líquido.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAddOffer(item)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3b82f6]/40 bg-[#3b82f6]/10 px-3.5 py-2 text-xs font-medium text-blue-300 hover:bg-[#3b82f6]/20 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar primeira oferta
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedOffers.map((offer, idx) => {
              const isBest = idx === 0;
              const currentNet = calcNetPrice(
                offer.cashPrice,
                offer.shippingCost,
                offer.couponDiscount
              );
              const isHistoryOpen = Boolean(expandedHistoryIds[offer.id]);
              const historyCount = offer.priceHistory.length;

              const latestHistorical = offer.priceHistory[0] ?? null;
              const latestDelta = latestHistorical
                ? currentNet - latestHistorical.netPrice
                : 0;
              const latestDeltaLabel = latestHistorical
                ? formatPercentDelta(currentNet, latestHistorical.netPrice)
                : null;

              // Chronological array for sparkline: oldest -> newest -> current
              const sparklineValues = [
                ...[...offer.priceHistory]
                  .reverse()
                  .map((h) => h.netPrice),
                currentNet,
              ];

              return (
                <div
                  key={offer.id}
                  className={`rounded-xl border transition-all ${
                    isBest
                      ? "border-emerald-500/45 bg-emerald-500/[0.06] shadow-[0_0_0_1px_rgba(16,185,129,0.12)]"
                      : "border-[#27272a] bg-[#09090b]/80 hover:border-zinc-700"
                  }`}
                >
                  <div className="p-3.5 sm:p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    {/* Store & Breakdown */}
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={offer.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-100 hover:text-[#3b82f6] transition-colors"
                        >
                          <span>{offer.storeName}</span>
                          <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
                        </a>

                        {isBest && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#10b981] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-950 shadow-sm shadow-emerald-500/30">
                            <Sparkles className="h-3 w-3" />
                            MELHOR PREÇO
                          </span>
                        )}

                        {latestDeltaLabel && latestHistorical && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                              latestDelta < -0.01
                                ? "bg-emerald-500/15 text-[#10b981]"
                                : latestDelta > 0.01
                                ? "bg-red-500/15 text-red-400"
                                : "bg-zinc-800 text-zinc-400"
                            }`}
                          >
                            {latestDelta < -0.01 ? (
                              <TrendingDown className="h-3 w-3" />
                            ) : latestDelta > 0.01 ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : null}
                            {latestDeltaLabel} vs anterior
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400 tabular-nums">
                        <span>À vista: {formatBRL(offer.cashPrice)}</span>
                        <span>
                          Frete:{" "}
                          {offer.shippingCost === 0 ? (
                            <span className="text-emerald-400">Grátis</span>
                          ) : (
                            formatBRL(offer.shippingCost)
                          )}
                        </span>
                        {offer.couponDiscount > 0 && (
                          <span className="text-emerald-400">
                            Cupom: −{formatBRL(offer.couponDiscount)}
                          </span>
                        )}
                        {offer.installmentPrice !== null && (
                          <span className="text-zinc-500">
                            Parcelado: {formatBRL(offer.installmentPrice)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Sparkline + Net Price + Offer Controls */}
                    <div className="flex flex-wrap items-center justify-between md:justify-end gap-3.5 pt-2 md:pt-0 border-t border-[#27272a]/70 md:border-t-0">
                      {sparklineValues.length >= 2 && (
                        <div
                          className="hidden sm:flex items-center rounded-lg border border-[#27272a]/80 bg-[#18181b]/70 px-2 py-1"
                          title="Tendência de preço líquido"
                        >
                          <PriceSparkline
                            values={sparklineValues}
                            width={72}
                            height={22}
                          />
                        </div>
                      )}

                      <div className="text-left md:text-right">
                        <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                          Preço líquido
                        </p>
                        <p
                          className={`text-lg font-bold tabular-nums ${
                            isBest ? "text-[#10b981]" : "text-zinc-100"
                          }`}
                        >
                          {formatBRL(currentNet)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleHistory(offer.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            isHistoryOpen
                              ? "border-[#3b82f6]/50 bg-[#3b82f6]/15 text-blue-300"
                              : "border-[#27272a] bg-[#18181b] text-zinc-300 hover:border-zinc-600"
                          }`}
                          aria-expanded={isHistoryOpen}
                        >
                          <History className="h-3.5 w-3.5" />
                          <span>Histórico ({historyCount})</span>
                          {isHistoryOpen ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditOffer(item, offer)}
                          className="rounded-lg border border-[#27272a] bg-[#18181b] p-1.5 text-zinc-400 hover:text-zinc-100 hover:border-zinc-600 transition-colors"
                          aria-label="Editar oferta"
                          title="Editar oferta"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteOffer(item, offer)}
                          className="rounded-lg border border-[#27272a] bg-[#18181b] p-1.5 text-zinc-400 hover:text-red-400 hover:border-red-500/40 transition-colors"
                          aria-label="Excluir oferta"
                          title="Excluir oferta"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Animated Expandable Price History Accordion */}
                  <AnimatePresence initial={false}>
                    {isHistoryOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-[#27272a] bg-[#09090b]/90 px-4 py-3.5 rounded-b-xl space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                              <History className="h-3.5 w-3.5 text-[#3b82f6]" />
                              Linha do Tempo de Preços — {offer.storeName}
                            </span>
                            <div className="flex items-center gap-3">
                              {sparklineValues.length >= 2 && (
                                <PriceSparkline
                                  values={sparklineValues}
                                  width={120}
                                  height={28}
                                  showDots
                                />
                              )}
                              <span className="text-[11px] text-zinc-500">
                                Atualizado em {formatShortDate(offer.updatedAt)}
                              </span>
                            </div>
                          </div>

                          {historyCount === 0 ? (
                            <p className="text-xs text-zinc-500 py-1">
                              Ainda não há alterações registradas. Ao editar
                              preço à vista, frete ou cupom desta oferta, o
                              valor anterior será salvo aqui automaticamente.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {(() => {
                                const points = [
                                  {
                                    id: "current",
                                    netPrice: currentNet,
                                    recordedAt: offer.updatedAt,
                                    isCurrent: true,
                                  },
                                  ...offer.priceHistory.map((h) => ({
                                    ...h,
                                    isCurrent: false,
                                  })),
                                ];

                                return points.map((pt, pIdx) => {
                                  const olderPoint = points[pIdx + 1] ?? null;
                                  const diff = olderPoint
                                    ? pt.netPrice - olderPoint.netPrice
                                    : 0;
                                  const pctStr = olderPoint
                                    ? formatPercentDelta(
                                        pt.netPrice,
                                        olderPoint.netPrice
                                      )
                                    : null;

                                  return (
                                    <div
                                      key={pt.id}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#27272a]/80 bg-[#18181b]/70 px-3 py-2 text-xs"
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <span
                                          className={`h-2 w-2 rounded-full ${
                                            pt.isCurrent
                                              ? "bg-[#3b82f6]"
                                              : "bg-zinc-600"
                                          }`}
                                        />
                                        <span className="text-zinc-400 tabular-nums">
                                          {pt.isCurrent
                                            ? "Preço Atual"
                                            : formatShortDate(pt.recordedAt)}
                                        </span>
                                        {pt.isCurrent && (
                                          <span className="text-[10px] text-zinc-500">
                                            ({formatShortDate(pt.recordedAt)})
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-2.5 tabular-nums">
                                        {pctStr && olderPoint && (
                                          <span
                                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                              diff < -0.01
                                                ? "bg-emerald-500/15 text-[#10b981]"
                                                : diff > 0.01
                                                ? "bg-red-500/15 text-red-400"
                                                : "bg-zinc-800 text-zinc-400"
                                            }`}
                                          >
                                            {diff < -0.01 ? (
                                              <TrendingDown className="h-3 w-3" />
                                            ) : diff > 0.01 ? (
                                              <TrendingUp className="h-3 w-3" />
                                            ) : null}
                                            {pctStr}
                                          </span>
                                        )}
                                        <span
                                          className={`font-semibold ${
                                            pt.isCurrent
                                              ? "text-zinc-100"
                                              : "text-zinc-300"
                                          }`}
                                        >
                                          {formatBRL(pt.netPrice)}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                });
                              })()}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.article>
  );
}
