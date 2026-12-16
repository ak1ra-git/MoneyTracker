import { NextResponse } from "next/server";
import { deleteOffer, updateOffer } from "@/lib/repository";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const offer = await updateOffer(id, {
      ...(body.storeName !== undefined ? { storeName: String(body.storeName) } : {}),
      ...(body.url !== undefined ? { url: String(body.url) } : {}),
      ...(body.cashPrice !== undefined ? { cashPrice: Number(body.cashPrice) } : {}),
      ...(body.installmentPrice !== undefined
        ? {
            installmentPrice:
              body.installmentPrice === null || body.installmentPrice === ""
                ? null
                : Number(body.installmentPrice),
          }
        : {}),
      ...(body.shippingCost !== undefined
        ? { shippingCost: Number(body.shippingCost) }
        : {}),
      ...(body.couponDiscount !== undefined
        ? { couponDiscount: Number(body.couponDiscount) }
        : {}),
    });
    return NextResponse.json({ offer });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao atualizar oferta." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await deleteOffer(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao excluir oferta." },
      { status: 400 }
    );
  }
}
