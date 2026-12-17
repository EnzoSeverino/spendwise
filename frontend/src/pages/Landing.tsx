import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { useAuth, type TokenEnvelope } from '../auth/store'
import { errorMessage } from '../lib/errors'
import { useSlowLoading } from '../lib/useSlowLoading'
import { LandingCtaBanner } from '../components/landing/LandingCtaBanner'
import { LandingCategories } from '../components/landing/LandingCategories'
import { LandingFooter } from '../components/landing/LandingFooter'
import { LandingHero } from '../components/landing/LandingHero'
import { LandingNavbar } from '../components/landing/LandingNavbar'
import { LandingPillars } from '../components/landing/LandingPillars'
import { LandingPreview } from '../components/landing/LandingPreview'
import { LandingStats } from '../components/landing/LandingStats'

/** §6.1 composition (D2) + the single demo entry mutation (D5). */
export default function Landing() {
  const navigate = useNavigate()
  const { startSession } = useAuth()

  const demoMutation = useMutation({
    mutationFn: () => apiFetch<TokenEnvelope>('/auth/demo', { method: 'POST' }),
    onSuccess: (envelope) => {
      startSession(envelope)
      navigate('/dashboard', { replace: true })
    },
  })

  const isSlowDemo = useSlowLoading(demoMutation.isPending)

  // Inline, no navigation: the page stays put until the demo entry succeeds (D5).
  const demoError = demoMutation.isError ? errorMessage(demoMutation.error) : null
  const demoProps = {
    onDemo: () => demoMutation.mutate(),
    isPending: demoMutation.isPending,
    isSlow: isSlowDemo,
    error: demoError,
  }

  return (
    <div className="min-h-screen bg-white">
      <LandingNavbar />
      <main>
        <LandingHero {...demoProps} />
        <LandingPreview />
        <LandingPillars />
        <LandingCategories />
        <LandingStats />
        <LandingCtaBanner {...demoProps} />
      </main>
      <LandingFooter />
    </div>
  )
}
