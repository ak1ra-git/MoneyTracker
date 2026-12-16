import { NextResponse } from "next/server";
import { createList, getAllLists } from "@/lib/repository";

export async function GET() {
  try {
    const result = await getAllLists();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao carregar listas." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const list = await createList({
      name: String(body.name ?? ""),
      budgetLimit:
        body.budgetLimit === null || body.budgetLimit === undefined || body.budgetLimit === ""
          ? null
          : Number(body.budgetLimit),
    });
    return NextResponse.json({ list }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao criar lista." },
      { status: 400 }
    );
  }
}
