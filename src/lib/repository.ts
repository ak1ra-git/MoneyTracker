import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import type { Prisma } from "@prisma/client";
import { getPrismaClient } from "./prisma";
import { createInitialSeedLists } from "./seed-data";
import {
  calcNetPrice,
  roundCurrency,
  type BackupPayload,
  type ItemDTO,
  type ItemStatus,
  type ListDTO,
  type OfferDTO,
  type Priority,
  type StorageMode,
} from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "geartracker.json");

const globalStore = globalThis as unknown as {
  gearTrackerMemoryStore?: ListDTO[];
};

type PrismaListWithRelations = Prisma.ListGetPayload<{
  include: {
    items: {
      include: {
        offers: {
          include: {
            priceHistory: true;
          };
        };
      };
    };
  };
}>;

function toNum(val: unknown): number {
  if (typeof val === "number") return roundCurrency(val);
  if (val && typeof val === "object" && "toNumber" in val) {
    return roundCurrency((val as { toNumber: () => number }).toNumber());
  }
  const parsed = Number(val);
  return Number.isFinite(parsed) ? roundCurrency(parsed) : 0;
}

function toNullableNum(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  return toNum(val);
}

export function sanitizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    throw new Error("URL inválida ou protocolo não permitido.");
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function mapPrismaList(list: PrismaListWithRelations): ListDTO {
  return {
    id: list.id,
    name: list.name,
    budgetLimit: toNullableNum(list.budgetLimit),
    createdAt: list.createdAt.toISOString(),
    items: list.items.map((item) => ({
      id: item.id,
      listId: item.listId,
      name: item.name,
      category: item.category,
      priority: item.priority,
      status: item.status,
      purchasedPrice: toNullableNum(item.purchasedPrice),
      notes: item.notes,
      createdAt: item.createdAt.toISOString(),
      offers: item.offers.map((offer) => ({
        id: offer.id,
        itemId: offer.itemId,
        storeName: offer.storeName,
        url: offer.url,
        cashPrice: toNum(offer.cashPrice),
        installmentPrice: toNullableNum(offer.installmentPrice),
        shippingCost: toNum(offer.shippingCost),
        couponDiscount: toNum(offer.couponDiscount),
        updatedAt: offer.updatedAt.toISOString(),
        priceHistory: [...offer.priceHistory]
          .sort(
            (a, b) =>
              new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
          )
          .map((ph) => ({
            id: ph.id,
            offerId: ph.offerId,
            netPrice: toNum(ph.netPrice),
            recordedAt: ph.recordedAt.toISOString(),
          })),
      })),
    })),
  };
}

async function readLocalStore(): Promise<ListDTO[]> {
  if (globalStore.gearTrackerMemoryStore) {
    return globalStore.gearTrackerMemoryStore;
  }

  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as ListDTO[];
    globalStore.gearTrackerMemoryStore = parsed;
    return parsed;
  } catch {
    const seeded = createInitialSeedLists();
    globalStore.gearTrackerMemoryStore = seeded;
    await writeLocalStore(seeded);
    return seeded;
  }
}

async function writeLocalStore(lists: ListDTO[]): Promise<void> {
  globalStore.gearTrackerMemoryStore = lists;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(lists, null, 2), "utf-8");
  } catch {
    // Fallback gracefully to in-memory store if filesystem is read-only
  }
}

async function withBackend<T>(
  prismaFn: (prisma: NonNullable<ReturnType<typeof getPrismaClient>>) => Promise<T>,
  localFn: () => Promise<T>
): Promise<{ data: T; storageMode: StorageMode }> {
  const prisma = getPrismaClient();
  if (prisma) {
    try {
      const data = await prismaFn(prisma);
      return { data, storageMode: "postgres" };
    } catch (error) {
      console.warn(
        "[GearTracker] Falha ao acessar PostgreSQL, utilizando fallback local:",
        error instanceof Error ? error.message : error
      );
    }
  }
  const data = await localFn();
  return { data, storageMode: "local" };
}

