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

  const today = new Date()
  today.setHours(0,0,0,0)
  const weekEnd = new Date(today)
  weekEnd.setDate(today.getDate() + 7)

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id,job_number,status,service_type,scheduled_at,estimated_duration_min,office_notes,customers(name,phone_primary),customer_properties(address,city,state,zip,access_notes)")
    .eq("technician_id", tech.id)
    .gte("scheduled_at", today.toISOString())
    .lte("scheduled_at", weekEnd.toISOString())
    .order("scheduled_at")

  const allJobs = jobs || []

  return <MyJobsClient jobs={allJobs} technicianId={tech.id} userName={profile.full_name} />
}