/**
 * The Fuel tab. Its screen (screens/fuel) is built separately; it is loaded lazily behind an
 * error boundary so a problem there can never take the rest of the app down. It reads the
 * language from <html lang>, so it is remounted when the language changes.
 */
import { lazy, Suspense } from 'react'
import { useI18n } from '../i18n'
import { ErrorBoundary } from '../ui/feedback'

const FuelScreen = lazy(() => import('./fuel').then((m) => ({ default: m.FuelScreen })))

function Placeholder({ text }: { text: string }) {
  return <div className="empty" role="status"><p>{text}</p></div>
}

export function FuelSlot() {
  const { t, lang } = useI18n()
  return (
    <main className="screen fixed fuel-slot">
      <ErrorBoundary fallback={<Placeholder text={t('fuel_unavailable')} />}>
        <Suspense fallback={<Placeholder text={t('fuel_loading')} />}>
          <FuelScreen key={lang} />
        </Suspense>
      </ErrorBoundary>
    </main>
  )
}
