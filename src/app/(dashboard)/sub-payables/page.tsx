import { createClient } from "@/lib/supabase/server"
import { serviceLabels } from "@/lib/service-config"
import { redirect } from "next/navigation"
import SubPayablesClient from "./SubPayablesClient"

export default async function SubPayablesPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    const { data: profile } = await supabase
      .from("users")
      .select("role")
      .eq("auth_id", user.id)
      .single()
    if (profile?.role === "technician") redirect("/my-jobs")
  }

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,scheduled_at,service_type,service_types,amount_to_collect,sub_amount,sub_paid_at,sub_paid_note,customers(name),customer_properties(address,city),technicians!inner(id,is_subcontractor,users(full_name))")
    .in("status", ["completed", "scheduled", "in_progress", "needs_followup"])
    .lte("scheduled_at", new Date().toISOString())
    .eq("technicians.is_subcontractor", true)
    .order("scheduled_at", { ascending: false })
    .limit(2000)

  const rows = (jobs || []).map((j: any) => {
    const types: string[] = j.service_types?.length ? j.service_types : [j.service_type]
    return {
      id: j.id as string,
      job_number: j.job_number as string,
      customer: ((j.customers as any)?.name || "-") as string,
      address: [(j.customer_properties as any)?.address, (j.customer_properties as any)?.city].filter(Boolean).join(", "),
      service: types.map((s: string) => serviceLabels[s] || s).join(", "),
      serviced_at: (j.scheduled_at || null) as string | null,
      status: (j.status || "") as string,
      sub_id: ((j.technicians as any)?.id || "") as string,
      sub_name: ((j.technicians as any)?.users?.full_name || "Unknown") as string,
      job_total: Number(j.amount_to_collect) || 0,
      sub_amount: j.sub_amount === null || j.sub_amount === undefined ? null : Number(j.sub_amount),
      paid_at: (j.sub_paid_at || null) as string | null,
      paid_note: (j.sub_paid_note || "") as string,
    }
  })

  return <SubPayablesClient initialRows={rows} />
}
