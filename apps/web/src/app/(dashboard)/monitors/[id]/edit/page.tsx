import { db, eq, monitors } from "@pulse/core";
import { notFound } from "next/navigation";
import { updateMonitor } from "@/app/actions";
import { MonitorForm } from "@/components/monitor-form";
import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Edit site" };

export default async function EditSitePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1 || id >= 2 ** 31) notFound();
  const [m] = await db.select().from(monitors).where(eq(monitors.id, id));
  if (!m) notFound();

  return (
    <>
      <PageHeader active="sites" title={`Edit ${m.name}`} detail="Changes apply from the next check. The history is kept." />
      <main className="wrap pt-8 pb-20">
        <div className="max-w-[34rem]">
          <MonitorForm action={updateMonitor.bind(null, id)} values={m} submitLabel="Save changes" cancelHref={`/monitors/${id}`} />
        </div>
      </main>
    </>
  );
}
