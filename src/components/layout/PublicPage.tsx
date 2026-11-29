import type { ReactNode } from 'react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

export default function PublicPage({ title, intro, children }: {
  title: string
  intro: string
  children: ReactNode
}) {
  return (
    <>
      <Navbar />
      <main className="flex-1">
        <div className="bg-gradient-to-b from-primary-soft/60 to-ivory px-4 py-10 text-center sm:py-16">
          <h1 className="font-[family-name:var(--font-heading)] text-3xl text-ink sm:text-4xl">{title}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-muted">{intro}</p>
        </div>
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
          {children}
        </div>
      </main>
      <Footer />
    </>
  )
}
