import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import JobDetailClient from "./JobDetailClient"

export default async function JobDetailPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()

  const { data: job } = await supabase
    .from("jobs")
    .select("amount_to_collect,amount_collected,id,job_number,status,service_type,service_types,scheduled_at,estimated_duration_min,office_notes,priority,customers(id,name,phone_primary,email),customer_properties(address,city,state,zip,access_notes),technicians(id,color_hex,users(full_name,phone))")
    .eq("id", params.id)
    .single()

  if (!job) notFound()

  const { data: technicians } = await supabase
    .from("technicians")
    .select("id,color_hex,users(full_name)")
    .eq("active", true)

  return <JobDetailClient job={job} technicians={technicians || []} />
}