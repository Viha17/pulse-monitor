import { deleteChannel, toggleChannel } from "@/app/actions";
import { ChannelForm } from "@/components/channel-form";
import { ChannelTestButton } from "@/components/channel-test-button";
import { DeleteButton } from "@/components/delete-button";
import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth";
import { getChannels } from "@/lib/queries";

export const metadata = { title: "Alerts" };

const typeLabel = { discord: "Discord", slack: "Slack", webhook: "Webhook" } as const;

export default async function AlertsPage() {
  await requireAdmin();
  const channels = await getChannels();

  return (
    <>
      <PageHeader
        active="alerts"
        title="Alerts"
        detail="Pulse sends a message when a site goes down, when it works again, and when its security certificate is about to expire."
      />
      <main className="wrap grid gap-x-16 gap-y-14 pt-10 pb-20 md:grid-cols-2">
        <section aria-labelledby="channels">
          <h2 id="channels" className="border-b border-line pb-3 text-2xl font-bold">Your channels</h2>
          {channels.length === 0 ? (
            <p className="py-5 text-ink-soft">None yet. Until you add one, you will only see outages when you open Pulse.</p>
          ) : (
            <ul>
              {channels.map((c) => (
                <li key={c.id} className="border-b border-line py-5">
                  <p className="text-xl font-bold break-words">{c.name}</p>
                  <p className="text-ink-soft">{typeLabel[c.type]}, {c.enabled ? "switched on" : <strong className="text-ink">switched off</strong>}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <ChannelTestButton id={c.id} />
                    <form action={toggleChannel.bind(null, c.id, !c.enabled)}>
                      <button className="btn">{c.enabled ? "Switch off" : "Switch on"}</button>
                    </form>
                    <DeleteButton action={deleteChannel.bind(null, c.id)} label="Delete" question={`Delete ${c.name}?`} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="add">
          <h2 id="add" className="pb-4 text-2xl font-bold">Add a channel</h2>
          <ChannelForm />
        </section>
      </main>
    </>
  );
}
