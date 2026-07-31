import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import EditCustomerClient from "./EditCustomerClient"

export default async function EditCustomerPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()

  const { data: customer } = await supabase
    .from("customers")
    .select("id,name,customer_type,email,phone_primary,phone_secondary,internal_notes,account_status")
    .eq("id", params.id)
    .single()

  if (!customer) notFound()

  const { data: properties } = await supabase
    .from("customer_properties")
    .select("id,address,city,state,zip,access_notes,lock_code,is_primary")
    .eq("customer_id", params.id)

  return <EditCustomerClient customer={customer} properties={properties || []} />
}