import { z } from 'zod'
import { todayIso } from '@/lib/format'
import { ASSET_CATEGORIES, ASSET_KINDS } from './types'

const name = z.string().trim().min(1, 'Give it a name').max(80, 'Keep it under 80 characters')
const category = z.enum(ASSET_CATEGORIES, { error: 'Pick a category' })
const notes = z.string().trim().max(500, 'Keep it under 500 characters')

const value = z
  .number({ error: 'Enter a value' })
  .min(0, 'Can’t be negative')
  .max(1e15, 'That value is too large')

const valuedAt = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date')
  .refine((date) => date <= todayIso(), 'Date can’t be in the future')

export const createAssetSchema = z.object({
  kind: z.enum(ASSET_KINDS),
  name,
  category,
  currency: z.string().length(3, 'Pick a currency'),
  notes,
  value,
  valuedAt,
})
export type CreateAssetFormValues = z.infer<typeof createAssetSchema>

export const updateAssetSchema = z.object({ name, category, notes })
export type UpdateAssetFormValues = z.infer<typeof updateAssetSchema>

export const valuationSchema = z.object({ value, valuedAt, note: notes })
export type ValuationFormValues = z.infer<typeof valuationSchema>

/** Empty optional text → null for the API. */
export const emptyToNull = (text: string) => (text.trim() === '' ? null : text.trim())
