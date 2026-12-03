/**
 * In-browser mock backend switches, so the UI can be built before the BFF serves everything.
 *
 * - `VITE_USE_MOCK_API` ("true" | "false"): data features (assets, expenses, preferences, fx,
 *   net worth). Unset → mock in dev, real BFF in production builds.
 * - `VITE_USE_MOCK_AUTH` ("true" | "false"): login/session only. Unset → follows the data switch.
 *   Set it to "false" to sign in through wanaka_bff → wanaka_authentication while the data
 *   features stay mocked.
 */
const parse = (flag: string | undefined) => (flag === 'true' ? true : flag === 'false' ? false : undefined)

export const isMockApi = parse(import.meta.env.VITE_USE_MOCK_API) ?? import.meta.env.DEV

export const isMockAuth = parse(import.meta.env.VITE_USE_MOCK_AUTH) ?? isMockApi

export const mockDelay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms))

export const newId = (prefix: string) => `${prefix}_${crypto.randomUUID()}`
