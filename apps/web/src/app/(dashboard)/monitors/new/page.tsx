import { createMonitor } from "@/app/actions";
import { MonitorForm } from "@/components/monitor-form";
import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth";
import { monitorDefaults } from "@/lib/validation";

export const metadata = { title: "Add a site" };

export default async function NewSitePage() {
  await requireAdmin();
  return (
    <>
      <PageHeader active="sites" title="Add a site" detail="The first check runs a few seconds after you save." />
      <main className="wrap pt-8 pb-20">
        <div className="max-w-[34rem]">
          <MonitorForm action={createMonitor} values={{ ...monitorDefaults, name: "", url: "" }} submitLabel="Start watching" cancelHref="/" />
        </div>
      </main>
    </>
  );
}
