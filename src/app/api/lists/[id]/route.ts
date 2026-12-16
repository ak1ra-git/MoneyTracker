import { NextResponse } from "next/server";
import { deleteList, updateList } from "@/lib/repository";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const list = await updateList(id, {
      ...(body.name !== undefined ? { name: String(body.name) } : {}),
      ...(body.budgetLimit !== undefined
        ? {
            budgetLimit:
              body.budgetLimit === null || body.budgetLimit === ""
                ? null
                : Number(body.budgetLimit),
          }
        : {}),
    });
    return NextResponse.json({ list });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao atualizar lista." },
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
    await deleteList(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao excluir lista." },
      { status: 400 }
    );
  }
}
