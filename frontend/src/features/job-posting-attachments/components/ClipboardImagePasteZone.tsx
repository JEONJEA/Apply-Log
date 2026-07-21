import { useEffect, useRef, useState } from 'react'

type PendingImage = { id: string; file: File; url: string; error?: string }
const imageTypes = new Set(['image/png', 'image/jpeg', 'image/webp'])

function pastedFileName(type: string) {
  const now = new Date()
  const stamp = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((part) => String(part).padStart(2, '0')).join('')
  const extension = type === 'image/jpeg' ? 'jpg' : type.split('/')[1]
  return `채용공고_캡처_${stamp}.${extension}`
}

export function ClipboardImagePasteZone({ onUpload }: { onUpload: (file: File) => Promise<void> }) {
  const [images, setImages] = useState<PendingImage[]>([])
  const [uploading, setUploading] = useState(false)
  const objectUrls = useRef(new Set<string>())
  useEffect(() => () => { objectUrls.current.forEach((url) => URL.revokeObjectURL(url)) }, [])

  const remove = (id: string) => setImages((current) => {
    const target = current.find((image) => image.id === id)
    if (target) { URL.revokeObjectURL(target.url); objectUrls.current.delete(target.url) }
    return current.filter((image) => image.id !== id)
  })
  const paste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    const added: PendingImage[] = []
    for (const item of Array.from(event.clipboardData.items)) {
      if (item.kind !== 'file' || !imageTypes.has(item.type)) continue
      const blob = item.getAsFile()
      if (!blob) continue
      const file = new File([blob], pastedFileName(item.type), { type: item.type, lastModified: Date.now() })
      const url = URL.createObjectURL(file)
      objectUrls.current.add(url)
      added.push({ id: crypto.randomUUID(), file, url })
    }
    if (added.length) {
      event.preventDefault()
      setImages((current) => [...current, ...added])
    }
  }
  const uploadAll = async () => {
    setUploading(true)
    for (const image of [...images]) {
      try {
        await onUpload(image.file)
        remove(image.id)
      } catch {
        setImages((current) => current.map((item) => item.id === image.id
          ? { ...item, error: '이미지 업로드에 실패했습니다. 다시 시도해 주세요.' } : item))
      }
    }
    setUploading(false)
  }

  return <div className="clipboard-paste-panel">
    <div className="clipboard-paste-zone" tabIndex={0} onPaste={paste} aria-label="채용공고 캡처 이미지 붙여넣기 영역">
      채용공고 캡처 이미지를 여기에 붙여넣으세요. Ctrl+V
    </div>
    {!!images.length && <>
      <ul className="pasted-image-list">{images.map((image) => <li key={image.id}>
        <img src={image.url} alt={image.file.name} />
        <span>{image.file.name}</span>
        {image.error && <span role="alert" className="field-error">{image.error}</span>}
        <button type="button" className="secondary" disabled={uploading} onClick={() => remove(image.id)}>붙여넣기 취소</button>
      </li>)}</ul>
      <button type="button" disabled={uploading} onClick={uploadAll}>{uploading ? '이미지 업로드 중…' : '붙여넣은 이미지 저장'}</button>
    </>}
  </div>
}
