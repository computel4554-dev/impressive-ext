import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import JobDetailClient from "./JobDetailClient"

export default async function JobDetailPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()

  const { data: job } = await supabase
    .from("jobs")
    .select("technician_notes,tent_size_cuft,hold_reason,sub_amount,sub_paid_at,sub_paid_note,payment_method,amount_paid,paid_at,collection_note,property_id,amount_to_collect,amount_collected,id,job_number,status,service_type,service_types,scheduled_at,estimated_duration_min,office_notes,priority,customers(id,name,phone_primary,email),customer_properties(address,city,state,zip,access_notes),technicians(id,color_hex,users(full_name,phone))")
    .eq("id", params.id)
    .single()

  if (!job) notFound()

  const customerId = (job as any).customers?.id
  const { data: properties } = customerId
    ? await supabase.from("customer_properties").select("id,address,city,state,zip").eq("customer_id", customerId).order("address")
    : { data: [] as any[] }

  const { data: technicians } = await supabase
    .from("technicians")
    .select("id,color_hex,is_subcontractor,users(full_name)")
    .eq("active", true)

  return <JobDetailClient job={job} technicians={technicians || []} properties={properties || []} />
}