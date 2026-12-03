export const EXPENSE_CATEGORIES = [
  'groceries',
  'dining',
  'transportation',
  'entertainment',
  'fitness',
  'housing',
  'utilities',
  'health',
  'shopping',
  'education',
  'travel',
  'other',
] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

export interface Expense {
  id: string
  /** Day the money was spent (YYYY-MM-DD, local). */
  date: string
  /** Positive amount spent, in `currency`. */
  amount: number
  currency: string
  category: ExpenseCategory
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface ExpenseInput {
  date: string
  amount: number
  currency: string
  category: ExpenseCategory
  description: string | null
}
