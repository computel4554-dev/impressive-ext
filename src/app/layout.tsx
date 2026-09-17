import type { Metadata } from "next"
import "./globals.css"
import QuickNotesButton from "@/components/QuickNotesButton"
export const metadata: Metadata = {
  title: "ImpressiveOps",
  description: "Impressive Exterminating Field Operations Platform",
  manifest: "/manifest.json",
  themeColor: "#0A2A7A",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ImpressiveOps",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
        <link rel="apple-touch-icon" href="/icon-192x192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="ImpressiveOps" />
      </head>
      <body>{children} <QuickNotesButton /></body>
    </html>
  )
}