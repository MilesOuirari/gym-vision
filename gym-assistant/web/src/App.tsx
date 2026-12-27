/**
 * The app shell: one screen at a time with motion between them, the tab bar on the four tab
 * screens, the Android back button, sets arriving from the camera coach, and the shared
 * thumbnail baker. The developer figure gallery stays at #/dev/figure.
 */
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { lazy, type ReactNode, Suspense, useEffect } from 'react'
import { addSet } from './app/history'
import { learn } from './spot/spot'
import { type Direction, installBackHandler, isTab, navigate, type Route, useRouter } from './app/router'
import { settings, useReducedMotion } from './app/settings'
import { useDocumentLanguage, useI18n } from './i18n'
import { bridge, installNativeSetHandler, setPreviewLanguage } from './native/bridge'
import { EquipmentScreen } from './screens/equipment/EquipmentScreen'
import { ExerciseScreen } from './screens/exercise/ExerciseScreen'
import { FindAreaScreen, FindScreen } from './screens/find/FindScreen'
import { ScanScreen } from './screens/find/ScanScreen'
import { PhotoMealScreen } from './screens/fuel/PhotoMeal'
import { FuelSlot } from './screens/FuelSlot'
import { AskScreen } from './screens/ask/AskScreen'
import { LiveScreen } from './screens/live/LiveScreen'
import { LibraryScreen } from './screens/library/LibraryScreen'
import { PlanScreen } from './screens/plan/PlanScreen'
import { ProgressScreen } from './screens/progress/ProgressScreen'
import { ReplayScreen } from './screens/replay/ReplayScreen'
import { ReportScreen } from './screens/report/ReportScreen'
import { SettingsScreen } from './screens/settings/SettingsScreen'
import { BuildScreen } from './screens/build/BuildScreen'
import { CardioScreen } from './screens/cardio/CardioScreen'
import { CardioGoScreen } from './screens/cardio/GoScreen'
import { CoachIntro, CoachToday } from './screens/person/CoachToday'
import { ProfileScreen } from './screens/person/Profile'
import { PersonSetup, STEPS, type Step } from './screens/person/Setup'
import { WeekScreen } from './screens/person/Week'
import { CalisthenicsScreen } from './screens/skills/Calisthenics'
import { MovePage } from './screens/skills/MovePage'
import { TodayScreen } from './screens/today/TodayScreen'
import { usePersonOr } from './person/person'
import { useCurrent } from './session/current'
import { TrainScreen } from './train/TrainScreen'
import { BodyPhoto } from './screens/body/BodyPhoto'
import { BodyScreen } from './screens/body/BodyScreen'
import { DownloadsScreen } from './screens/settings/DownloadsScreen'
import { ErrorBoundary, Toasts } from './ui/feedback'
import { DUR, EASE } from './ui/motion'
import { TabBar } from './ui/TabBar'
import { ThumbBaker } from './ui/thumbs'

const MachineLab = lazy(() => import('./dev/MachineLab'))
const FigureGallery = lazy(() => import('./dev/FigureGallery').then((m) => ({ default: m.FigureGallery })))

installBackHandler()
installNativeSetHandler()
setPreviewLanguage(() => settings.get().lang)

