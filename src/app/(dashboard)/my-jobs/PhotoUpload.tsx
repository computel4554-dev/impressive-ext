"use client"
import { useState, useRef, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Camera, ImagePlus, Trash2 } from "lucide-react"

async function compressImage(file: File, maxSizeKB = 800): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const canvas = document.createElement("canvas")
      let { width, height } = img

      // Scale down if too large
      const maxDim = 1600
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = (height / width) * maxDim
          width = maxDim
        } else {
          width = (width / height) * maxDim
          height = maxDim
        }
      }

      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext("2d")!
      ctx.drawImage(img, 0, 0, width, height)

      // Try different quality levels until under maxSizeKB
      let quality = 0.8
      const tryCompress = () => {
        canvas.toBlob((blob) => {
          if (!blob) { resolve(new Blob()); return }
          if (blob.size / 1024 > maxSizeKB && quality > 0.3) {
            quality -= 0.1
            tryCompress()
          } else {
            resolve(blob)
          }
        }, "image/jpeg", quality)
      }
      tryCompress()
    }
    img.src = url
  })
}

export function PhotoUpload({ jobId }: { jobId: string }) {
  const [uploading, setUploading] = useState(false)
  const [photos, setPhotos] = useState<any[]>([])
  const [error, setError] = useState("")
  const [deleting, setDeleting] = useState<string | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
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

  async function handleFile(file: File) {
    if (!file) return
    setUploading(true)
    setError("")
    try {
      // Compress before upload
      const compressed = await compressImage(file)
      const fileName = jobId + "/" + Date.now() + ".jpg"

      const { error: uploadError } = await supabase.storage
        .from("job-photos")
        .upload(fileName, compressed, {
          upsert: true,
          contentType: "image/jpeg",
        })

      if (uploadError) throw new Error(uploadError.message)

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

      if (!res.ok) throw new Error("Failed to save photo record")
      await loadPhotos()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setUploading(false)
      if (cameraRef.current) cameraRef.current.value = ""
      if (galleryRef.current) galleryRef.current.value = ""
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
      {/* Hidden inputs */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment"
        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="hidden" id={"cam-" + jobId} />
      <input ref={galleryRef} type="file" accept="image/*"
        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="hidden" id={"gal-" + jobId} />

      {/* Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <label htmlFor={"cam-" + jobId}
          className="flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-500 cursor-pointer hover:border-blue-300 hover:text-blue-500 transition-colors">
          {uploading ? (
            <span className="text-xs">Uploading...</span>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              Camera
            </>
          )}
        </label>
        <label htmlFor={"gal-" + jobId}
          className="flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-500 cursor-pointer hover:border-blue-300 hover:text-blue-500 transition-colors">
          {uploading ? (
            <span className="text-xs">Uploading...</span>
          ) : (
            <>
              <ImagePlus className="h-4 w-4" />
              Gallery
            </>
          )}
        </label>
      </div>

      {uploading && (
        <div className="w-full bg-slate-200 rounded-full h-1.5">
          <div className="bg-blue-600 h-1.5 rounded-full animate-pulse" style={{ width: "60%" }}></div>
        </div>
      )}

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