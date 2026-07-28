import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getApiError } from '../../../api/errors'
import { updateApplication } from '../../applications/api'
import { applicationKeys } from '../../applications/hooks'
import type { ApplicationDetail } from '../../applications/types'
import { createCoverLetterQuestion, deleteCoverLetterQuestion, updateCoverLetterQuestion, upsertCoverLetterAnswer } from '../../cover-letters/api'
import { coverLetterKeys } from '../../cover-letters/hooks'
import type { AnswerStatus, CoverLetterAnswerInput, CoverLetterQuestion, CoverLetterQuestionInput } from '../../cover-letters/types'
import { codePointCount } from '../../cover-letters/utils'
import { dashboardKeys } from '../../dashboard/hooks'
import { updateJobPosting } from '../../job-postings/api'
import { jobPostingKeys } from '../../job-postings/hooks'
import type { JobPostingDetail, JobPostingInput } from '../../job-postings/types'
import { createRecruitmentStage, deleteRecruitmentStage, updateRecruitmentStage } from '../../recruitment-stages/api'
import { recruitmentStageKeys } from '../../recruitment-stages/hooks'
import type { RecruitmentStage, RecruitmentStageInput } from '../../recruitment-stages/types'
import type { SubmissionFile, SubmissionFileType } from '../../submission-files/types'
import { deleteSubmissionFile, updateSubmissionFile, uploadSubmissionFile } from '../../submission-files/api'
import { submissionFileKeys } from '../../submission-files/hooks'
import { deleteJobPostingAttachment, updateJobPostingAttachment, uploadJobPostingAttachment } from '../../job-posting-attachments/api'
import { attachmentKeys } from '../../job-posting-attachments/hooks'
import type { JobPostingAttachment, JobPostingAttachmentType } from '../../job-posting-attachments/types'

export type EditableStage = RecruitmentStageInput & { key: string; serverId?: string; deleted?: boolean }
export type EditableCoverLetter = {
  key: string
  serverId?: string
  deleted?: boolean
  content: string
  sequence: number
  characterLimit: number | null
  answer: CoverLetterAnswerInput | null
}
export type EditableSubmissionFile = {
  key: string; serverId?: string; isNew?: boolean; file?: File; deleted?: boolean
  originalFileName: string; contentType: string; fileSize: number
  fileType: SubmissionFileType; description: string | null; error?: string
}
export type EditableAttachment = {
  key: string; serverId?: string; isNew?: boolean; file?: File; deleted?: boolean
  originalFileName: string; contentType: string; fileSize: number
  attachmentType: JobPostingAttachmentType; description: string | null
  previewUrl?: string; error?: string
}

type QuestionBaseline = { question: string; answer: string | null }
type Baseline = {
  application: string
  posting: string | null
  stages: Record<string, string>
  questions: Record<string, QuestionBaseline>
  files: Record<string, string>
  attachments: Record<string, string>
}

const stageInput = (stage: RecruitmentStageInput): RecruitmentStageInput => ({
  name: stage.name, sequence: stage.sequence, scheduledAt: stage.scheduledAt,
  completedAt: stage.completedAt, status: stage.status, memo: stage.memo,
})
const encodeStage = (stage: RecruitmentStageInput) => JSON.stringify(stageInput(stage))
const applicationInput = (application: ApplicationDetail) => ({
  applicationYear: application.applicationYear, half: application.half,
  employmentType: application.employmentType, appliedAt: application.appliedAt,
  status: application.status, memo: application.memo,
})
const postingInput = (posting: JobPostingDetail): JobPostingInput => ({
  companyId: posting.companyId, title: posting.title, position: posting.position,
  recruitmentStartAt: posting.recruitmentStartAt, recruitmentDeadlineAt: posting.recruitmentDeadlineAt,
  sourceUrl: posting.sourceUrl, originalContent: posting.originalContent,
})
const postingBasicInput = (posting: JobPostingDetail): Omit<JobPostingInput, 'originalContent'> => ({
  companyId: posting.companyId, title: posting.title, position: posting.position,
  recruitmentStartAt: posting.recruitmentStartAt, recruitmentDeadlineAt: posting.recruitmentDeadlineAt,
  sourceUrl: posting.sourceUrl,
})
const questionInput = (question: EditableCoverLetter): CoverLetterQuestionInput => ({
  content: question.content.trim(), sequence: question.sequence, characterLimit: question.characterLimit,
})
const encodeQuestion = (question: EditableCoverLetter) => JSON.stringify(questionInput(question))
const encodeAnswer = (answer: CoverLetterAnswerInput | null) => answer ? JSON.stringify(answer) : null
const hasAnswerInput = (answer: CoverLetterAnswerInput | null) => Boolean(answer && (answer.content.length > 0 || answer.status !== 'DRAFT'))

