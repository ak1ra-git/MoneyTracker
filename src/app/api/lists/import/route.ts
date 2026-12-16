import { NextResponse } from "next/server";
import { importListBackup } from "@/lib/repository";
import type { BackupPayload } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as BackupPayload;
    const list = await importListBackup(body);
    return NextResponse.json({ list }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao importar JSON." },
      { status: 400 }
    );
  }
}
