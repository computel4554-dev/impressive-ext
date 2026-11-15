"use client"
import { useState, useRef, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Camera, ImagePlus, Trash2 } from "lucide-react"

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
  ])
}

async function compressImage(file: File, maxSizeKB = 800): Promise<Blob> {
  return new Promise((resolve, reject) => {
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
          if (!blob) { reject(new Error("Could not process this photo.")); return }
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

    // THIS WAS MISSING — without it, a photo that fails to load hangs forever
    // and "Uploading..." never goes away.
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Could not open this photo. Try taking it again."))
    }

    img.src = url
  })
}

function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video")
    video.preload = "metadata"
    const url = URL.createObjectURL(file)
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve(video.duration)
    }
    video.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Could not read this video file."))
    }
    video.src = url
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
      .select("id,storage_key,file_name,attachment_type")
      .eq("job_id", jobId)
      .order("created_at")
    setPhotos(data || [])
  }

  useEffect(() => { loadPhotos() }, [jobId])

  async function processAndUpload(file: File) {
    const isVideo = file.type.startsWith("video/")

    if (isVideo) {
      if (file.size > 50 * 1024 * 1024) {
        throw new Error("Video is too large (" + Math.round(file.size / 1048576) + " MB). Max 50 MB. Record at 720p or a shorter clip.")
      }
      const duration = await getVideoDuration(file)
      if (duration > 180) {
        throw new Error("Videos must be 3 minutes (180 seconds) or shorter. Please record a shorter clip.")
      }

      const ext = (file.name.split(".").pop() || "mp4").toLowerCase()
      const fileName = jobId + "/" + Date.now() + "." + ext

      const { error: uploadError } = await supabase.storage
        .from("job-photos")
        .upload(fileName, file, {
          upsert: true,
          contentType: file.type || "video/mp4",
        })
      if (uploadError) throw new Error(uploadError.message)

      const res = await fetch("/api/attachments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: jobId,
          storage_key: fileName,
          attachment_type: "video_during",
          file_name: file.name,
        }),
      })
      if (!res.ok) throw new Error("Failed to save video record")
    } else {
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
    }
  }

  async function handleFile(file: File) {
    if (!file) return
    setUploading(true)
    setError("")
    try {
      await withTimeout(
        processAndUpload(file),
        180000,
        "This is taking too long — check your connection and try again."
      )
      await loadPhotos()
    } catch (err: any) {
      setError(err.message || "Upload failed. Please try again.")
    } finally {
      setUploading(false)
      if (cameraRef.current) cameraRef.current.value = ""
      if (galleryRef.current) galleryRef.current.value = ""
    }
  }

  async function handleDelete(photo: any) {
    if (!window.confirm("Delete this file? This cannot be undone.")) return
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
      {/* Hidden inputs — now accept photo AND video */}
      <input ref={cameraRef} type="file" accept="image/*,video/*" capture="environment"
        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="hidden" id={"cam-" + jobId} />
      <input ref={galleryRef} type="file" accept="image/*,video/*"
        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="hidden" id={"gal-" + jobId} />

      {/* Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <label htmlFor={"cam-" + jobId}
          className={"flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed text-sm font-semibold cursor-pointer transition-colors " +
            (uploading ? "border-slate-200 text-slate-300 pointer-events-none" : "border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-500")}>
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
          className={"flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed text-sm font-semibold cursor-pointer transition-colors " +
            (uploading ? "border-slate-200 text-slate-300 pointer-events-none" : "border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-500")}>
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
            const isVideo = photo.attachment_type === "video_during"
            return (
              <div key={photo.id} className="relative aspect-square rounded-lg overflow-hidden bg-slate-100">
                {isVideo ? (
                  <video src={publicUrl} controls className="w-full h-full object-cover" />
                ) : (
                  <img src={publicUrl} alt="Job photo" className="w-full h-full object-cover" />
                )}
                <button
                  onClick={() => handleDelete(photo)}
                  disabled={deleting === photo.id}
                  className="absolute top-1 left-1 w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center shadow-sm active:scale-95">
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
