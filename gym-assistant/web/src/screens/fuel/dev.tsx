/* Dev-only harness: runs the Fuel screen without the rest of the app.
   /src/screens/fuel/dev.html?scenario=fresh|home|low|empty&lang=en|de|fr|ar&reduce=1 */
import '../../../../design/tokens.css'
import './dev-fonts/fonts.css'
import { createRoot } from 'react-dom/client'
import { addEntry, FOODS, mealPlan } from '../../nutrition'
import type { Profile } from '../../contracts/nutrition'
import { FuelScreen } from './index'
import { KEY, serialize } from './store'
import { dateKey } from './logic'

const q = new URLSearchParams(location.search)
const scenario = q.get('scenario') ?? 'fresh'
document.documentElement.lang = q.get('lang') ?? 'en'

const base: Profile = { sex: 'male', age: 30, heightCm: 180, weightKg: 82, activity: 'moderate', trainingDays: 4, goal: 'build_muscle', pace: 'normal', diet: 'none', avoid: [], mealsPerDay: 4 }
const low: Profile = { sex: 'female', age: 27, heightCm: 170, weightKg: 49, activity: 'light', trainingDays: 3, goal: 'lose_fat', pace: 'normal', diet: 'none', avoid: ['pork'], mealsPerDay: 4 }

function seed(profile: Profile, logged: boolean) {
  const plan = mealPlan(profile, FOODS, { seed: 1, region: 'tunisia' })
  let entries: ReturnType<typeof addEntry> = []
  const f = (id: string) => FOODS.find((x) => x.id === id)
  if (logged) {
    const add = (id: string, g: number, meal: 'breakfast' | 'lunch') => {
      const food = f(id)
      if (food) entries = addEntry(entries, food, g, { meal })
    }
    add('oats', 60, 'breakfast')
    add('yogurt_plain_whole', 200, 'breakfast')
    add('salade_mechouia', 150, 'lunch')
    add('couscous_chicken', 320, 'lunch')
  }
  localStorage.setItem(KEY, serialize({ v: 1, profile, region: 'tunisia', seed: 1, plan: plan.ok ? plan.value : null, logs: { [dateKey(new Date())]: { entries, done: [] } } }))
}

localStorage.removeItem(KEY)
if (scenario === 'home') seed(base, true)
if (scenario === 'low') seed(low, false)
if (scenario === 'empty') seed(base, false)

const tabs = ['Today', 'Library', '', 'Fuel', 'Progress']
createRoot(document.getElementById('root')!).render(
  <div style={{ width: 390, height: 844, position: 'relative', overflow: 'hidden', background: 'var(--c-stage-1)', margin: '0 auto', ['--fuel-top-inset' as string]: '44px' }}>
    <div style={{ position: 'absolute', inset: 0 }}>
      <FuelScreen />
    </div>
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 44, display: 'flex', justifyContent: 'space-between', padding: '14px 24px 0', font: '600 15px var(--font-num)', color: 'var(--c-text-1)', pointerEvents: 'none', zIndex: 50 }}>
      <span>19:20</span>
      <span>···</span>
    </div>
    <div id="fake-tabs" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 92, background: 'var(--c-stage-1)', borderTop: '1px solid var(--c-line)', display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', alignItems: 'center', textAlign: 'center', font: '12px var(--font-text)', color: 'var(--c-text-3)', zIndex: 30 }}>
      {tabs.map((t, i) => (
        <span key={i} style={{ color: t === 'Fuel' ? 'var(--c-text-1)' : undefined }}>
          {t || <i style={{ display: 'block', width: 56, height: 56, borderRadius: 28, background: 'var(--c-action)', margin: '0 auto' }} />}
        </span>
      ))}
    </div>
  </div>,
)
