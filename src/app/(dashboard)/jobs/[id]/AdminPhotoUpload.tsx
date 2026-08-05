"use client"
import { useState, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Camera } from "lucide-react"

export function AdminPhotoUpload({ jobId }: { jobId: string }) {
  const [uploading, setUploading] = useState(false)
  const [uploaded, setUploaded] = useState(0)
  const [error, setError] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  async function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError("")
    try {
      const ext = file.name.split(".").pop() || "jpg"
      const fileName = jobId + "/" + Date.now() + "." + ext

      const { error: uploadError } = await supabase.storage
        .from("job-photos")
        .upload(fileName, file, { upsert: true })

      if (uploadError) throw new Error(uploadError.message)

      const res = await fetch("/api/attachments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: jobId,
          storage_key: fileName,
          attachment_type: "photo_admin",
          file_name: file.name,
        }),
      })

      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to save photo record")
      }

      setUploaded(prev => prev + 1)
      // Reload page to show new photo in PhotosSection
      window.location.reload()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
      <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Add Photo</h2>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhoto}
        className="hidden"
        id={"admin-photo-" + jobId}
      />
      <label htmlFor={"admin-photo-" + jobId}
        className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-500 cursor-pointer hover:border-blue-300 hover:text-blue-500 transition-colors">
        {uploading ? "Uploading..." : (
          <>
            <Camera className="h-4 w-4" />
            Take or Upload Photo
          </>
        )}
      </label>
      {error && (
        <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}
    </div>
  )
}