export async function getAllLists(): Promise<{
  lists: ListDTO[];
  storageMode: StorageMode;
}> {
  const res = await withBackend(
    async (prisma) => {
      const lists = await prisma.list.findMany({
        orderBy: { createdAt: "asc" },
        include: {
          items: {
            orderBy: { createdAt: "desc" },
            include: {
              offers: {
                include: {
                  priceHistory: {
                    orderBy: { recordedAt: "desc" },
                  },
                },
              },
            },
          },
        },
      });
      return lists.map(mapPrismaList);
    },
    async () => {
      const lists = await readLocalStore();
      return lists;
    }
  );
  return { lists: res.data, storageMode: res.storageMode };
}

export interface CreateListInput {
  name: string;
  budgetLimit?: number | null;
}

export async function createList(input: CreateListInput): Promise<ListDTO> {
  const name = input.name.trim();
  if (!name) throw new Error("Nome da lista é obrigatório.");
  const budgetLimit =
    input.budgetLimit !== undefined && input.budgetLimit !== null
      ? roundCurrency(input.budgetLimit)
      : null;

  const { data } = await withBackend(
    async (prisma) => {
      const created = await prisma.list.create({
        data: { name, budgetLimit },
        include: {
          items: { include: { offers: { include: { priceHistory: true } } } },
        },
      });
      return mapPrismaList(created);
    },
    async () => {
      const lists = await readLocalStore();
      const newList: ListDTO = {
        id: `list_${randomUUID()}`,
        name,
        budgetLimit,
        createdAt: new Date().toISOString(),
        items: [],
      };
      await writeLocalStore([...lists, newList]);
      return newList;
    }
  );
  return data;
}

export interface UpdateListInput {
  name?: string;
  budgetLimit?: number | null;
}

export async function updateList(
  id: string,
  input: UpdateListInput
): Promise<ListDTO> {
  const { data } = await withBackend(
    async (prisma) => {
      const updated = await prisma.list.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.budgetLimit !== undefined
            ? {
                budgetLimit:
                  input.budgetLimit === null
                    ? null
                    : roundCurrency(input.budgetLimit),
              }
            : {}),
        },
        include: {
          items: { include: { offers: { include: { priceHistory: true } } } },
        },
      });
      return mapPrismaList(updated);
    },
    async () => {
      const lists = await readLocalStore();
      const target = lists.find((l) => l.id === id);
      if (!target) throw new Error("Lista não encontrada.");
      const updatedList: ListDTO = {
        ...target,
        name: input.name !== undefined ? input.name.trim() : target.name,
        budgetLimit:
          input.budgetLimit !== undefined
            ? input.budgetLimit === null
              ? null
              : roundCurrency(input.budgetLimit)
            : target.budgetLimit,
      };
      await writeLocalStore(lists.map((l) => (l.id === id ? updatedList : l)));
      return updatedList;
    }
  );
  return data;
}

export async function deleteList(id: string): Promise<void> {
  await withBackend(
    async (prisma) => {
      await prisma.list.delete({ where: { id } });
    },
    async () => {
      const lists = await readLocalStore();
      const exists = lists.some((l) => l.id === id);
      if (!exists) throw new Error("Lista não encontrada.");
      await writeLocalStore(lists.filter((l) => l.id !== id));
    }
  );
}

export interface CreateItemInput {
  listId: string;
  name: string;
  category: string;
  priority: Priority;
  notes?: string | null;
  initialOffer?: {
    storeName: string;
    url: string;
    cashPrice: number;
    installmentPrice?: number | null;
    shippingCost?: number;
    couponDiscount?: number;
  };
}

