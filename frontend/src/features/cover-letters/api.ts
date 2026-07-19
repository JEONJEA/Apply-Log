import { apiClient } from '../../api/client'
import type {
  CoverLetterAnswer,
  CoverLetterAnswerInput,
  CoverLetterQuestion,
  CoverLetterQuestionInput,
  CoverLetterQuestionUpdateInput,
} from './types'

const questionsPath = (applicationId: string) =>
  `/applications/${applicationId}/cover-letter/questions`

export async function listCoverLetterQuestions(applicationId: string) {
  const { data } = await apiClient.get<CoverLetterQuestion[]>(questionsPath(applicationId))
  return data
}

export async function createCoverLetterQuestion({ applicationId, input }: {
  applicationId: string
  input: CoverLetterQuestionInput
}) {
  const { data } = await apiClient.post<CoverLetterQuestion>(questionsPath(applicationId), input)
  return data
}

export async function updateCoverLetterQuestion({ applicationId, questionId, input }: {
  applicationId: string
  questionId: string
  input: CoverLetterQuestionUpdateInput
}) {
  const { data } = await apiClient.patch<CoverLetterQuestion>(
    `${questionsPath(applicationId)}/${questionId}`, input)
  return data
}

export async function deleteCoverLetterQuestion({ applicationId, questionId }: {
  applicationId: string
  questionId: string
}) {
  await apiClient.delete(`${questionsPath(applicationId)}/${questionId}`)
}

export async function upsertCoverLetterAnswer({ applicationId, questionId, input }: {
  applicationId: string
  questionId: string
  input: CoverLetterAnswerInput
}) {
  const { data } = await apiClient.put<CoverLetterAnswer>(
    `${questionsPath(applicationId)}/${questionId}/answer`, input)
  return data
}

export async function deleteCoverLetterAnswer({ applicationId, questionId }: {
  applicationId: string
  questionId: string
}) {
  await apiClient.delete(`${questionsPath(applicationId)}/${questionId}/answer`)
}
