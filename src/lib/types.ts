export type Priority = "ALTA" | "MEDIA" | "BAIXA";
export type ItemStatus = "PESQUISANDO" | "COMPRADO";
export type StorageMode = "postgres" | "local";

export interface PriceHistoryDTO {
  id: string;
  offerId: string;
  netPrice: number;
  recordedAt: string;
}

export interface OfferDTO {
  id: string;
  itemId: string;
  storeName: string;
  url: string;
  cashPrice: number;
  installmentPrice: number | null;
  shippingCost: number;
  couponDiscount: number;
  updatedAt: string;
  priceHistory: PriceHistoryDTO[];
}

export interface ItemDTO {
  id: string;
  listId: string;
  name: string;
  category: string;
  priority: Priority;
  status: ItemStatus;
  purchasedPrice: number | null;
  notes: string | null;
  createdAt: string;
  offers: OfferDTO[];
}

export interface ListDTO {
  id: string;
  name: string;
  budgetLimit: number | null;
  createdAt: string;
  items: ItemDTO[];
}

export interface ListsResponse {
  lists: ListDTO[];
  storageMode: StorageMode;
}

export interface BackupPriceHistory {
  netPrice: number;
  recordedAt: string;
}

export interface BackupOffer {
  storeName: string;
  url: string;
  cashPrice: number;
  installmentPrice: number | null;
  shippingCost: number;
  couponDiscount: number;
  priceHistory?: BackupPriceHistory[];
}

export interface BackupItem {
  name: string;
  category: string;
  priority: Priority;
  status: ItemStatus;
  purchasedPrice: number | null;
  notes: string | null;
  offers: BackupOffer[];
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  list: {
    name: string;
    budgetLimit: number | null;
    items: BackupItem[];
  };
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calcNetPrice(
  cashPrice: number,
  shippingCost = 0,
  couponDiscount = 0
): number {
  return Math.max(0, roundCurrency(cashPrice + shippingCost - couponDiscount));
}

export function sortOffersByNetPrice(offers: OfferDTO[]): OfferDTO[] {
  return [...offers].sort((a, b) => {
    const netA = calcNetPrice(a.cashPrice, a.shippingCost, a.couponDiscount);
    const netB = calcNetPrice(b.cashPrice, b.shippingCost, b.couponDiscount);
    return netA - netB;
  });
}

export function getItemLowestNetPrice(item: ItemDTO): number | null {
  if (item.offers.length === 0) return null;
  const sorted = sortOffersByNetPrice(item.offers);
  const best = sorted[0];
  return calcNetPrice(best.cashPrice, best.shippingCost, best.couponDiscount);
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
