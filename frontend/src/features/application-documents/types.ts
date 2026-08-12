export type DocumentBlockType = 'paragraph' | 'link' | 'image' | 'file' | 'cover_question'

export interface DocumentBlock {
  id: string
  type: DocumentBlockType
  text?: string
  url?: string
  label?: string
  assetId?: string
  assetName?: string
  contentType?: string
  previewUrl?: string
  question?: string
  answerBlocks?: DocumentBlock[]
  characterLimit?: number
  answerStatus?: 'DRAFT' | 'SUBMITTED'
  submittedAt?: string
  collapsed?: boolean
}

export type DocumentSectionKey =
  | 'COMPANY_NAME'
  | 'COMPANY_INFO'
  | 'APPLICATION_PERIOD'
  | 'RECRUITMENT_STAGE'
  | 'COVER_LETTER'
  | 'JOB_POSTING'
  | 'SUBMISSION'

export interface ApplicationDocumentContent {
  schemaVersion: 1
  sections: Record<DocumentSectionKey, DocumentBlock[]>
}

export interface ApplicationDocumentResponse {
  schemaVersion: number
  content: ApplicationDocumentContent
  revision: number
}

export interface ApplicationAsset {
  id: string
  purpose: 'INLINE_IMAGE' | 'ATTACHMENT' | 'SUBMISSION'
  originalFileName: string
  contentType: string
  fileSize: number
  description: string | null
  createdAt: string
  updatedAt: string
}

export const documentSectionOrder: { key: DocumentSectionKey; label: string }[] = [
  { key: 'COMPANY_NAME', label: '기업명' },
  { key: 'COMPANY_INFO', label: '기업정보' },
  { key: 'APPLICATION_PERIOD', label: '지원기간' },
  { key: 'RECRUITMENT_STAGE', label: '전형절차' },
  { key: 'COVER_LETTER', label: '자기소개서' },
  { key: 'JOB_POSTING', label: '지원공고' },
  { key: 'SUBMISSION', label: '제출물' },
]

export function emptyDocumentContent(): ApplicationDocumentContent {
  return {
    schemaVersion: 1,
    sections: Object.fromEntries(documentSectionOrder.map(({ key }) => [key, []])) as unknown as ApplicationDocumentContent['sections'],
  }
}
