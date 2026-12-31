import { apiFetch } from '@/shared/api/client'
import type {
  Category,
  CategoryInput,
  CategoryPayload,
  CategoryUpdateInput,
} from '../domain/category.types'

export function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  return apiFetch<CategoryPayload[]>('/categories', { signal })
}

export function createCategoryRequest(input: CategoryInput): Promise<Category> {
  return apiFetch<CategoryPayload>('/categories', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateCategoryRequest(
  id: string,
  input: CategoryUpdateInput,
): Promise<Category> {
  return apiFetch<CategoryPayload>(`/categories/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export async function deleteCategoryRequest(id: string): Promise<Category | null> {
  const payload = await apiFetch<CategoryPayload | undefined>(`/categories/${id}`, {
    method: 'DELETE',
  })
  return payload ?? null
}
