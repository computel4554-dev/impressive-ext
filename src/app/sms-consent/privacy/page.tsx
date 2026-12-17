// PATCH:a2p-pages-v1
import { redirect } from "next/navigation"

// Las politicas viven en /privacy; esta ruta vieja solo redirige.
export default function SmsPrivacyRedirect() {
  redirect("/privacy")
}
