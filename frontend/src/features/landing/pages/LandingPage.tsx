import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/application/AuthContext'
import { useDemoLogin } from '@/features/auth/application/useAuthMutations'
import { errorMessage } from '@/shared/lib/errors'
import { useSlowLoading } from '@/shared/lib/useSlowLoading'
import { LandingCategories } from '../components/LandingCategories'
import { LandingCtaBanner } from '../components/LandingCtaBanner'
import { LandingFooter } from '../components/LandingFooter'
import { LandingHero } from '../components/LandingHero'
import { LandingNavbar } from '../components/LandingNavbar'
import { LandingPillars } from '../components/LandingPillars'
import { LandingPreview } from '../components/LandingPreview'
import { LandingStats } from '../components/LandingStats'

/** §6.1 composition (D2) + the single demo entry mutation (D5). */
export default function LandingPage() {
  const navigate = useNavigate()
  const { startSession } = useAuth()
  const demoMutation = useDemoLogin()

  const isSlowDemo = useSlowLoading(demoMutation.isPending)
  const demoError = demoMutation.isError ? errorMessage(demoMutation.error) : null

  const demoProps = {
    onDemo: () =>
      demoMutation.mutate(undefined, {
        onSuccess: (envelope) => {
          startSession(envelope)
          navigate('/dashboard', { replace: true })
        },
      }),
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
