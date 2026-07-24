"use client"
import { useState, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Camera, Plus } from "lucide-react"

export function AdminPhotoUpload({ jobId }: { jobId: string }) {
  const [uploading, setUploading] = useState(false)
  const [photos, setPhotos] = useState<string[]>([])
  const [error, setError] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  async function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError("")
    try {
      const ext = file.name.split(".").pop()
      const fileName = `${jobId}/${Date.now()}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from("job-photos")
        .upload(fileName, file, { upsert: true })

      if (uploadError) throw new Error(uploadError.message)

      const { data: { publicUrl } } = supabase.storage
        .from("job-photos")
        .getPublicUrl(fileName)

      await fetch("/api/attachments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: jobId,
          storage_key: fileName,
          attachment_type: "photo_admin",
          file_name: file.name,
        }),
      })

      setPhotos(prev => [...prev, publicUrl])
    } catch (err: any) {
      setError(err.message)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
      <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Add Photos</h2>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhoto}
        className="hidden"
        id={`admin-photo-${jobId}`}
      />

      <label htmlFor={`admin-photo-${jobId}`}
        className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-500 cursor-pointer hover:border-blue-300 hover:text-blue-500 transition-colors">
        {uploading ? (
          <span>Uploading...</span>
        ) : (
          <>
            <Camera className="h-4 w-4" />
            Take or Upload Photo
          </>
        )}
      </label>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((url, i) => (
            <a key={i} href={url} target="_blank" rel="noopener noreferrer"
              className="aspect-square rounded-lg overflow-hidden bg-slate-100 block hover:opacity-90 transition-opacity">
              <img src={url} alt={`Photo ${i+1}`} className="w-full h-full object-cover" />
            </a>
          ))}
        </div>
      )}
    </div>
  )
}