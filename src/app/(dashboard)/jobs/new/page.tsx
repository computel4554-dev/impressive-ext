import { createClient } from "@/lib/supabase/server"
import NewJobClient from "./NewJobClient"

export default async function NewJobPage() {
  const supabase = await createClient()

  const { data: technicians } = await supabase
    .from("technicians")
    .select("id,color_hex,users(full_name)")
    .eq("active", true)

  return <NewJobClient technicians={technicians || []} />
}
