import { useState } from 'react'
import type { useJobPostingAttachmentDraft } from '../job-posting-attachments/useJobPostingAttachmentDraft'
import { useCreateJobPostingMutation, useUpdateJobPostingMutation } from './hooks'
import type { JobPostingDetail, JobPostingInput } from './types'

type SourceDraft = Pick<ReturnType<typeof useJobPostingAttachmentDraft>, 'clear' | 'save'>

export function useJobPostingCreateFlow(sourceDraft: SourceDraft) {
  const create = useCreateJobPostingMutation()
  const update = useUpdateJobPostingMutation()
  const [createdPosting, setCreatedPosting] = useState<JobPostingDetail | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [messages, setMessages] = useState<string[]>([])

  const reset = () => {
    sourceDraft.clear()
    setCreatedPosting(null)
    setError(null)
    setMessages([])
  }

  const save = async (input: JobPostingInput) => {
    setPending(true)
    setError(null)
    setMessages([])
    try {
      const posting = createdPosting
        ? await update.mutateAsync({ id: createdPosting.id, input })
        : await create.mutateAsync(input)
      setCreatedPosting(posting)

      const attachmentResult = await sourceDraft.save(posting.id)
      if (attachmentResult.failures.length) {
        setMessages([
          '채용공고 기본 정보는 저장되었습니다. 실패한 원본 파일만 다시 저장해 주세요.',
          ...attachmentResult.failures,
        ])
        return { complete: false, posting }
      }
      return { complete: true, posting }
    } catch (saveError) {
      setError(saveError)
      throw saveError
    } finally {
      setPending(false)
    }
  }

  return { createdPosting, pending, error, messages, reset, save }
}

