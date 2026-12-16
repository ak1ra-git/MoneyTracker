import { PrismaClient } from "@prisma/client";
import { createInitialSeedLists } from "../src/lib/seed-data";

const prisma = new PrismaClient();

async function main() {
  const existingCount = await prisma.list.count();
  if (existingCount > 0) {
    console.log("Banco já contém listas cadastradas. Seed ignorado.");
    return;
  }

  const seedLists = createInitialSeedLists();

  for (const list of seedLists) {
    await prisma.list.create({
      data: {
        id: list.id,
        name: list.name,
        budgetLimit: list.budgetLimit,
        createdAt: new Date(list.createdAt),
        items: {
          create: list.items.map((item) => ({
            id: item.id,
            name: item.name,
            category: item.category,
            priority: item.priority,
            status: item.status,
            purchasedPrice: item.purchasedPrice,
            notes: item.notes,
            createdAt: new Date(item.createdAt),
            offers: {
              create: item.offers.map((offer) => ({
                id: offer.id,
                storeName: offer.storeName,
                url: offer.url,
                cashPrice: offer.cashPrice,
                installmentPrice: offer.installmentPrice,
                shippingCost: offer.shippingCost,
                couponDiscount: offer.couponDiscount,
                updatedAt: new Date(offer.updatedAt),
                priceHistory: {
                  create: offer.priceHistory.map((ph) => ({
                    id: ph.id,
                    netPrice: ph.netPrice,
                    recordedAt: new Date(ph.recordedAt),
                  })),
                },
              })),
            },
          })),
        },
      },
    });
  }

  console.log("Seed inicial concluído com sucesso!");
}

main()
  .catch((error) => {
    console.error("Erro ao executar seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
