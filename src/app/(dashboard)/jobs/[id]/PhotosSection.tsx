"use client"
import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Camera } from "lucide-react"

export function PhotosSection({ jobId }: { jobId: string }) {
  const [photos, setPhotos] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    async function loadPhotos() {
      const { data } = await supabase
        .from("attachments")
        .select("id,storage_key,file_name,created_at")
        .eq("job_id", jobId)
        .order("created_at")
      setPhotos(data || [])
      setLoading(false)
    }
    loadPhotos()
  }, [jobId])

  if (loading) return null

  if (photos.length === 0) return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">Photos</h2>
      <div className="text-center py-6 text-slate-300">
        <Camera className="h-8 w-8 mx-auto mb-2 opacity-40" />
        <p className="text-sm">No photos yet</p>
      </div>
    </div>
  )

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3">
        Photos ({photos.length})
      </h2>
      <div className="grid grid-cols-3 gap-2">
        {photos.map((photo: any) => {
          const { data: { publicUrl } } = supabase.storage
            .from("job-photos")
            .getPublicUrl(photo.storage_key)
          return (
            <a key={photo.id} href={publicUrl} target="_blank" rel="noopener noreferrer"
              className="aspect-square rounded-lg overflow-hidden bg-slate-100 block hover:opacity-90 transition-opacity">
              <img src={publicUrl} alt="Job photo" className="w-full h-full object-cover" />
            </a>
          )
        })}
      </div>
    </div>
  )
}