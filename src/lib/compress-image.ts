/**
 * Browser-side image downscaling before upload (JPEG). Keeps requests under
 * the hosting body-size limit; the server still validates every file by its
 * signature and size. Returns the original file when it is already small,
 * not an image, or cannot be processed.
 */
export async function compressImage(
  file: File,
  { maxEdge = 2000, quality = 0.86, skipBelowBytes = 900 * 1024 }: { maxEdge?: number; quality?: number; skipBelowBytes?: number } = {},
): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < skipBelowBytes) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
  } catch {
    return file
  }
}
