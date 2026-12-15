interface SectionPlaceholderProps {
  title: string
}

export default function SectionPlaceholder({ title }: SectionPlaceholderProps) {
  return (
    <section>
      <h1 className="text-xl font-bold text-[#171B26]">{title}</h1>
      <div className="mt-6 rounded-2xl border border-[#C7C4D7]/40 bg-white p-10 text-center shadow-sm">
        <h2 className="text-2xl font-bold text-[#171B26]">{title} llega en un próximo cambio</h2>
        <p className="mt-2 text-[#464554]">
          La navegación ya funciona: esta sección se agrega en un cambio siguiente.
        </p>
      </div>
    </section>
  )
}
