import { useEffect, type ClipboardEvent, type DragEvent, type FormEvent, useState } from 'react'
import { downloadApplicationAsset, previewApplicationAsset } from '../api'
import type { DocumentBlock } from '../types'
import { saveBlobResponse } from '../../../utils/files'

interface Props {
  sectionLabel: string
  blocks: DocumentBlock[]
  applicationId?: string
  onChange: (blocks: DocumentBlock[]) => void
  onUpload: (file: File, purpose: 'INLINE_IMAGE' | 'ATTACHMENT' | 'SUBMISSION') => Promise<DocumentBlock>
  onDraftTextChange?: (text: string) => void
}

function newBlock(type: 'paragraph' | 'link' | 'image' | 'file', value: Partial<DocumentBlock> = {}): DocumentBlock {
  return { id: crypto.randomUUID(), type, ...value }
}

function PreviewImage({ applicationId, block }: { applicationId?: string; block: DocumentBlock }) {
  const localUrl = block.previewUrl
  const [url, setUrl] = useState(localUrl)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl: string | undefined
    setLoadError(false)
    if (applicationId && block.assetId) {
      setUrl(undefined)
      void previewApplicationAsset(applicationId, block.assetId).then((blob) => {
        if (!active) return
        const nextUrl = URL.createObjectURL(blob)
        objectUrl = nextUrl
        setUrl(nextUrl)
      }).catch(() => {
        if (!active) return
        setUrl(undefined)
        setLoadError(true)
      })
    } else {
      setUrl(localUrl)
    }
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [applicationId, block.assetId, localUrl])

  if (loadError) return <p className="document-asset-missing" role="alert">이미지를 불러오지 못했습니다. 다시 저장해 주세요.</p>
  if (!url) return <p className="document-asset-missing">이미지를 불러오는 중입니다.</p>
  return <img className="document-inline-image" src={url} alt={block.assetName ?? ''} onError={() => setLoadError(true)} />
}

function AssetFileBlock({ applicationId, block }: { applicationId?: string; block: DocumentBlock }) {
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const download = async () => {
    if (!applicationId || !block.assetId) return
    setDownloading(true)
    setError(null)
    try {
      const response = await downloadApplicationAsset(applicationId, block.assetId)
      saveBlobResponse(response, block.assetName ?? '첨부파일')
    } catch {
      setError('파일을 다운로드하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      setDownloading(false)
    }
  }

  return <div className="document-file-block">
    <p>첨부 파일: {block.assetName ?? '파일'}</p>
    {applicationId && block.assetId
      ? <button type="button" className="secondary" disabled={downloading} onClick={() => void download()}>{downloading ? '다운로드 중…' : '다운로드'}</button>
      : <p className="field-help">저장 후 다운로드할 수 있습니다.</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
  </div>
}

export function DocumentSectionEditor({ sectionLabel, blocks, applicationId, onChange, onUpload, onDraftTextChange }: Props) {
  const updateText = (id: string, text: string) => {
    onChange(text ? blocks.map((block) => block.id === id ? { ...block, text } : block) : blocks.filter((block) => block.id !== id))
  }

  const commitDraftText = (event: FormEvent<HTMLParagraphElement>) => {
    const text = event.currentTarget.textContent ?? ''
    // React does not control the blank contentEditable's children. Clear it only
    // after blur so the committed paragraph is not rendered twice.
    event.currentTarget.textContent = ''
    if (text) onChange([...blocks, newBlock('paragraph', { text })])
  }

  const handlePaste = async (event: ClipboardEvent<HTMLDivElement>) => {
    const imageItem = Array.from(event.clipboardData.items).find((item) => item.kind === 'file' && item.type.startsWith('image/'))
    if (imageItem) {
      const file = imageItem.getAsFile()
      if (!file) return
      event.preventDefault()
      try {
        const uploadFile = file.name ? file : new File([file], 'pasted-image.png', { type: file.type })
        onChange([...blocks, await onUpload(uploadFile, 'INLINE_IMAGE')])
      } catch {
        // The parent keeps the current document so the user can retry the paste.
      }
      return
    }

    const pastedText = event.clipboardData.getData('text/plain').trim()
    if (/^https?:\/\/\S+$/i.test(pastedText)) {
      event.preventDefault()
      onChange([...blocks, newBlock('link', { url: pastedText, label: pastedText })])
    }
  }

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    const file = Array.from(event.dataTransfer.files)[0]
    if (!file) return
    event.preventDefault()
    try {
      onChange([...blocks, await onUpload(file, file.type.startsWith('image/') ? 'INLINE_IMAGE' : 'ATTACHMENT')])
    } catch {
      // The page displays the save/upload error outside the blank document surface.
    }
  }

  return <div className="document-section-editor" onPaste={(event) => void handlePaste(event)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => void handleDrop(event)}>
    {blocks.map((block) => {
      const remove = <button type="button" className="document-block-delete" aria-label={`${sectionLabel} 블록 삭제`} onClick={() => onChange(blocks.filter((item) => item.id !== block.id))}>삭제</button>
      if (block.type === 'paragraph') {
        return <div key={block.id} className="document-block"><p className="document-paragraph" contentEditable suppressContentEditableWarning
          onBlur={(event) => updateText(block.id, event.currentTarget.textContent ?? '')}>{block.text}</p>{remove}</div>
      }
      if (block.type === 'link') {
        return <div key={block.id} className="document-block"><p className="document-link-block"><a href={block.url} target="_blank" rel="noreferrer">{block.label ?? block.url}</a></p>{remove}</div>
      }
      if (block.type === 'image') {
        return <div className="document-block document-image-block" key={block.id}><PreviewImage applicationId={applicationId} block={block} />{remove}</div>
      }
      return <div className="document-block" key={block.id}><AssetFileBlock applicationId={applicationId} block={block} />{remove}</div>
    })}
    <div className="document-block"><p className="document-caret" contentEditable suppressContentEditableWarning
      aria-label={`${sectionLabel} 내용`} onInput={(event) => onDraftTextChange?.(event.currentTarget.textContent ?? '')} onBlur={commitDraftText} /></div>
  </div>
}
