import { NextResponse } from "next/server";
import { deleteItem, updateItem } from "@/lib/repository";
import type { ItemStatus, Priority } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const item = await updateItem(id, {
      ...(body.name !== undefined ? { name: String(body.name) } : {}),
      ...(body.category !== undefined ? { category: String(body.category) } : {}),
      ...(body.priority !== undefined
        ? { priority: body.priority as Priority }
        : {}),
      ...(body.status !== undefined ? { status: body.status as ItemStatus } : {}),
      ...(body.purchasedPrice !== undefined
        ? {
            purchasedPrice:
              body.purchasedPrice === null || body.purchasedPrice === ""
                ? null
                : Number(body.purchasedPrice),
          }
        : {}),
      ...(body.notes !== undefined ? { notes: body.notes } : {}),
    });
    return NextResponse.json({ item });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao atualizar item." },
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
    await deleteItem(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao excluir item." },
      { status: 400 }
    );
  }
}