function screenFor(r: Route): ReactNode {
  switch (r.name) {
    case 'today': return <Today />
    case 'library': return <LibraryScreen area={r.area} q={r.q} />
    case 'fuel': return <FuelSlot />
    case 'progress': return <ProgressScreen />
    case 'find': return bridge.lensReady() ? <ScanScreen /> : <FindScreen />
    case 'findList': return <FindScreen />
    case 'fuelPhoto': return <PhotoMealScreen />
    case 'findArea': return <FindAreaScreen area={r.area} />
    case 'equipment': return <EquipmentScreen id={r.id} from={r.from} />
    case 'exercise': return <ExerciseScreen id={r.id} k={r.k} n={r.n} />
    case 'report': return <ReportScreen setId={r.setId} />
    case 'replay': return <ReplayScreen setId={r.setId} rep={r.rep} check={r.check} />
    case 'settings': return <SettingsScreen />
    case 'plan': return <PlanScreen />
    case 'train': return <TrainScreen />
    case 'session': return <CurrentSession />
    case 'week': return <WeekScreen />
    case 'profile': return <ProfileScreen />
    case 'personSetup': return <PersonSetup only={STEPS.includes(r.step as Step) ? (r.step as Step) : undefined} />
    case 'calisthenics': return <CalisthenicsScreen />
    case 'move': return <MovePage id={r.id} />
    case 'build': return <BuildScreen place={r.place} />
    case 'cardio': return <CardioScreen />
    case 'cardioGo': return <CardioGoScreen />
    case 'cameraPlan': return <TodayScreen />
    case 'live': return <LiveScreen />
    case 'ask': return <AskScreen about={r.about} />
    case 'body': return <BodyScreen />
    case 'bodyPhoto': return <BodyPhoto pick={r.pick} />
    case 'downloads': return <DownloadsScreen />
    default: return <NotFound />
  }
}

const Today = () => (usePersonOr().asked ? <CoachToday /> : <CoachIntro />)
const CurrentSession = () => <TrainScreen session={useCurrent() ?? undefined} />

function NotFound() {
  const { t } = useI18n()
  return (
    <main className="screen">
      <div className="empty"><h3>{t('not_found')}</h3><button type="button" className="link" onClick={() => navigate('/today', { replace: true })}>{t('go_today')}</button></div>
    </main>
  )
}

/** Which mounted screen a route is: changing area or search inside Library keeps the screen. */
const screenKey = (r: Route, key: string): string => (r.name === 'library' ? 'library' : key.split('?')[0])

const variants = {
  enter: ({ dir, rtl }: { dir: Direction; rtl: boolean }) =>
    dir === 'push' ? { opacity: 0, x: rtl ? -36 : 36 } : dir === 'pop' ? { opacity: 0, x: rtl ? 24 : -24 } : { opacity: 0, scale: 0.985 },
  center: { opacity: 1, x: 0, scale: 1, transition: { duration: DUR.sheet, ease: EASE.out } },
  exit: ({ dir, rtl }: { dir: Direction; rtl: boolean }) => ({
    opacity: 0,
    x: dir === 'push' ? (rtl ? 18 : -18) : dir === 'pop' ? (rtl ? -30 : 30) : 0,
    transition: { duration: 0.16, ease: EASE.in },
  }),
}

export function App() {
  useDocumentLanguage()
  const { route, key, direction } = useRouter()
  const reduced = useReducedMotion()
  const { t, rtl } = useI18n()

  useEffect(() => {
    if (reduced) document.documentElement.dataset.motion = 'reduce'
    else delete document.documentElement.dataset.motion
  }, [reduced])
  useEffect(() => bridge.onSet((record) => { const id = addSet(record); learn(record); navigate(`/report/${id}`) }), [])

  if (route.name === 'dev') {
    return <Suspense fallback={null}>{location.hash.startsWith('#/dev/machine') ? <MachineLab /> : <FigureGallery />}</Suspense>
  }

  const custom = { dir: direction, rtl }
  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      <div className="app">
        <AnimatePresence mode="wait" initial={false} custom={custom}>
          <motion.div
            key={screenKey(route, key)}
            className="screen-wrap"
            custom={custom}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            style={{ position: 'absolute', inset: 0 }}
          >
            <ErrorBoundary
              resetKey={key}
              fallback={<main className="screen"><div className="empty"><h3>{t('error_title')}</h3><p>{t('error_body')}</p></div></main>}
            >
              {screenFor(route)}
            </ErrorBoundary>
          </motion.div>
        </AnimatePresence>
        {isTab(route) && <TabBar current={route.name} />}
        <Toasts />
        <ThumbBaker />
      </div>
    </MotionConfig>
  )
}
