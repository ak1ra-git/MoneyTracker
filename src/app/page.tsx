import { Suspense } from "react";
import { connection } from "next/server";
import { GearTrackerApp } from "@/components/GearTrackerApp";
import { getAllLists } from "@/lib/repository";

async function GearTrackerContent() {
  await connection();
  const { lists, storageMode } = await getAllLists();

  return (
    <GearTrackerApp
      initialLists={lists}
      initialStorageMode={storageMode}
    />
  );
}

function LoadingSkeleton() {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 p-6">
      <div className="mx-auto max-w-7xl space-y-6 animate-pulse">
        <div className="h-14 rounded-2xl bg-[#18181b] border border-[#27272a]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="h-28 rounded-2xl bg-[#18181b] border border-[#27272a]" />
          <div className="h-28 rounded-2xl bg-[#18181b] border border-[#27272a]" />
          <div className="h-28 rounded-2xl bg-[#18181b] border border-[#27272a]" />
          <div className="h-28 rounded-2xl bg-[#18181b] border border-[#27272a]" />
        </div>
        <div className="h-64 rounded-2xl bg-[#18181b] border border-[#27272a]" />
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <GearTrackerContent />
    </Suspense>
  );
}
