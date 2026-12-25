const ENLACE =
  'inline-flex min-h-11 items-center rounded text-neutral-200 underline decoration-neutral-500 underline-offset-4 hover:text-white hover:decoration-white focus-visible:outline-2 focus-visible:outline-white'

export default function Footer() {
  return (
    <footer className="bg-neutral-950 text-base text-neutral-200 dark:border-t dark:border-neutral-800">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 md:flex-row md:items-center md:justify-between">
        <p>© {new Date().getFullYear()} RD Training</p>
        <ul className="flex flex-wrap gap-x-6">
          <li>
            <a href="mailto:info@rdtraining.es" className={ENLACE}>info@rdtraining.es</a>
          </li>
          <li>
            <a href="https://www.instagram.com/rdominguezg" target="_blank" rel="noopener noreferrer" className={ENLACE}>
              Instagram de Raquel
            </a>
          </li>
          <li>
            <a href="/terminos-y-condiciones" className={ENLACE}>Términos y condiciones</a>
          </li>
        </ul>
      </div>
    </footer>
  )
}
