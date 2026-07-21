export type AnswerStatus = 'DRAFT' | 'SUBMITTED'

export interface CoverLetterAnswer {
  id: string
  content: string
  characterCount: number
  status: AnswerStatus
  submittedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface CoverLetterQuestion {
  id: string
  applicationId: string
  content: string | null
  sequence: number
  characterLimit: number | null
  answer: CoverLetterAnswer | null
  createdAt: string
  updatedAt: string
}

export interface CoverLetterQuestionInput {
  content: string
  sequence: number
  characterLimit: number | null
}

export type CoverLetterQuestionUpdateInput = Partial<CoverLetterQuestionInput>

export interface CoverLetterAnswerInput {
  content: string
  status: AnswerStatus
}
