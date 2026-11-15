"use client"
import { useState, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Camera, ImagePlus } from "lucide-react"

const MAX_VIDEO_SECONDS = 180
const MAX_VIDEO_MB = 50

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms)
    promise.then(
      (value) => { clearTimeout(timer); resolve(value) },
      (err) => { clearTimeout(timer); reject(err) }
    )
  })
}

async function compressImage(file: File, maxSizeKB = 800): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const canvas = document.createElement("canvas")
      let { width, height } = img
      const maxDim = 1600
      if (width > maxDim || height > maxDim) {
        if (width > height) { height = (height / width) * maxDim; width = maxDim }
        else { width = (width / height) * maxDim; height = maxDim }
      }
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext("2d")!
      ctx.drawImage(img, 0, 0, width, height)
      let quality = 0.8
      const tryCompress = () => {
        canvas.toBlob((blob) => {
          if (!blob) { resolve(new Blob()); return }
          if (blob.size / 1024 > maxSizeKB && quality > 0.3) {
            quality -= 0.1
            tryCompress()
          } else { resolve(blob) }
        }, "image/jpeg", quality)
      }
      tryCompress()
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Could not read this image. Please try again."))
    }
    img.src = url
  })
}

function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video")
    const url = URL.createObjectURL(file)
    video.preload = "metadata"
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve(video.duration)
    }
    video.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Could not read this video. Please try again."))
    }
    video.src = url
  })
}

export function AdminPhotoUpload({ jobId }: { jobId: string }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  async function processAndUpload(file: File) {
    if (file.type.startsWith("video/")) {
      if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
        throw new Error("Video is too large (" + Math.round(file.size / 1048576) + " MB). Max " + MAX_VIDEO_MB + " MB. Record at 720p or a shorter clip.")
      }
      const duration = await getVideoDuration(file)
      if (duration > MAX_VIDEO_SECONDS) {
        throw new Error(`Video is too long (${Math.round(duration)}s). Max ${MAX_VIDEO_SECONDS} seconds.`)
      }

      const ext = file.name.split(".").pop() || "mp4"
      const fileName = jobId + "/" + Date.now() + "." + ext

      const { error: uploadError } = await supabase.storage
        .from("job-photos")
        .upload(fileName, file, { upsert: true, contentType: file.type || "video/mp4" })

      if (uploadError) throw new Error(uploadError.message)

      const res = await fetch("/api/attachments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: jobId,
          storage_key: fileName,
          attachment_type: "video_admin",
          file_name: file.name,
        }),
      })

      if (!res.ok) throw new Error("Failed to save video")
    } else {
      const compressed = await compressImage(file)
      const fileName = jobId + "/" + Date.now() + ".jpg"

      const { error: uploadError } = await supabase.storage
        .from("job-photos")
        .upload(fileName, compressed, { upsert: true, contentType: "image/jpeg" })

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

      if (!res.ok) throw new Error("Failed to save photo")
    }
  }

  async function handleFile(file: File) {
    if (!file) return
    setUploading(true)
    setError("")
    try {
      await withTimeout(processAndUpload(file), 180000, "Upload timed out. Please check your connection and try again.")
      window.location.reload()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setUploading(false)
      if (cameraRef.current) cameraRef.current.value = ""
      if (galleryRef.current) galleryRef.current.value = ""
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
      <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wide">Add Photos & Videos</h2>

      <input ref={cameraRef} type="file" accept="image/*,video/*" capture="environment"
        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="hidden" id={"admin-cam-" + jobId} />
      <input ref={galleryRef} type="file" accept="image/*,video/*"
        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="hidden" id={"admin-gal-" + jobId} />

      <div className="grid grid-cols-2 gap-2">
        <label htmlFor={"admin-cam-" + jobId}
          className="flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-500 cursor-pointer hover:border-blue-300 hover:text-blue-500 transition-colors">
          <Camera className="h-4 w-4" />
          {uploading ? "Uploading..." : "Camera"}
        </label>
        <label htmlFor={"admin-gal-" + jobId}
          className="flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-500 cursor-pointer hover:border-blue-300 hover:text-blue-500 transition-colors">
          <ImagePlus className="h-4 w-4" />
          {uploading ? "Uploading..." : "Gallery"}
        </label>
      </div>

      <p className="text-[11px] text-slate-400">Videos are limited to {MAX_VIDEO_SECONDS} seconds and {MAX_VIDEO_MB} MB.</p>

      {uploading && (
        <div className="w-full bg-slate-200 rounded-full h-1.5">
          <div className="bg-blue-600 h-1.5 rounded-full animate-pulse" style={{ width: "60%" }}></div>
        </div>
      )}

      {error && (
        <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>
      )}
    </div>
  )
}
