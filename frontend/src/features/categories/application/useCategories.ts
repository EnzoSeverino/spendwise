import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/shared/api/queryKeys'
import type { CategoryInput, CategoryUpdateInput } from '../domain/category.types'
import {
  createCategoryRequest,
  deleteCategoryRequest,
  fetchCategories,
  updateCategoryRequest,
} from '../infrastructure/categories.api'

export function useCategories() {
  return useQuery({
    queryKey: QUERY_KEYS.categories,
    queryFn: ({ signal }) => fetchCategories(signal),
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CategoryInput) => createCategoryRequest(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.categories }),
  })
}

export function useUpdateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CategoryUpdateInput }) =>
      updateCategoryRequest(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.categories })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.transactions })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.budgets })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recurring })
    },
  })
}

export function useDeleteCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    // D8: 204 deletes physically (null); 200 archives because of its movements
    // and returns the archived category.
    mutationFn: (id: string) => deleteCategoryRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.categories })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.transactions })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.budgets })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recurring })
    },
  })
}
