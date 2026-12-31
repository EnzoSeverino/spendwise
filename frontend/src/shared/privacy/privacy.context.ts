import { createContext, useContext } from 'react'

export const MASKED_AMOUNT = '••••'

export interface PrivacyContextValue {
  hidden: boolean
  toggle: () => void
}

export const PrivacyContext = createContext<PrivacyContextValue>({
  hidden: false,
  toggle: () => {},
})

export function usePrivacy(): PrivacyContextValue {
  return useContext(PrivacyContext)
}
