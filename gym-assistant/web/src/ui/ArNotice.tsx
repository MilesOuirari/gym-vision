/** The notice Google asks apps with ARCore to show, with its two links (ar/develop/privacy-requirements). */
import { bridge } from '../native/bridge'

const PAGES = { arcore: 'https://play.google.com/store/apps/details?id=com.google.ar.core', privacy: 'https://policies.google.com/privacy' }

export function ArNotice({ text, arcore, privacy, className }: { text: string; arcore: string; privacy: string; className?: string }) {
  return (
    <p className={`ar-notice ${className ?? ''}`}>
      {text.split(/(\{arcore\}|\{privacy\})/).map((s) => {
        const to = s === '{arcore}' ? 'arcore' : s === '{privacy}' ? 'privacy' : null
        // The app's page opens nothing itself; the phone's browser does.
        return to ? <a key={s} href={PAGES[to]} onClick={(e) => { e.preventDefault(); bridge.openLink(to) }}>{to === 'arcore' ? arcore : privacy}</a> : s
      })}
    </p>
  )
}
