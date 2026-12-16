import { NextResponse } from "next/server";
import { createOffer } from "@/lib/repository";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const offer = await createOffer({
      itemId: String(body.itemId ?? ""),
      storeName: String(body.storeName ?? ""),
      url: String(body.url ?? ""),
      cashPrice: Number(body.cashPrice ?? 0),
      installmentPrice:
        body.installmentPrice !== null &&
        body.installmentPrice !== undefined &&
        body.installmentPrice !== ""
          ? Number(body.installmentPrice)
          : null,
      shippingCost: Number(body.shippingCost ?? 0),
      couponDiscount: Number(body.couponDiscount ?? 0),
    });
    return NextResponse.json({ offer }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao criar oferta." },
      { status: 400 }
    );
  }
}
