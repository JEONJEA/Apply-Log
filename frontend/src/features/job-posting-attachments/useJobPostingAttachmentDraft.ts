import { useEffect, useRef, useState } from 'react'
import { getApiError } from '../../api/errors'
import {
  deleteJobPostingAttachment,
  updateJobPostingAttachment,
  uploadJobPostingAttachment,
} from './api'
import type { JobPostingAttachment, JobPostingAttachmentType } from './types'

export type EditableAttachment = {
  key: string
  serverId?: string
  isNew?: boolean
  file?: File
  deleted?: boolean
  originalFileName: string
  contentType: string
  fileSize: number
  attachmentType: JobPostingAttachmentType
  description: string | null
  previewUrl?: string
  error?: string
}

export type AttachmentDraftSaveResult = {
  failures: string[]
}

export function attachmentMetadata(file: EditableAttachment) {
  return JSON.stringify({ attachmentType: file.attachmentType, description: file.description })
}

export function editableAttachment(file: JobPostingAttachment): EditableAttachment {
  return {
    key: file.id,
    serverId: file.id,
    originalFileName: file.originalFileName,
    contentType: file.contentType,
    fileSize: file.fileSize,
    attachmentType: file.attachmentType,
    description: file.description,
  }
}

function previewable(file: File) {
  return file.type === 'application/pdf' || ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
}

function attachmentTypeFor(file: File): JobPostingAttachmentType {
  if (file.type === 'application/pdf') return 'PDF'
  if (file.type === 'text/plain') return 'TEXT'
  if (file.type.startsWith('image/')) return 'SCREENSHOT'
  return 'OTHER'
}

export function useJobPostingAttachmentDraft() {
  const [files, setFiles] = useState<EditableAttachment[]>([])
  const [baseline, setBaseline] = useState<Record<string, string>>({})
  const objectUrls = useRef(new Set<string>())

  const revokeUrl = (url?: string) => {
    if (url && objectUrls.current.delete(url)) URL.revokeObjectURL(url)
  }
  const revokeAllUrls = () => {
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url))
    objectUrls.current.clear()
  }

  useEffect(() => () => revokeAllUrls(), [])

  const reset = (saved: JobPostingAttachment[] = []) => {
    revokeAllUrls()
    const nextFiles = saved.map(editableAttachment)
    setFiles(nextFiles)
    setBaseline(Object.fromEntries(nextFiles.map((file) => [file.serverId!, attachmentMetadata(file)])))
  }

  const clear = () => {
    revokeAllUrls()
    setFiles([])
    setBaseline({})
  }

  const add = (selected: FileList | File[], forcedType?: JobPostingAttachmentType) => {
    setFiles((items) => [...items, ...Array.from(selected).map((file) => {
      const previewUrl = previewable(file) ? URL.createObjectURL(file) : undefined
      if (previewUrl) objectUrls.current.add(previewUrl)
      return {
        key: crypto.randomUUID(),
        isNew: true,
        file,
        originalFileName: file.name,
        contentType: file.type,
        fileSize: file.size,
        attachmentType: forcedType ?? attachmentTypeFor(file),
        description: null,
        previewUrl,
      }
    })])
  }

  const patch = (key: string, change: Partial<EditableAttachment>) => {
    setFiles((items) => items.map((item) => item.key === key ? { ...item, ...change, error: undefined } : item))
  }

  const remove = (key: string) => {
    setFiles((items) => {
      const target = items.find((item) => item.key === key)
      if (target?.isNew) revokeUrl(target.previewUrl)
      return items
        .map((item) => item.key === key ? (item.isNew ? null : { ...item, deleted: true, error: undefined }) : item)
        .filter((item): item is EditableAttachment => item !== null)
    })
  }

  const restore = (key: string) => patch(key, { deleted: false })

  const dirty = files.some((file) => file.isNew || file.deleted
    || Boolean(file.serverId && baseline[file.serverId] !== attachmentMetadata(file)))

  const save = async (jobPostingId: string): Promise<AttachmentDraftSaveResult> => {
    const failures: string[] = []
    let nextFiles = files
    const nextBaseline = { ...baseline }

    const fail = (file: EditableAttachment, operation: string, error: unknown) => {
      const reason = getApiError(error)?.message ?? '요청을 완료하지 못했습니다.'
      failures.push(`채용공고 원본 파일 '${file.originalFileName}' ${operation} 실패: ${reason}`)
      nextFiles = nextFiles.map((item) => item.key === file.key ? { ...item, error: reason } : item)
    }

    for (const file of files.filter((item) => item.serverId && !item.deleted
      && baseline[item.serverId] !== attachmentMetadata(item))) {
      try {
        const updated = await updateJobPostingAttachment({
          jobPostingId,
          attachmentId: file.serverId!,
          update: { attachmentType: file.attachmentType, description: file.description },
        })
        const saved = editableAttachment(updated)
        nextFiles = nextFiles.map((item) => item.key === file.key ? { ...saved, key: file.key } : item)
        nextBaseline[updated.id] = attachmentMetadata(saved)
      } catch (error) {
        fail(file, '정보 수정', error)
      }
    }

    for (const file of files.filter((item) => item.isNew && item.file)) {
      try {
        const created = await uploadJobPostingAttachment({
          jobPostingId,
          file: file.file!,
          attachmentType: file.attachmentType,
          description: file.description,
        })
        revokeUrl(file.previewUrl)
        const saved = editableAttachment(created)
        nextFiles = nextFiles.map((item) => item.key === file.key ? { ...saved, key: file.key } : item)
        nextBaseline[created.id] = attachmentMetadata(saved)
      } catch (error) {
        fail(file, '업로드', error)
      }
    }

    for (const file of files.filter((item) => item.serverId && item.deleted)) {
      try {
        await deleteJobPostingAttachment({ jobPostingId, attachmentId: file.serverId! })
        nextFiles = nextFiles.filter((item) => item.key !== file.key)
        delete nextBaseline[file.serverId!]
      } catch (error) {
        fail(file, '삭제', error)
      }
    }

    setFiles(nextFiles)
    setBaseline(nextBaseline)
    return { failures }
  }

  return { files, dirty, reset, clear, add, patch, remove, restore, save }
}

