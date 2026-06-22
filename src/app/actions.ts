"use server";

import { revalidatePath } from "next/cache";
import { getServiceClient } from "@/lib/supabase";

function nameFromUrl(url: string): string {
  try {
    const { hostname } = new URL(url);
    return hostname.replace(/^(www\.|jobs\.|boards\.|careers\.)/, "").split(".")[0];
  } catch {
    return url;
  }
}

export async function addCompany(formData: FormData) {
  const url = String(formData.get("url") ?? "").trim();
  const nameInput = String(formData.get("name") ?? "").trim();

  if (!url) return { error: "URL is required" };

  try {
    new URL(url);
  } catch {
    return { error: "Invalid URL" };
  }

  const name = nameInput || nameFromUrl(url);
  const supabase = getServiceClient();

  const { error } = await supabase
    .from("companies")
    .insert({ name, url, platform_type: "scrape" });

  if (error) {
    if (error.code === "23505") return { error: "This URL is already tracked" };
    return { error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

export async function removeCompany(id: string) {
  const supabase = getServiceClient();
  await supabase.from("companies").delete().eq("id", id);
  revalidatePath("/");
}
