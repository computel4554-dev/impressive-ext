import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import MyJobsClient from "./MyJobsClient"

export default async function MyJobsPage({
  searchParams,
}: {
  searchParams: { q?: string }
}) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: profile } = await supabase
    .from("users")
    .select("id,full_name,role")
    .eq("auth_id", user.id)
    .single()

  if (!profile || profile.role !== "technician") redirect("/dashboard")

  const { data: tech } = await supabase
    .from("technicians")
    .select("id")
    .eq("user_id", profile.id)
    .single()

  if (!tech) redirect("/dashboard")

  const from = new Date()
  from.setDate(from.getDate() - 15)
  from.setHours(0,0,0,0)

  const to = new Date()
  to.setDate(to.getDate() + 14)
  to.setHours(23,59,59,999)

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,service_types,scheduled_at,estimated_duration_min,office_notes,tent_size_cuft,hold_reason,amount_to_collect,amount_collected,customers(name,phone_primary),customer_properties(address,city,state,zip,access_notes)")
    .eq("technician_id", tech.id)
    .gte("scheduled_at", from.toISOString())
    .lte("scheduled_at", to.toISOString())
    .neq("status", "cancelled")
    .order("scheduled_at")

  // Search customers this technician has worked with
  const q = searchParams.q || ""
  let customerResults: any[] = []

  if (q.length >= 2) {
    const { data: myJobs } = await supabase
      .from("jobs")
      .select("customer_id")
      .eq("technician_id", tech.id)

    const customerIds = [...new Set((myJobs || []).map((j: any) => j.customer_id))]

    if (customerIds.length > 0) {
      const safe = q.replace(/[,()%*]/g, " ").trim() || "~"
      const { data: cityProps } = await supabase
        .from("customer_properties")
        .select("customer_id")
        .in("customer_id", customerIds)
        .ilike("city", `%${safe}%`)
      const cityIds = [...new Set((cityProps || []).map((p: any) => p.customer_id))]
      const orParts = [`name.ilike.%${safe}%`, `phone_primary.ilike.%${safe}%`]
      if (cityIds.length > 0) orParts.push(`id.in.(${cityIds.join(",")})`)
      const { data: customers } = await supabase
        .from("customers")
        .select("id,name,phone_primary,email,customer_properties(address,city)")
        .in("id", customerIds)
        .or(orParts.join(","))
        .limit(8)
      customerResults = customers || []
    }
  }

  return (
    <MyJobsClient
      jobs={jobs || []}
      technicianId={tech.id}
      userName={profile.full_name}
      customerResults={customerResults}
      searchQuery={q}
    />
  )
}
