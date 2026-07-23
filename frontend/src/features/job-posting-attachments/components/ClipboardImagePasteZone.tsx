const imageTypes = new Set(['image/png', 'image/jpeg', 'image/webp'])

export function pastedFileName(type: string, now = new Date()) {
  const stamp = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((part) => String(part).padStart(2, '0')).join('')
  const extension = type === 'image/jpeg' ? 'jpg' : type.split('/')[1]
  return `채용공고_캡처_${stamp}.${extension}`
}

export function ClipboardImagePasteZone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const paste = (event: React.ClipboardEvent<HTMLButtonElement>) => {
    const files: File[] = []
    for (const item of Array.from(event.clipboardData.items)) {
      if (item.kind !== 'file' || !imageTypes.has(item.type)) continue
      const blob = item.getAsFile()
      if (blob) files.push(new File([blob], pastedFileName(item.type), { type: item.type, lastModified: Date.now() }))
    }
    if (files.length) { event.preventDefault(); onFiles(files) }
  }
  return <button type="button" className="clipboard-paste-zone" onPaste={paste} aria-label="캡처 이미지 붙여넣기">📋 캡처 이미지 붙여넣기 (Ctrl+V)</button>
}