export async function createItem(input: CreateItemInput): Promise<ItemDTO> {
  const name = input.name.trim();
  const category = input.category.trim() || "Hardware";
  if (!name) throw new Error("Nome da peça/produto é obrigatório.");

  const sanitizedOffer = input.initialOffer
    ? {
        storeName: input.initialOffer.storeName.trim(),
        url: sanitizeUrl(input.initialOffer.url),
        cashPrice: roundCurrency(input.initialOffer.cashPrice),
        installmentPrice:
          input.initialOffer.installmentPrice !== undefined &&
          input.initialOffer.installmentPrice !== null
            ? roundCurrency(input.initialOffer.installmentPrice)
            : null,
        shippingCost: roundCurrency(input.initialOffer.shippingCost ?? 0),
        couponDiscount: roundCurrency(input.initialOffer.couponDiscount ?? 0),
      }
    : null;

  const { data } = await withBackend(
    async (prisma) => {
      const created = await prisma.item.create({
        data: {
          listId: input.listId,
          name,
          category,
          priority: input.priority,
          status: "PESQUISANDO",
          notes: input.notes?.trim() || null,
          ...(sanitizedOffer
            ? {
                offers: {
                  create: [sanitizedOffer],
                },
              }
            : {}),
        },
        include: {
          offers: {
            include: { priceHistory: true },
          },
        },
      });
      return {
        id: created.id,
        listId: created.listId,
        name: created.name,
        category: created.category,
        priority: created.priority,
        status: created.status,
        purchasedPrice: toNullableNum(created.purchasedPrice),
        notes: created.notes,
        createdAt: created.createdAt.toISOString(),
        offers: created.offers.map((offer) => ({
          id: offer.id,
          itemId: offer.itemId,
          storeName: offer.storeName,
          url: offer.url,
          cashPrice: toNum(offer.cashPrice),
          installmentPrice: toNullableNum(offer.installmentPrice),
          shippingCost: toNum(offer.shippingCost),
          couponDiscount: toNum(offer.couponDiscount),
          updatedAt: offer.updatedAt.toISOString(),
          priceHistory: [],
        })),
      };
    },
    async () => {
      const lists = await readLocalStore();
      const targetList = lists.find((l) => l.id === input.listId);
      if (!targetList) throw new Error("Lista não encontrada.");

      const itemId = `item_${randomUUID()}`;
      const now = new Date().toISOString();
      const newItem: ItemDTO = {
        id: itemId,
        listId: input.listId,
        name,
        category,
        priority: input.priority,
        status: "PESQUISANDO",
        purchasedPrice: null,
        notes: input.notes?.trim() || null,
        createdAt: now,
        offers: sanitizedOffer
          ? [
              {
                id: `offer_${randomUUID()}`,
                itemId,
                ...sanitizedOffer,
                updatedAt: now,
                priceHistory: [],
              },
            ]
          : [],
      };

      const nextLists = lists.map((l) =>
        l.id === input.listId ? { ...l, items: [newItem, ...l.items] } : l
      );
      await writeLocalStore(nextLists);
      return newItem;
    }
  );
  return data;
}

export interface UpdateItemInput {
  name?: string;
  category?: string;
  priority?: Priority;
  status?: ItemStatus;
  purchasedPrice?: number | null;
  notes?: string | null;
}

