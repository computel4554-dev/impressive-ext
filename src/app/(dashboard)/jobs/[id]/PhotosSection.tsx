"use client"
import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Camera, Trash2 } from "lucide-react"

export function PhotosSection({ jobId }: { jobId: string }) {
  const [photos, setPhotos] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState<string | null>(null)
  const supabase = createClient()

  async function loadPhotos() {
    const { data } = await supabase
      .from("attachments")
      .select("id,storage_key,file_name,created_at,attachment_type")
      .eq("job_id", jobId)
      .order("created_at")
    setPhotos(data || [])
    setLoading(false)
  }

  useEffect(() => { loadPhotos() }, [jobId])

  async function handleDelete(photo: any) {
    if (!window.confirm("Delete this file? This cannot be undone.")) return
    setDeleting(photo.id)
    try {
      await supabase.storage.from("job-photos").remove([photo.storage_key])
      await supabase.from("attachments").delete().eq("id", photo.id)
      setPhotos(prev => prev.filter(p => p.id !== photo.id))
    } catch (err) {
      console.error("Delete error:", err)
    } finally {
      setDeleting(null)
    }
  }

  if (loading) return null

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">
        Photos & Videos {photos.length > 0 && `(${photos.length})`}
      </h2>
      {photos.length === 0 ? (
        <div className="text-center py-6 text-slate-300">
          <Camera className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No photos or videos yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((photo: any) => {
            const { data: { publicUrl } } = supabase.storage
              .from("job-photos")
              .getPublicUrl(photo.storage_key)
            const isVideo = (photo.attachment_type || "").startsWith("video")
            return (
              <div key={photo.id} className="relative group aspect-square rounded-lg overflow-hidden bg-slate-100">
                {isVideo ? (
                  <video src={publicUrl} controls className="w-full h-full object-cover" />
                ) : (
                  <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                    <img src={publicUrl} alt="Job photo" className="w-full h-full object-cover" />
                  </a>
                )}
                <button
                  onClick={() => handleDelete(photo)}
                  disabled={deleting === photo.id}
                  className="absolute top-1 left-1 w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                  title="Delete">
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
