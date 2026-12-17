// PATCH:a2p-pages-v1
import { redirect } from "next/navigation"

// Las politicas viven en /terms; esta ruta vieja solo redirige.
export default function SmsTermsRedirect() {
  redirect("/terms")
}
