import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireRole } from "@/lib/api-auth"

const serviceLabels: Record<string,string> = {
  pest_control: "Pest Control", termite_inspection: "Termite Inspection",
  wood_repair: "Wood Repair", respray: "Respray", roaches: "Roaches",
  bees: "Bees", complaint: "Complaint", property_management: "Property Management",
  rodents: "Rodents", flea_treatment: "Flea Treatment", rodent_inspection: "Rodent Inspection",
  rodent_exclusion: "Rodent Exclusion", wasp_removal: "Wasp Removal",
  bedbug_treatment: "Bedbug Treatment", bedbug_inspection: "Bedbug Inspection",
  mosquito_control: "Mosquito Control", ant_elimination: "Ant Elimination",
  fumigation: "Fumigation", crew_work: "Crew Work Real Estate", quote_over_the_phone: "Quote Over the Phone", /* PATCH:services-crew-quote-v1 */ local_treatment: "Local Treatment",
  sign_off_wood: "Sign off Wood", fume_bags_drop_off: "Fume Bags Drop Off",
  alonso_personal_day: "Alonso Personal Day", mariana_personal_day: "Mariana Personal Day",
  leah_personal_day: "Leah Personal Day", spiders: "Spiders",
  rodent_follow_up: "Rodent Follow Up", under_contract_pm: "Under Contract PM",
  real_estate: "Real Estate",
}

const MONTHS = ["January","February","March","April","May","June",
  "July","August","September","October","November","December"]

export async function GET(request: NextRequest) {
  const auth = await requireRole(["owner","dispatcher"])
  if (auth.error) return auth.error
  try {
    const supabase = createAdminClient()
    const { searchParams } = request.nextUrl
    const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1))
    const year = parseInt(searchParams.get("year") || String(new Date().getFullYear()))
    const service = searchParams.get("service") || ""
    const technician = searchParams.get("technician") || ""
    const status = searchParams.get("status") || ""

    const startDate = new Date(year, month - 1, 1)
    const endDate = new Date(year, month, 0, 23, 59, 59)

    let query = supabase
      .from("jobs")
      .select("id,job_number,status,service_type,scheduled_at,amount_to_collect,amount_collected,customers(name),customer_properties(address,city),technicians(users(full_name))")
      .gte("scheduled_at", startDate.toISOString())
      .lte("scheduled_at", endDate.toISOString())
      .order("scheduled_at", { ascending: true })

    if (service) query = query.eq("service_type", service)
    if (status) query = query.eq("status", status)

    const { data: jobs } = await query
    let jobList = jobs || []
    if (technician) {
      jobList = jobList.filter((j: any) => (j.technicians as any)?.users?.full_name === technician)
    }

    // Totals
    const totalJobs = jobList.length
    const completedJobs = jobList.filter((j: any) => j.status === "completed").length
    const totalCollected = jobList.filter((j: any) => j.amount_collected).reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)
    const totalPending = jobList.filter((j: any) => !j.amount_collected && j.amount_to_collect).reduce((sum: number, j: any) => sum + (Number(j.amount_to_collect) || 0), 0)

    // Generate HTML for PDF
    const rows = jobList.map((job: any) => {
      const customer = (job.customers as any)?.name || "—"
      const address = (job.customer_properties as any)?.address || "—"
      const tech = (job.technicians as any)?.users?.full_name || "Unassigned"
      const date = job.scheduled_at
        ? new Date(job.scheduled_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" })
        : "—"
      const time = job.scheduled_at
        ? new Date(job.scheduled_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" })
        : ""
      const svc = serviceLabels[job.service_type] || job.service_type
      const statusLabel = job.status?.replace(/_/g, " ") || "—"
      const amount = job.amount_to_collect
        ? `$${Number(job.amount_to_collect).toFixed(2)} ${job.amount_collected ? "(✓)" : "(pending)"}`
        : "—"

      const statusBg = job.status === "completed" ? "#dcfce7" : job.status === "cancelled" ? "#fee2e2" : "#f1f5f9"
      const statusColor = job.status === "completed" ? "#166534" : job.status === "cancelled" ? "#991b1b" : "#475569"

      return `
        <tr>
          <td>${date}<br><small style="color:#94a3b8">${time}</small></td>
          <td style="font-family:monospace;font-size:11px;color:#2563eb">${job.job_number}</td>
          <td><strong>${customer}</strong><br><small style="color:#94a3b8">${address}</small></td>
          <td>${svc}</td>
          <td>${tech}</td>
          <td><span style="background:${statusBg};color:${statusColor};padding:2px 8px;border-radius:99px;font-size:11px;font-weight:600">${statusLabel}</span></td>
          <td>${amount}</td>
        </tr>
      `
    }).join("")

    const filterLabel = [
      service ? serviceLabels[service] || service : "",
      technician || "",
      status ? status.replace(/_/g, " ") : "",
    ].filter(Boolean).join(" · ")

    const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, sans-serif; font-size: 12px; color: #1e293b; padding: 24px; }
  .header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 2px solid #0A2A7A; }
  .title { font-size: 20px; font-weight: 700; color: #0A2A7A; }
  .subtitle { font-size: 11px; color: #64748b; margin-top: 2px; }
  .stats { display: flex; gap: 16px; margin-bottom: 20px; }
  .stat { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 16px; text-align: center; flex: 1; }
  .stat-num { font-size: 22px; font-weight: 700; }
  .stat-label { font-size: 10px; color: #94a3b8; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { background: #0A2A7A; color: white; padding: 8px 10px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; }
  td { padding: 8px 10px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  small { font-size: 10px; }
  .footer { margin-top: 20px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #94a3b8; text-align: center; }
</style>
</head>
<body>
<div class="header">
  <div>
    <div class="title">Impressive Exterminating</div>
    <div class="subtitle">Service Report — ${MONTHS[month-1]} ${year}${filterLabel ? " · " + filterLabel : ""}</div>
    <div class="subtitle">Generated: ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</div>
  </div>
  <div style="text-align:right;color:#64748b;font-size:11px">
    <div style="font-weight:700;color:#0A2A7A;font-size:14px">(951) 279-3100</div>
    <div>1030 N. Mountain Ave #319</div>
    <div>Ontario, CA 91762</div>
  </div>
</div>

<div class="stats">
  <div class="stat"><div class="stat-num" style="color:#1e293b">${totalJobs}</div><div class="stat-label">Total Jobs</div></div>
  <div class="stat"><div class="stat-num" style="color:#16a34a">${completedJobs}</div><div class="stat-label">Completed</div></div>
  <div class="stat"><div class="stat-num" style="color:#2563eb">$${totalCollected.toFixed(2)}</div><div class="stat-label">Collected</div></div>
  <div class="stat"><div class="stat-num" style="color:#d97706">$${totalPending.toFixed(2)}</div><div class="stat-label">Pending Payment</div></div>
</div>

<table>
  <thead>
    <tr>
      <th>Date</th>
      <th>Job #</th>
      <th>Customer</th>
      <th>Service</th>
      <th>Technician</th>
      <th>Status</th>
      <th>Amount</th>
    </tr>
  </thead>
  <tbody>
    ${rows || '<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:24px">No jobs found</td></tr>'}
  </tbody>
</table>

<div class="footer">
  Impressive Exterminating · Licensed · Insured · EPA Certified · PR# 5080
</div>
</body>
</html>`

    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
      },
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}