"use client"
import { useState, useRef, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Camera, Trash2, CheckCircle2 } from "lucide-react"

export function PhotoUpload({ jobId }: { jobId: string }) {
  const [uploading, setUploading] = useState(false)
  const [photos, setPhotos] = useState<any[]>([])
  const [error, setError] = useState("")
  const [deleting, setDeleting] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  async function loadPhotos() {
    const { data } = await supabase
      .from("attachments")
      .select("id,storage_key,file_name")
      .eq("job_id", jobId)
      .order("created_at")
    setPhotos(data || [])
  }

  useEffect(() => { loadPhotos() }, [jobId])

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

      const { data: { publicUrl } } = supabase.storage
        .from("job-photos").getPublicUrl(fileName)

      const res = await fetch("/api/attachments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: jobId,
          storage_key: fileName,
          attachment_type: "photo_during",
          file_name: file.name,
        }),
      })

      if (!res.ok) throw new Error("Failed to save photo")

      await loadPhotos()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  async function handleDelete(photo: any) {
    setDeleting(photo.id)
    try {
      await supabase.storage.from("job-photos").remove([photo.storage_key])
      await supabase.from("attachments").delete().eq("id", photo.id)
      setPhotos(prev => prev.filter(p => p.id !== photo.id))
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhoto}
        className="hidden"
        id={"photo-" + jobId}
      />

      <label htmlFor={"photo-" + jobId}
        className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-500 cursor-pointer hover:border-blue-300 hover:text-blue-500 transition-colors">
        {uploading ? "Uploading..." : (
          <>
            <Camera className="h-4 w-4" />
            Take Photo
          </>
        )}
      </label>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((photo: any) => {
            const { data: { publicUrl } } = supabase.storage
              .from("job-photos").getPublicUrl(photo.storage_key)
            return (
              <div key={photo.id} className="relative aspect-square rounded-lg overflow-hidden bg-slate-100">
                <img src={publicUrl} alt="Job photo" className="w-full h-full object-cover" />
                <button
                  onClick={() => handleDelete(photo)}
                  disabled={deleting === photo.id}
                  className="absolute top-1 right-1 w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center shadow-sm active:scale-95">
                  {deleting === photo.id
                    ? <span className="text-xs">...</span>
                    : <Trash2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}