export async function updateItem(
  id: string,
  input: UpdateItemInput
): Promise<ItemDTO> {
  const { data } = await withBackend(
    async (prisma) => {
      const updated = await prisma.item.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.category !== undefined
            ? { category: input.category.trim() }
            : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.purchasedPrice !== undefined
            ? {
                purchasedPrice:
                  input.purchasedPrice === null
                    ? null
                    : roundCurrency(input.purchasedPrice),
              }
            : {}),
          ...(input.notes !== undefined
            ? { notes: input.notes?.trim() || null }
            : {}),
        },
        include: {
          offers: {
            include: {
              priceHistory: { orderBy: { recordedAt: "desc" } },
            },
          },
        },
      });
      return {
        id: updated.id,
        listId: updated.listId,
        name: updated.name,
        category: updated.category,
        priority: updated.priority,
        status: updated.status,
        purchasedPrice: toNullableNum(updated.purchasedPrice),
        notes: updated.notes,
        createdAt: updated.createdAt.toISOString(),
        offers: updated.offers.map((offer) => ({
          id: offer.id,
          itemId: offer.itemId,
          storeName: offer.storeName,
          url: offer.url,
          cashPrice: toNum(offer.cashPrice),
          installmentPrice: toNullableNum(offer.installmentPrice),
          shippingCost: toNum(offer.shippingCost),
          couponDiscount: toNum(offer.couponDiscount),
          updatedAt: offer.updatedAt.toISOString(),
          priceHistory: offer.priceHistory.map((ph) => ({
            id: ph.id,
            offerId: ph.offerId,
            netPrice: toNum(ph.netPrice),
            recordedAt: ph.recordedAt.toISOString(),
          })),
        })),
      };
    },
    async () => {
      const lists = await readLocalStore();
      let updatedItem: ItemDTO | null = null;
      const nextLists = lists.map((list) => ({
        ...list,
        items: list.items.map((item) => {
          if (item.id !== id) return item;
          updatedItem = {
            ...item,
            name: input.name !== undefined ? input.name.trim() : item.name,
            category:
              input.category !== undefined
                ? input.category.trim()
                : item.category,
            priority:
              input.priority !== undefined ? input.priority : item.priority,
            status: input.status !== undefined ? input.status : item.status,
            purchasedPrice:
              input.purchasedPrice !== undefined
                ? input.purchasedPrice === null
                  ? null
                  : roundCurrency(input.purchasedPrice)
                : item.purchasedPrice,
            notes:
              input.notes !== undefined
                ? input.notes?.trim() || null
                : item.notes,
          };
          return updatedItem;
        }),
      }));
      if (!updatedItem) throw new Error("Item não encontrado.");
      await writeLocalStore(nextLists);
      return updatedItem;
    }
  );
  return data;
}

export async function deleteItem(id: string): Promise<void> {
  await withBackend(
    async (prisma) => {
      await prisma.item.delete({ where: { id } });
    },
    async () => {
      const lists = await readLocalStore();
      let found = false;
      const nextLists = lists.map((list) => {
        const filtered = list.items.filter((item) => item.id !== id);
        if (filtered.length !== list.items.length) found = true;
        return { ...list, items: filtered };
      });
      if (!found) throw new Error("Item não encontrado.");
      await writeLocalStore(nextLists);
    }
  );
}

export interface CreateOfferInput {
  itemId: string;
  storeName: string;
  url: string;
  cashPrice: number;
  installmentPrice?: number | null;
  shippingCost?: number;
  couponDiscount?: number;
}

