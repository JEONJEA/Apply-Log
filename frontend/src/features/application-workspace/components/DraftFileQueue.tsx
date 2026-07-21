import { useEffect, useRef, useState } from 'react'

export type DraftQueuedFile = { id: string; file: File; url?: string }

const imageTypes = new Set(['image/png', 'image/jpeg', 'image/webp'])

function pastedName(type: string) {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
  const extension = type === 'image/jpeg' ? 'jpg' : type.split('/')[1]
  return `채용공고_캡처_${stamp}.${extension}`
}

export function DraftFileQueue({ label, accept, files, onChange, pasteImages = false }: {
  label: string
  accept: string
  files: DraftQueuedFile[]
  onChange: (files: DraftQueuedFile[]) => void
  pasteImages?: boolean
}) {
  const urls = useRef(new Set<string>())
  useEffect(() => () => { urls.current.forEach((url) => URL.revokeObjectURL(url)) }, [])

  const add = (incoming: File[]) => {
    const queued = incoming.map((file) => {
      const url = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
      if (url) urls.current.add(url)
      return { id: crypto.randomUUID(), file, url }
    })
    onChange([...files, ...queued])
  }
  const remove = (id: string) => {
    const target = files.find((item) => item.id === id)
    if (target?.url) { URL.revokeObjectURL(target.url); urls.current.delete(target.url) }
    onChange(files.filter((item) => item.id !== id))
  }
  const paste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    const pasted: File[] = []
    for (const item of Array.from(event.clipboardData.items)) {
      if (item.kind !== 'file' || !imageTypes.has(item.type)) continue
      const blob = item.getAsFile()
      if (blob) pasted.push(new File([blob], pastedName(item.type), { type: item.type, lastModified: Date.now() }))
    }
    if (pasted.length) { event.preventDefault(); add(pasted) }
  }

  return <div className="draft-file-queue">
    {pasteImages && <div className="clipboard-paste-zone" tabIndex={0} onPaste={paste}
      aria-label="채용공고 캡처 이미지 붙여넣기 영역">기본 정보 저장 전에도 캡처를 붙여넣을 수 있습니다. Ctrl+V</div>}
    <label>{label}<input aria-label={label} type="file" accept={accept} multiple
      onChange={(event) => { add(Array.from(event.target.files ?? [])); event.target.value = '' }} /></label>
    {!files.length ? <p className="empty-state">선택된 파일이 없습니다.</p> : <ul className="pasted-image-list">
      {files.map((item) => <li key={item.id}>
        {item.url && <img src={item.url} alt={item.file.name} />}
        <span>{item.file.name}</span>
        <button type="button" className="secondary" onClick={() => remove(item.id)}>선택 취소</button>
      </li>)}
    </ul>}
  </div>
}
