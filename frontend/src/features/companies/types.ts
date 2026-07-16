export interface Company {
  id: string
  name: string
  memo: string | null
  createdAt: string
  updatedAt: string
}

export interface CompanyInput {
  name: string
  memo: string | null
}

export interface CompanyListParams {
  name?: string
  page: number
  size?: number
  sort?: string
}
