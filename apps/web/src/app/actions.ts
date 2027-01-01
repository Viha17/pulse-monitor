"use server";

import { alertChannels, db, eq, monitors, sendAlert } from "@pulse/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ZodError } from "zod";
import { requireAdmin, signIn, signOut } from "@/lib/auth";
import { clearStatusCache } from "@/lib/status-cache";
import { channelInput, fieldErrors, monitorFromForm } from "@/lib/validation";

export interface FormState {
  errors?: Record<string, string>;
  message?: string;
  /** What the person typed, so a rejected form doesn't come back empty. */
  values?: Record<string, string>;
  attempt?: number;
}

function rejected(error: ZodError, form: FormData): FormState {
  const values: Record<string, string> = {};
  for (const [k, v] of form) if (typeof v === "string" && !k.startsWith("$")) values[k] = v;
  return { errors: fieldErrors(error), values, attempt: Date.now() };
}

// ---- Monitors -------------------------------------------------------------

export async function createMonitor(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = monitorFromForm(form);
  if (!parsed.success) return rejected(parsed.error, form);

  const [created] = await db.insert(monitors).values(parsed.data).returning({ id: monitors.id });
  clearStatusCache();
  revalidatePath("/");
  redirect(`/monitors/${created.id}`);
}

export async function updateMonitor(id: number, _prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = monitorFromForm(form);
  if (!parsed.success) return rejected(parsed.error, form);

  await db.update(monitors).set(parsed.data).where(eq(monitors.id, id));
  clearStatusCache();
  revalidatePath("/");
  revalidatePath(`/monitors/${id}`);
  redirect(`/monitors/${id}`);
}

export async function togglePause(id: number): Promise<void> {
  await requireAdmin();
  const [m] = await db.select({ isActive: monitors.isActive }).from(monitors).where(eq(monitors.id, id));
  if (!m) return;

  await db
    .update(monitors)
    .set(
      m.isActive
        ? { isActive: false, status: "paused" }
        : { isActive: true, status: "pending", consecutiveFailures: 0 },
    )
    .where(eq(monitors.id, id));
  clearStatusCache();
  revalidatePath("/");
  revalidatePath(`/monitors/${id}`);
}

export async function deleteMonitor(id: number): Promise<void> {
  await requireAdmin();
  await db.delete(monitors).where(eq(monitors.id, id));
  clearStatusCache();
  revalidatePath("/");
  redirect("/");
}

// ---- Alert channels -------------------------------------------------------

export async function createChannel(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = channelInput.safeParse({
    name: form.get("name"),
    type: form.get("type"),
    url: form.get("url"),
  });
  if (!parsed.success) return rejected(parsed.error, form);

  await db.insert(alertChannels).values(parsed.data);
  revalidatePath("/settings");
  return { message: "Channel added. Send a test message to check that it works." };
}

export async function toggleChannel(id: number, enabled: boolean): Promise<void> {
  await requireAdmin();
  await db.update(alertChannels).set({ enabled }).where(eq(alertChannels.id, id));
  revalidatePath("/settings");
}

export async function deleteChannel(id: number): Promise<void> {
  await requireAdmin();
  await db.delete(alertChannels).where(eq(alertChannels.id, id));
  revalidatePath("/settings");
}

export async function testChannel(id: number): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  const [channel] = await db.select().from(alertChannels).where(eq(alertChannels.id, id));
  if (!channel) return { ok: false, message: "Channel not found" };
  try {
    await sendAlert(channel, { kind: "test" });
    return { ok: true, message: "Sent. Check your channel." };
  } catch (err) {
    return { ok: false, message: `Not delivered. ${(err as Error).message}` };
  }
}

// ---- Session --------------------------------------------------------------

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const ok = await signIn(String(form.get("password") ?? ""));
  if (!ok) return { errors: { password: "That password is not right. Try again." } };
  redirect("/");
}

export async function logout(): Promise<void> {
  await signOut();
  redirect("/login");
}
