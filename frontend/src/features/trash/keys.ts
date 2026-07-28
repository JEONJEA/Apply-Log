export const trashKeys = {
  all: ['trash'] as const,
  companies: () => [...trashKeys.all, 'companies'] as const,
  detail: (id: string) => [...trashKeys.companies(), id] as const,
}
