import { usePlatform } from '../platform/context'
import './Logo.css'

/**
 * The wordmark: PRYZMA's drawn logo — the name in extended capitals beside the prism it is named after. The
 * platform's name is still a setting; it names the picture for anyone who cannot see it, and the header's link
 * carries it as the label.
 */
export function Wordmark() {
  const { platformName } = usePlatform()
  return (
    <span className="wordmark">
      <img
        className="wordmark__image"
        src="/brand/pryzma-wordmark.png"
        alt={platformName}
        width={1334}
        height={304}
        decoding="async"
      />
    </span>
  )
}