export async function createOffer(input: CreateOfferInput): Promise<OfferDTO> {
  const storeName = input.storeName.trim();
  if (!storeName) throw new Error("Nome da loja é obrigatório.");
  const url = sanitizeUrl(input.url);
  if (!url) throw new Error("URL da oferta é obrigatória.");

  const cashPrice = roundCurrency(input.cashPrice);
  const installmentPrice =
    input.installmentPrice !== undefined && input.installmentPrice !== null
      ? roundCurrency(input.installmentPrice)
      : null;
  const shippingCost = roundCurrency(input.shippingCost ?? 0);
  const couponDiscount = roundCurrency(input.couponDiscount ?? 0);

  const { data } = await withBackend(
    async (prisma) => {
      const created = await prisma.offer.create({
        data: {
          itemId: input.itemId,
          storeName,
          url,
          cashPrice,
          installmentPrice,
          shippingCost,
          couponDiscount,
        },
        include: { priceHistory: true },
      });
      return {
        id: created.id,
        itemId: created.itemId,
        storeName: created.storeName,
        url: created.url,
        cashPrice: toNum(created.cashPrice),
        installmentPrice: toNullableNum(created.installmentPrice),
        shippingCost: toNum(created.shippingCost),
        couponDiscount: toNum(created.couponDiscount),
        updatedAt: created.updatedAt.toISOString(),
        priceHistory: [],
      };
    },
    async () => {
      const lists = await readLocalStore();
      let createdOffer: OfferDTO | null = null;
      const now = new Date().toISOString();
      const nextLists = lists.map((list) => ({
        ...list,
        items: list.items.map((item) => {
          if (item.id !== input.itemId) return item;
          createdOffer = {
            id: `offer_${randomUUID()}`,
            itemId: input.itemId,
            storeName,
            url,
            cashPrice,
            installmentPrice,
            shippingCost,
            couponDiscount,
            updatedAt: now,
            priceHistory: [],
          };
          return {
            ...item,
            offers: [...item.offers, createdOffer],
          };
        }),
      }));
      if (!createdOffer) throw new Error("Item não encontrado.");
      await writeLocalStore(nextLists);
      return createdOffer;
    }
  );
  return data;
}

export interface UpdateOfferInput {
  storeName?: string;
  url?: string;
  cashPrice?: number;
  installmentPrice?: number | null;
  shippingCost?: number;
  couponDiscount?: number;
}

export async function updateOffer(
  id: string,
  input: UpdateOfferInput
): Promise<OfferDTO> {
  const { data } = await withBackend(
    async (prisma) => {
      const existing = await prisma.offer.findUnique({
        where: { id },
        include: { priceHistory: { orderBy: { recordedAt: "desc" } } },
      });
      if (!existing) throw new Error("Oferta não encontrada.");

      const prevCash = toNum(existing.cashPrice);
      const prevShipping = toNum(existing.shippingCost);
      const prevCoupon = toNum(existing.couponDiscount);

      const nextCash =
        input.cashPrice !== undefined ? roundCurrency(input.cashPrice) : prevCash;
      const nextShipping =
        input.shippingCost !== undefined
          ? roundCurrency(input.shippingCost)
          : prevShipping;
      const nextCoupon =
        input.couponDiscount !== undefined
          ? roundCurrency(input.couponDiscount)
          : prevCoupon;

      const priceChanged =
        nextCash !== prevCash ||
        nextShipping !== prevShipping ||
        nextCoupon !== prevCoupon;

      const prevNetPrice = calcNetPrice(prevCash, prevShipping, prevCoupon);

      const updated = await prisma.$transaction(async (tx) => {
        if (priceChanged) {
          await tx.priceHistory.create({
            data: {
              offerId: existing.id,
              netPrice: prevNetPrice,
            },
          });
        }
        return tx.offer.update({
          where: { id },
          data: {
            ...(input.storeName !== undefined
              ? { storeName: input.storeName.trim() }
              : {}),
            ...(input.url !== undefined ? { url: sanitizeUrl(input.url) } : {}),
            cashPrice: nextCash,
            ...(input.installmentPrice !== undefined
              ? {
                  installmentPrice:
                    input.installmentPrice === null
                      ? null
                      : roundCurrency(input.installmentPrice),
                }
              : {}),
            shippingCost: nextShipping,
            couponDiscount: nextCoupon,
          },
          include: {
            priceHistory: { orderBy: { recordedAt: "desc" } },
          },
        });
      });

      return {
        id: updated.id,
        itemId: updated.itemId,
        storeName: updated.storeName,
        url: updated.url,
        cashPrice: toNum(updated.cashPrice),
        installmentPrice: toNullableNum(updated.installmentPrice),
        shippingCost: toNum(updated.shippingCost),
        couponDiscount: toNum(updated.couponDiscount),
        updatedAt: updated.updatedAt.toISOString(),
        priceHistory: updated.priceHistory.map((ph) => ({
          id: ph.id,
          offerId: ph.offerId,
          netPrice: toNum(ph.netPrice),
          recordedAt: ph.recordedAt.toISOString(),
        })),
      };
    },
    async () => {
      const lists = await readLocalStore();
      let updatedOffer: OfferDTO | null = null;
      const now = new Date().toISOString();

      const nextLists = lists.map((list) => ({
        ...list,
        items: list.items.map((item) => ({
          ...item,
          offers: item.offers.map((offer) => {
            if (offer.id !== id) return offer;

            const prevCash = offer.cashPrice;
            const prevShipping = offer.shippingCost;
            const prevCoupon = offer.couponDiscount;

            const nextCash =
              input.cashPrice !== undefined
                ? roundCurrency(input.cashPrice)
                : prevCash;
            const nextShipping =
              input.shippingCost !== undefined
                ? roundCurrency(input.shippingCost)
                : prevShipping;
            const nextCoupon =
              input.couponDiscount !== undefined
                ? roundCurrency(input.couponDiscount)
                : prevCoupon;

            const priceChanged =
              nextCash !== prevCash ||
              nextShipping !== prevShipping ||
              nextCoupon !== prevCoupon;

            const nextHistory = priceChanged
              ? [
                  {
                    id: `ph_${randomUUID()}`,
                    offerId: offer.id,
                    netPrice: calcNetPrice(prevCash, prevShipping, prevCoupon),
                    recordedAt: now,
                  },
                  ...offer.priceHistory,
                ]
              : offer.priceHistory;

            updatedOffer = {
              ...offer,
              storeName:
                input.storeName !== undefined
                  ? input.storeName.trim()
                  : offer.storeName,
              url: input.url !== undefined ? sanitizeUrl(input.url) : offer.url,
              cashPrice: nextCash,
              installmentPrice:
                input.installmentPrice !== undefined
                  ? input.installmentPrice === null
                    ? null
                    : roundCurrency(input.installmentPrice)
                  : offer.installmentPrice,
              shippingCost: nextShipping,
              couponDiscount: nextCoupon,
              updatedAt: now,
              priceHistory: nextHistory,
            };
            return updatedOffer;
          }),
        })),
      }));

      if (!updatedOffer) throw new Error("Oferta não encontrada.");
      await writeLocalStore(nextLists);
      return updatedOffer;
    }
  );
  return data;
}

