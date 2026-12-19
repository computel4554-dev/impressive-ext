import twilio from "twilio"

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
)

const FROM = process.env.TWILIO_PHONE_NUMBER!

export async function sendSMS(to: string, message: string) {
  try {
    if (!to || !to.match(/\d{10,}/)) {
      console.log("SMS skipped - invalid phone:", to)
      return false
    }

    // Clean phone number
    const cleaned = to.replace(/\D/g, "")
    const formatted = cleaned.startsWith("1") ? `+${cleaned}` : `+1${cleaned}`

    await client.messages.create({
      body: message,
      from: FROM,
      to: formatted,
    })

    console.log("SMS sent to:", formatted)
    return true
  } catch (err) {
    console.error("SMS error:", err)
    return false
  }
}

export function jobAssignedMessage(jobNumber: string, customerName: string, date: string, time: string, address: string) {
  return `Impressive Exterminating: You have been assigned job ${jobNumber} - ${customerName} at ${address}. Date: ${date} at ${time}. Check the app for details. Reply STOP to opt out.` // PATCH:sms-fixes-v1
}

export function jobRescheduledMessage(jobNumber: string, customerName: string, date: string, time: string) {
  return `Impressive Exterminating: Job ${jobNumber} - ${customerName} has been rescheduled to ${date} at ${time}. Check the app for details. Reply STOP to opt out.` // PATCH:sms-fixes-v1
}
export function paymentPendingMessage(technicianName: string, customerName: string, jobNumber: string, amount: number) {
  return `ImpressiveOps: ${technicianName} reports payment of $${amount.toFixed(2)} was NOT collected at job ${jobNumber} - ${customerName}. Follow up needed.`
}