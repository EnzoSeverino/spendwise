import { LANDING_CATEGORIES } from '../../lib/landing-data'
import { CategoryIcon } from '../CategoryIcon'

/** §6.1.5: default-category grid on the soft lavender surface. */
export function LandingCategories() {
  return (
    <section id="categorias" className="scroll-mt-20 bg-[#F2F3FF] py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:leading-[44px] md:tracking-[-0.02em]">
            Las categorías que necesitás, desde el primer día
          </h2>
          <p className="mt-4 text-[18px] leading-[28px] text-[#464554]">
            Al crear tu cuenta arrancás con ocho categorías de gasto y tres de ingreso, cada una
            con su color e ícono. Después las adaptás a vos.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-5 md:grid-cols-4">
          {LANDING_CATEGORIES.map((category) => (
            <div
              key={category.name}
              className="flex flex-col items-center gap-3 rounded-xl border border-[#C7C4D7]/40 bg-white p-6 text-center"
            >
              <CategoryIcon iconKey={category.icon_key} color={category.color} size="lg" />
              <p className="text-[14px] font-semibold text-[#171B26]">{category.name}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
