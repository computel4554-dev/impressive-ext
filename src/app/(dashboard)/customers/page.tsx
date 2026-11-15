import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Users, Building2, Home, Search } from "lucide-react"
import Link from "next/link"

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: { q?: string }
}) {
  const q = searchParams.q || ""
  const supabase = createAdminClient()

  let list: any[] = []

  if (q.length >= 2) {
    // Search by name, phone, email
    const { data: byName } = await supabase
      .from("customers")
      .select("id,name,customer_type,email,phone_primary,account_status")
      .or(`name.ilike.%${q}%,phone_primary.ilike.%${q}%,email.ilike.%${q}%`)
      .eq("account_status", "active")
      .order("name")
      .limit(50)

    // Search by address or city
    const { data: byAddress } = await supabase
      .from("customer_properties")
      .select("customer_id,address,customers(id,name,customer_type,email,phone_primary,account_status)")
      .or(`address.ilike.%${q.replace(/[,()]/g, " ")}%,city.ilike.%${q.replace(/[,()]/g, " ")}%`)
      .limit(50)

    const existingIds = new Set((byName || []).map((c: any) => c.id))
    const fromAddress = (byAddress || [])
      .filter((p: any) => p.customers && !existingIds.has(p.customers.id))
      .map((p: any) => p.customers)

    list = [...(byName || []), ...fromAddress]
  } else {
    const { data } = await supabase
      .from("customers")
      .select("id,name,customer_type,email,phone_primary,account_status")
      .order("name")
    list = data || []
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {q ? `${list.length} results for "${q}"` : `${list.length} customers`}
          </p>
        </div>
      </div>

      <form method="GET" action="/customers">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Search by name, phone, email, address or city..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm"
          />
          {q && (
            <a href="/customers"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-semibold">
              Clear
            </a>
          )}
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Name</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Type</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Phone</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Email</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wide">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {list.length === 0 ? (
              <tr><td colSpan={5} className="py-12 text-center text-slate-400">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p>{q ? `No customers found for "${q}"` : "No customers yet"}</p>
                {q && (
                  <a href="/customers" className="text-blue-600 text-sm mt-1 inline-block hover:underline">
                    Show all customers
                  </a>
                )}
              </td></tr>
            ) : list.map((c: any) => (
              <tr key={c.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="px-5 py-3">
                  <Link href={`/customers/${c.id}`} className="font-medium text-slate-800 hover:text-blue-600 hover:underline">
                    {c.name}
                  </Link>
                </td>
                <td className="px-5 py-3">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${c.customer_type === "commercial" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                    {c.customer_type === "commercial" ? <Building2 className="h-3 w-3" /> : <Home className="h-3 w-3" />}
                    {c.customer_type}
                  </span>
                </td>
                <td className="px-5 py-3 text-slate-600">{c.phone_primary || "—"}</td>
                <td className="px-5 py-3 text-slate-600">{c.email || "—"}</td>
                <td className="px-5 py-3">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${c.account_status === "active" ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}`}>
                    {c.account_status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}