const blankStage = (sequence: number): EditableStage => ({
  key: crypto.randomUUID(), name: '', sequence, scheduledAt: null, completedAt: null, status: 'PENDING', memo: null,
})
const blankQuestion = (sequence: number): EditableCoverLetter => ({
  key: crypto.randomUUID(), content: '', sequence, characterLimit: null, answer: null,
})
const editableQuestion = (question: CoverLetterQuestion): EditableCoverLetter => ({
  key: question.id, serverId: question.id, content: question.content ?? '', sequence: question.sequence,
  characterLimit: question.characterLimit,
  answer: question.answer ? { content: question.answer.content, status: question.answer.status } : null,
})
const questionIsMeaningful = (question: EditableCoverLetter) => Boolean(question.content.trim() || hasAnswerInput(question.answer))
const fileMetadata = (file: EditableSubmissionFile) => JSON.stringify({ fileType: file.fileType, description: file.description })
const editableFile = (file: SubmissionFile): EditableSubmissionFile => ({ key: file.id, serverId: file.id, originalFileName: file.originalFileName, contentType: file.contentType, fileSize: file.fileSize, fileType: file.fileType, description: file.description })
const attachmentMetadata = (file: EditableAttachment) => JSON.stringify({ attachmentType: file.attachmentType, description: file.description })
const editableAttachment = (file: JobPostingAttachment): EditableAttachment => ({ key: file.id, serverId: file.id, originalFileName: file.originalFileName, contentType: file.contentType, fileSize: file.fileSize, attachmentType: file.attachmentType, description: file.description })
const previewable = (file: File) => file.type === 'application/pdf' || ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
const attachmentTypeFor = (file: File): JobPostingAttachmentType => file.type === 'application/pdf' ? 'PDF' : file.type === 'text/plain' ? 'TEXT' : file.type.startsWith('image/') ? 'SCREENSHOT' : 'OTHER'

