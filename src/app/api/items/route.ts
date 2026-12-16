import { NextResponse } from "next/server";
import { createItem } from "@/lib/repository";
import type { Priority } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const item = await createItem({
      listId: String(body.listId ?? ""),
      name: String(body.name ?? ""),
      category: String(body.category ?? "Hardware"),
      priority: (["ALTA", "MEDIA", "BAIXA"].includes(body.priority)
        ? body.priority
        : "MEDIA") as Priority,
      notes: body.notes ?? null,
      initialOffer: body.initialOffer
        ? {
            storeName: String(body.initialOffer.storeName ?? ""),
            url: String(body.initialOffer.url ?? ""),
            cashPrice: Number(body.initialOffer.cashPrice ?? 0),
            installmentPrice:
              body.initialOffer.installmentPrice !== null &&
              body.initialOffer.installmentPrice !== undefined &&
              body.initialOffer.installmentPrice !== ""
                ? Number(body.initialOffer.installmentPrice)
                : null,
            shippingCost: Number(body.initialOffer.shippingCost ?? 0),
            couponDiscount: Number(body.initialOffer.couponDiscount ?? 0),
          }
        : undefined,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao criar item." },
      { status: 400 }
    );
  }
}
