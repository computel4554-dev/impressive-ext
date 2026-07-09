import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import MyJobsClient from "./MyJobsClient"

export default async function MyJobsPage() {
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

  // Show jobs from 3 days ago to 14 days ahead
  const from = new Date()
  from.setDate(from.getDate() - 3)
  from.setHours(0,0,0,0)

  const to = new Date()
  to.setDate(to.getDate() + 14)
  to.setHours(23,59,59,999)

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,scheduled_at,estimated_duration_min,office_notes,customers(name,phone_primary),customer_properties(address,city,state,zip,access_notes)")
    .eq("technician_id", tech.id)
    .gte("scheduled_at", from.toISOString())
    .lte("scheduled_at", to.toISOString())
    .order("scheduled_at")

  const allJobs = jobs || []

  return <MyJobsClient jobs={allJobs} technicianId={tech.id} userName={profile.full_name} />
}