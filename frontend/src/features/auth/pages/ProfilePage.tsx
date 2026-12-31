import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { useAuth } from '../application/AuthContext'
import { ChangePasswordForm } from '../components/ChangePasswordForm'
import { ProfileDetailsForm } from '../components/ProfileDetailsForm'

export default function ProfilePage() {
  const { user, updateSession } = useAuth()
  const isDemo = user?.is_demo === true

  return (
    <section className="max-w-3xl">
      <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:tracking-[-0.02em]">
        Mi perfil
      </h1>
      <p className="mt-1 text-[15px] text-[#464554]">
        Administrá tus datos personales, foto de perfil y contraseña.
      </p>

      <div className="mt-6">
        <DemoNotice isDemo={isDemo} />
      </div>

      <div className="mt-6 space-y-6">
        <ProfileDetailsForm user={user} isDemo={isDemo} onUpdated={updateSession} />
        <ChangePasswordForm isDemo={isDemo} />
      </div>
    </section>
  )
}