export async function deleteOffer(id: string): Promise<void> {
  await withBackend(
    async (prisma) => {
      await prisma.offer.delete({ where: { id } });
    },
    async () => {
      const lists = await readLocalStore();
      let found = false;
      const nextLists = lists.map((list) => ({
        ...list,
        items: list.items.map((item) => {
          const filtered = item.offers.filter((o) => o.id !== id);
          if (filtered.length !== item.offers.length) found = true;
          return { ...item, offers: filtered };
        }),
      }));
      if (!found) throw new Error("Oferta não encontrada.");
      await writeLocalStore(nextLists);
    }
  );
}

export async function importListBackup(payload: BackupPayload): Promise<ListDTO> {
  if (!payload?.list?.name || !Array.isArray(payload.list.items)) {
    throw new Error("Arquivo JSON de backup inválido.");
  }

  const listName = payload.list.name.trim();
  const budgetLimit =
    payload.list.budgetLimit !== null && payload.list.budgetLimit !== undefined
      ? roundCurrency(Number(payload.list.budgetLimit))
      : null;

  const normalizedItems = payload.list.items.map((item) => ({
    name: String(item.name || "Peça sem nome").trim(),
    category: String(item.category || "Hardware").trim(),
    priority: (["ALTA", "MEDIA", "BAIXA"].includes(item.priority)
      ? item.priority
      : "MEDIA") as Priority,
    status: (["PESQUISANDO", "COMPRADO"].includes(item.status)
      ? item.status
      : "PESQUISANDO") as ItemStatus,
    purchasedPrice:
      item.purchasedPrice !== null && item.purchasedPrice !== undefined
        ? roundCurrency(Number(item.purchasedPrice))
        : null,
    notes: item.notes ? String(item.notes) : null,
    offers: Array.isArray(item.offers)
      ? item.offers.map((offer) => ({
          storeName: String(offer.storeName || "Loja").trim(),
          url: sanitizeUrl(String(offer.url || "https://example.com")),
          cashPrice: roundCurrency(Number(offer.cashPrice || 0)),
          installmentPrice:
            offer.installmentPrice !== null &&
            offer.installmentPrice !== undefined
              ? roundCurrency(Number(offer.installmentPrice))
              : null,
          shippingCost: roundCurrency(Number(offer.shippingCost || 0)),
          couponDiscount: roundCurrency(Number(offer.couponDiscount || 0)),
          priceHistory: Array.isArray(offer.priceHistory)
            ? offer.priceHistory.map((ph) => ({
                netPrice: roundCurrency(Number(ph.netPrice || 0)),
                recordedAt: ph.recordedAt
                  ? new Date(ph.recordedAt).toISOString()
                  : new Date().toISOString(),
              }))
            : [],
        }))
      : [],
  }));

  const { data } = await withBackend(
    async (prisma) => {
      const created = await prisma.list.create({
        data: {
          name: listName,
          budgetLimit,
          items: {
            create: normalizedItems.map((item) => ({
              name: item.name,
              category: item.category,
              priority: item.priority,
              status: item.status,
              purchasedPrice: item.purchasedPrice,
              notes: item.notes,
              offers: {
                create: item.offers.map((offer) => ({
                  storeName: offer.storeName,
                  url: offer.url,
                  cashPrice: offer.cashPrice,
                  installmentPrice: offer.installmentPrice,
                  shippingCost: offer.shippingCost,
                  couponDiscount: offer.couponDiscount,
                  priceHistory: {
                    create: offer.priceHistory.map((ph) => ({
                      netPrice: ph.netPrice,
                      recordedAt: new Date(ph.recordedAt),
                    })),
                  },
                })),
              },
            })),
          },
        },
        include: {
          items: {
            include: {
              offers: {
                include: { priceHistory: { orderBy: { recordedAt: "desc" } } },
              },
            },
          },
        },
      });
      return mapPrismaList(created);
    },
    async () => {
      const lists = await readLocalStore();
      const now = new Date().toISOString();
      const listId = `list_${randomUUID()}`;
      const newList: ListDTO = {
        id: listId,
        name: listName,
        budgetLimit,
        createdAt: now,
        items: normalizedItems.map((item) => {
          const itemId = `item_${randomUUID()}`;
          return {
            id: itemId,
            listId,
            name: item.name,
            category: item.category,
            priority: item.priority,
            status: item.status,
            purchasedPrice: item.purchasedPrice,
            notes: item.notes,
            createdAt: now,
            offers: item.offers.map((offer) => {
              const offerId = `offer_${randomUUID()}`;
              return {
                id: offerId,
                itemId,
                storeName: offer.storeName,
                url: offer.url,
                cashPrice: offer.cashPrice,
                installmentPrice: offer.installmentPrice,
                shippingCost: offer.shippingCost,
                couponDiscount: offer.couponDiscount,
                updatedAt: now,
                priceHistory: offer.priceHistory
                  .map((ph) => ({
                    id: `ph_${randomUUID()}`,
                    offerId,
                    netPrice: ph.netPrice,
                    recordedAt: ph.recordedAt,
                  }))
                  .sort(
                    (a, b) =>
                      new Date(b.recordedAt).getTime() -
                      new Date(a.recordedAt).getTime()
                  ),
              };
            }),
          };
        }),
      };
      await writeLocalStore([...lists, newList]);
      return newList;
    }
  );
  return data;
}