/** Keeps all detail-page edits locally until the single save operation runs. */
export function useApplicationEditor(input: {
  application: ApplicationDetail | undefined
  posting: JobPostingDetail | undefined
  stages: RecruitmentStage[]
  questions: CoverLetterQuestion[]
  files: SubmissionFile[]
  attachments: JobPostingAttachment[]
}) {
  const client = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [application, setApplication] = useState<ApplicationDetail | undefined>(input.application)
  const [posting, setPosting] = useState<JobPostingDetail | undefined>(input.posting)
  const [stages, setStages] = useState<EditableStage[]>([])
  const [questions, setQuestions] = useState<EditableCoverLetter[]>([])
  const [files, setFiles] = useState<EditableSubmissionFile[]>([])
  const [attachments, setAttachments] = useState<EditableAttachment[]>([])
  const objectUrls = useRef(new Set<string>())
  const [baseline, setBaseline] = useState<Baseline | null>(null)
  const [results, setResults] = useState<string[]>([])

  const begin = () => {
    if (!input.application) return
    const editableStages = input.stages.map((stage) => ({ ...stageInput(stage), key: stage.id, serverId: stage.id }))
    const editableQuestions = input.questions.map(editableQuestion)
    const editableFiles = input.files.map(editableFile)
    const editableAttachments = input.attachments.map(editableAttachment)
    setApplication(input.application)
    setPosting(input.posting)
    setStages(editableStages)
    setQuestions(editableQuestions)
    setFiles(editableFiles)
    setAttachments(editableAttachments)
    setBaseline({
      application: JSON.stringify(applicationInput(input.application)),
      posting: input.posting ? JSON.stringify(postingInput(input.posting)) : null,
      stages: Object.fromEntries(editableStages.map((stage) => [stage.serverId!, encodeStage(stage)])),
      questions: Object.fromEntries(editableQuestions.map((question) => [question.serverId!, { question: encodeQuestion(question), answer: encodeAnswer(question.answer) }])),
      files: Object.fromEntries(editableFiles.map((file) => [file.serverId!, fileMetadata(file)])),
      attachments: Object.fromEntries(editableAttachments.map((file) => [file.serverId!, attachmentMetadata(file)])),
    })
    setResults([])
    setEditing(true)
  }

  const dirty = Boolean(editing && baseline && application && (
    baseline.application !== JSON.stringify(applicationInput(application)) ||
    baseline.posting !== (posting ? JSON.stringify(postingInput(posting)) : null) ||
    stages.some((stage) => !stage.serverId || stage.deleted || baseline.stages[stage.serverId] !== encodeStage(stage)) ||
    questions.some((question) => {
      if (!question.serverId) return questionIsMeaningful(question)
      const previous = baseline.questions[question.serverId]
      return question.deleted || !previous || previous.question !== encodeQuestion(question) || previous.answer !== encodeAnswer(question.answer)
    }) || files.some((file) => file.isNew || file.deleted || (file.serverId && baseline.files[file.serverId] !== fileMetadata(file))) ||
    attachments.some((file) => file.isNew || file.deleted || (file.serverId && baseline.attachments[file.serverId] !== attachmentMetadata(file)))
  ))

  const revokeUrl = (url?: string) => { if (url && objectUrls.current.delete(url)) URL.revokeObjectURL(url) }
  const revokeAllUrls = () => { objectUrls.current.forEach((url) => URL.revokeObjectURL(url)); objectUrls.current.clear() }
  useEffect(() => () => revokeAllUrls(), [])
  const cancel = () => { revokeAllUrls(); setEditing(false); setResults([]) }
  const addStage = () => setStages((items) => [...items, blankStage(Math.max(0, ...items.map((item) => item.sequence)) + 1)])
  const patchStage = (key: string, patch: Partial<EditableStage>) => setStages((items) => items.map((item) => item.key === key ? { ...item, ...patch } : item))
  const removeStage = (key: string) => setStages((items) => items.map((item) => item.key === key ? (item.serverId ? { ...item, deleted: true } : null) : item).filter((item): item is EditableStage => item !== null))
  const restoreStage = (key: string) => patchStage(key, { deleted: false })
  const addQuestion = () => setQuestions((items) => [...items, blankQuestion(Math.max(0, ...items.map((item) => item.sequence)) + 1)])
  const patchQuestion = (key: string, patch: Partial<EditableCoverLetter>) => setQuestions((items) => items.map((item) => item.key === key ? { ...item, ...patch } : item))
  const patchQuestionAnswer = (key: string, patch: Partial<CoverLetterAnswerInput>) => setQuestions((items) => items.map((item) => item.key === key ? { ...item, answer: { content: item.answer?.content ?? '', status: item.answer?.status ?? 'DRAFT', ...patch } } : item))
  const removeQuestion = (key: string) => setQuestions((items) => items.map((item) => item.key === key ? (item.serverId ? { ...item, deleted: true } : null) : item).filter((item): item is EditableCoverLetter => item !== null))
  const restoreQuestion = (key: string) => patchQuestion(key, { deleted: false })
  const addFiles = (selected: FileList | File[]) => setFiles((items) => [...items, ...Array.from(selected).map((file) => ({ key: crypto.randomUUID(), isNew: true, file, originalFileName: file.name, contentType: file.type, fileSize: file.size, fileType: 'OTHER' as SubmissionFileType, description: null }))])
  const patchFile = (key: string, patch: Partial<EditableSubmissionFile>) => setFiles((items) => items.map((item) => item.key === key ? { ...item, ...patch, error: undefined } : item))
  const removeFile = (key: string) => setFiles((items) => items.map((item) => item.key === key ? (item.isNew ? null : { ...item, deleted: true }) : item).filter((item): item is EditableSubmissionFile => item !== null))
  const restoreFile = (key: string) => patchFile(key, { deleted: false })
  const addAttachments = (selected: FileList | File[], forcedType?: JobPostingAttachmentType) => setAttachments((items) => [...items, ...Array.from(selected).map((file) => {
    const previewUrl = previewable(file) ? URL.createObjectURL(file) : undefined
    if (previewUrl) objectUrls.current.add(previewUrl)
    return { key: crypto.randomUUID(), isNew: true, file, originalFileName: file.name, contentType: file.type, fileSize: file.size, attachmentType: forcedType ?? attachmentTypeFor(file), description: null, previewUrl }
  })])
  const patchAttachment = (key: string, patch: Partial<EditableAttachment>) => setAttachments((items) => items.map((item) => item.key === key ? { ...item, ...patch, error: undefined } : item))
  const removeAttachment = (key: string) => setAttachments((items) => {
    const target = items.find((item) => item.key === key)
    if (target?.isNew) revokeUrl(target.previewUrl)
    return items.map((item) => item.key === key ? (item.isNew ? null : { ...item, deleted: true }) : item).filter((item): item is EditableAttachment => item !== null)
  })
  const restoreAttachment = (key: string) => patchAttachment(key, { deleted: false })

  const save = async () => {
    if (!application || !baseline) return false
    const failures: string[] = []
    let nextBaseline: Baseline = { ...baseline, stages: { ...baseline.stages }, questions: { ...baseline.questions }, files: { ...baseline.files }, attachments: { ...baseline.attachments } }
    let nextStages = stages
    let nextQuestions = questions
    let nextFiles = files
    let nextAttachments = attachments
    const createdStages: RecruitmentStage[] = []
    const run = async <T,>(label: string, action: () => Promise<T>, onSuccess: (value: T) => void) => {
      try { const value = await action(); onSuccess(value); return true }
      catch (error) { failures.push(`${label} 저장 실패: ${getApiError(error)?.message ?? '요청을 완료하지 못했습니다.'}`); return false }
    }

    if (posting && baseline.posting) {
      const previousPosting = JSON.parse(baseline.posting) as JobPostingInput
      if (JSON.stringify(postingBasicInput(posting)) !== JSON.stringify(postingBasicInput(previousPosting as JobPostingDetail))) {
        await run('채용공고 정보', () => updateJobPosting({ id: posting.id, input: postingBasicInput(posting) }), () => {
          nextBaseline = { ...nextBaseline, posting: JSON.stringify({ ...(JSON.parse(nextBaseline.posting!) as JobPostingInput), ...postingBasicInput(posting) }) }
        })
      }
      const normalizedOriginalContent = posting.originalContent?.trim() ? posting.originalContent : null
      if (previousPosting.originalContent !== normalizedOriginalContent) {
        await run('채용공고 원본 텍스트', () => updateJobPosting({ id: posting.id, input: { originalContent: normalizedOriginalContent } }), () => {
          nextBaseline = { ...nextBaseline, posting: JSON.stringify({ ...(JSON.parse(nextBaseline.posting!) as JobPostingInput), originalContent: normalizedOriginalContent }) }
        })
      }
      for (const file of attachments.filter((item) => item.serverId && !item.deleted && baseline.attachments[item.serverId] !== attachmentMetadata(item))) {
        await run(`채용공고 원본 파일 '${file.originalFileName}'`, () => updateJobPostingAttachment({ jobPostingId: posting.id, attachmentId: file.serverId!, update: { attachmentType: file.attachmentType, description: file.description } }), () => { nextBaseline.attachments[file.serverId!] = attachmentMetadata(file) })
      }
      for (const file of attachments.filter((item) => item.isNew && item.file)) {
        const succeeded = await run(`채용공고 원본 파일 '${file.originalFileName}'`, () => uploadJobPostingAttachment({ jobPostingId: posting.id, file: file.file!, attachmentType: file.attachmentType, description: file.description }), (created) => {
          revokeUrl(file.previewUrl)
          const saved = editableAttachment(created)
          nextAttachments = nextAttachments.map((item) => item.key === file.key ? { ...saved, key: file.key } : item)
          nextBaseline.attachments[created.id] = attachmentMetadata(saved)
        })
        if (!succeeded) nextAttachments = nextAttachments.map((item) => item.key === file.key ? { ...item, error: '업로드에 실패했습니다. 다시 저장해 주세요.' } : item)
      }
      for (const file of attachments.filter((item) => item.serverId && item.deleted)) {
        await run(`채용공고 원본 파일 '${file.originalFileName}'`, () => deleteJobPostingAttachment({ jobPostingId: posting.id, attachmentId: file.serverId! }), () => { nextAttachments = nextAttachments.filter((item) => item.key !== file.key); delete nextBaseline.attachments[file.serverId!] })
      }
    }
    if (baseline.application !== JSON.stringify(applicationInput(application))) await run('지원 정보', () => updateApplication({ id: application.id, input: applicationInput(application) }), () => { nextBaseline = { ...nextBaseline, application: JSON.stringify(applicationInput(application)) } })

    for (const stage of stages.filter((item) => item.serverId && !item.deleted && baseline.stages[item.serverId] !== encodeStage(item))) await run('전형 절차', () => updateRecruitmentStage({ applicationId: application.id, stageId: stage.serverId!, input: stageInput(stage) }), () => { nextBaseline.stages[stage.serverId!] = encodeStage(stage) })
    for (const stage of stages.filter((item) => !item.serverId && !item.deleted && item.name.trim())) await run('전형 절차', () => createRecruitmentStage({ applicationId: application.id, input: { ...stageInput(stage), name: stage.name.trim() } }), (created) => {
      nextStages = nextStages.map((item) => item.key === stage.key ? { ...item, serverId: created.id, name: created.name } : item)
      nextBaseline.stages[created.id] = encodeStage({ ...stage, name: created.name })
      createdStages.push(created)
    })
    for (const stage of stages.filter((item) => item.serverId && item.deleted)) await run('전형 절차', () => deleteRecruitmentStage({ applicationId: application.id, stageId: stage.serverId! }), () => { nextStages = nextStages.filter((item) => item.key !== stage.key); delete nextBaseline.stages[stage.serverId!] })

    const deletedQuestionSequences = new Set(questions.filter((item) => item.serverId && item.deleted).map((item) => baseline.questions[item.serverId!]?.question).filter(Boolean).map((encoded) => JSON.parse(encoded!).sequence as number))
    const activeQuestionSequences = new Set(questions.filter((item) => !item.deleted).map((item) => item.sequence))
    const deleteQuestion = async (question: EditableCoverLetter) => run('자기소개서 문항', () => deleteCoverLetterQuestion({ applicationId: application.id, questionId: question.serverId! }), () => { nextQuestions = nextQuestions.filter((item) => item.key !== question.key); delete nextBaseline.questions[question.serverId!] })
    const deletedQuestions = questions.filter((item) => item.serverId && item.deleted)
    if (deletedQuestions.some((item) => deletedQuestionSequences.has(item.sequence) && activeQuestionSequences.has(item.sequence))) for (const question of deletedQuestions) await deleteQuestion(question)

    for (const question of questions.filter((item) => item.serverId && !item.deleted && baseline.questions[item.serverId] && baseline.questions[item.serverId].question !== encodeQuestion(item))) await run('자기소개서 문항', () => updateCoverLetterQuestion({ applicationId: application.id, questionId: question.serverId!, input: questionInput(question) }), () => { nextBaseline.questions[question.serverId!] = { ...nextBaseline.questions[question.serverId!], question: encodeQuestion(question) } })
    for (const question of questions.filter((item) => !item.serverId && !item.deleted && questionIsMeaningful(item))) {
      if (!question.content.trim()) { failures.push('자기소개서 문항 저장 실패: 문항을 입력해 주세요.'); continue }
      await run('자기소개서 문항', () => createCoverLetterQuestion({ applicationId: application.id, input: questionInput(question) }), (created) => {
        nextQuestions = nextQuestions.map((item) => item.key === question.key ? { ...item, serverId: created.id, content: created.content ?? question.content, sequence: created.sequence ?? question.sequence, characterLimit: created.characterLimit === undefined ? question.characterLimit : created.characterLimit } : item)
        nextBaseline.questions[created.id] = { question: encodeQuestion(question), answer: null }
      })
    }

    for (const question of nextQuestions.filter((item) => item.serverId && !item.deleted)) {
      const previous = nextBaseline.questions[question.serverId!]
      const answerChanged = previous?.answer !== encodeAnswer(question.answer)
      if (!answerChanged || !hasAnswerInput(question.answer)) continue
      if (!question.answer!.content) { failures.push('자기소개서 답변 저장 실패: 답변 내용을 입력해 주세요.'); continue }
      if (codePointCount(question.answer!.content) > 20_000) { failures.push('자기소개서 답변 저장 실패: 답변은 최대 20,000자까지 작성할 수 있습니다.'); continue }
      await run('자기소개서 답변', () => upsertCoverLetterAnswer({ applicationId: application.id, questionId: question.serverId!, input: question.answer! }), () => { nextBaseline.questions[question.serverId!] = { ...nextBaseline.questions[question.serverId!], answer: encodeAnswer(question.answer) } })
    }
    if (!deletedQuestions.some((item) => deletedQuestionSequences.has(item.sequence) && activeQuestionSequences.has(item.sequence))) for (const question of deletedQuestions) await deleteQuestion(question)

    for (const file of files.filter((item) => item.serverId && !item.deleted && baseline.files[item.serverId] !== fileMetadata(item))) {
      await run(`제출 파일 '${file.originalFileName}'`, () => updateSubmissionFile({ applicationId: application.id, fileId: file.serverId!, update: { fileType: file.fileType, description: file.description } }), () => { nextBaseline.files[file.serverId!] = fileMetadata(file) })
    }
    for (const file of files.filter((item) => item.isNew && item.file)) {
      const succeeded = await run(`제출 파일 '${file.originalFileName}'`, () => uploadSubmissionFile({ applicationId: application.id, file: file.file!, fileType: file.fileType, description: file.description }), (created) => {
        const saved = editableFile(created)
        nextFiles = nextFiles.map((item) => item.key === file.key ? { ...saved, key: file.key } : item)
        nextBaseline.files[created.id] = fileMetadata(saved)
      })
      if (!succeeded) nextFiles = nextFiles.map((item) => item.key === file.key ? { ...item, error: '업로드에 실패했습니다. 다시 저장해 주세요.' } : item)
    }
    for (const file of files.filter((item) => item.serverId && item.deleted)) {
      await run(`제출 파일 '${file.originalFileName}'`, () => deleteSubmissionFile({ applicationId: application.id, fileId: file.serverId! }), () => { nextFiles = nextFiles.filter((item) => item.key !== file.key); delete nextBaseline.files[file.serverId!] })
    }

    setStages(nextStages)
    setQuestions(nextQuestions)
    setFiles(nextFiles)
    setAttachments(nextAttachments)
    setBaseline(nextBaseline)
    if (failures.length) { setResults(failures); return false }
    await Promise.all([
      client.invalidateQueries({ queryKey: applicationKeys.all }),
      client.invalidateQueries({ queryKey: posting ? jobPostingKeys.detail(posting.id) : jobPostingKeys.all }),
      client.invalidateQueries({ queryKey: recruitmentStageKeys.list(application.id) }),
      client.invalidateQueries({ queryKey: coverLetterKeys.list(application.id) }),
      client.invalidateQueries({ queryKey: submissionFileKeys.list(application.id) }),
      ...(posting ? [client.invalidateQueries({ queryKey: attachmentKeys.list(posting.id) })] : []),
      client.invalidateQueries({ queryKey: dashboardKeys.all }),
    ])
    if (createdStages.length) client.setQueryData<RecruitmentStage[]>(recruitmentStageKeys.list(application.id), (current) => [...(current ?? []).filter((item) => !createdStages.some((created) => created.id === item.id)), ...createdStages].sort((left, right) => left.sequence - right.sequence))
    setResults(['지원 기록이 저장되었습니다.'])
    setEditing(false)
    return true
  }

  return { editing, application, setApplication, posting, setPosting, stages, questions, files, attachments, results, dirty, begin, cancel, addStage, patchStage, removeStage, restoreStage, addQuestion, patchQuestion, patchQuestionAnswer, removeQuestion, restoreQuestion, addFiles, patchFile, removeFile, restoreFile, addAttachments, patchAttachment, removeAttachment, restoreAttachment, save }
}
