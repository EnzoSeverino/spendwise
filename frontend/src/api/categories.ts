import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from './client'

export type CategoryType = 'expense' | 'income'

/** JSON shape of the API. */
interface CategoryPayload {
  id: string
  name: string
  type: CategoryType
  color: string
  icon_key: string
  is_active: boolean
}

export interface Category {
  id: string
  name: string
  type: CategoryType
  color: string
  icon_key: string
  is_active: boolean
}

export interface CategoryInput {
  name: string
  type: CategoryType
  color: string
  icon_key: string
}

export interface CategoryUpdateInput {
  name: string
  color: string
  icon_key: string
}

function toCategory(payload: CategoryPayload): Category {
  return payload
}

export const CATEGORIES_KEY = ['categories'] as const

export function useCategories() {
  return useQuery({
    queryKey: CATEGORIES_KEY,
    queryFn: async ({ signal }) =>
      (await apiFetch<CategoryPayload[]>('/categories', { signal })).map(toCategory),
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CategoryInput) =>
      toCategory(
        await apiFetch<CategoryPayload>('/categories', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY }),
  })
}

export function useUpdateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CategoryUpdateInput }) =>
      toCategory(
        await apiFetch<CategoryPayload>(`/categories/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY })
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['recurring'] })
    },
  })
}

export function useDeleteCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    // D8: 204 deletes physically (null); 200 archives because of its movements
    // and returns the archived category.
    mutationFn: async (id: string): Promise<Category | null> => {
      const payload = await apiFetch<CategoryPayload | undefined>(`/categories/${id}`, {
        method: 'DELETE',
      })
      return payload !== undefined ? toCategory(payload) : null
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY })
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['budgets'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['recurring'] })
    },
  })
}
