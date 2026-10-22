import { createClient } from "@/lib/supabase/server"
import { serviceLabels } from "@/lib/service-config"
import { redirect } from "next/navigation"
import CollectionsClient from "./CollectionsClient"

export default async function CollectionsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  let userName = ""
  if (user) {
    const { data: profile } = await supabase
      .from("users")
      .select("role,full_name")
      .eq("auth_id", user.id)
      .single()
    if (profile?.role === "technician") redirect("/my-jobs")
    userName = profile?.full_name || ""
  }

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,scheduled_at,service_type,service_types,amount_to_collect,collection_note,customers(id,name,phone_primary),customer_properties(address,city),technicians(users(full_name))")
    .eq("status", "completed")
    .or("amount_collected.is.null,amount_collected.eq.false")
    .gt("amount_to_collect", 0)
    .order("scheduled_at", { ascending: true })
    .limit(1000)

  const rows = (jobs || []).map((j: any) => {
    const types: string[] = j.service_types?.length ? j.service_types : [j.service_type]
    const ts = j.scheduled_at ? new Date(j.scheduled_at).getTime() : null
    return {
      id: j.id as string,
      job_number: j.job_number as string,
      customer_id: ((j.customers as any)?.id || null) as string | null,
      customer_name: ((j.customers as any)?.name || "—") as string,
      phone: ((j.customers as any)?.phone_primary || "") as string,
      address: [(j.customer_properties as any)?.address, (j.customer_properties as any)?.city].filter(Boolean).join(", "),
      technician: ((j.technicians as any)?.users?.full_name || "") as string,
      service: types.map((s: string) => serviceLabels[s] || s).join(", "),
      serviced_at: (j.scheduled_at || null) as string | null,
      days: ts ? Math.max(0, Math.floor((Date.now() - ts) / 86400000)) : 0,
      amount: Number(j.amount_to_collect) || 0,
      note: (j.collection_note || "") as string,
    }
  })

  return <CollectionsClient initialRows={rows} userName={userName} />
}