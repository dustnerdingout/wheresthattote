// Shown by HomeNudge and DataSheet. If Apple moves the button, update the words here.
import { Icon } from './Icon'

/** iPhone and iPad can't install from a button, so show the two taps. */
export function InstallSteps() {
  return (
    <ol className="steps">
      <li><span className="step-n">1</span><span>Tap the <b>Share</b> button <span className="inline-icon"><Icon name="share" size={18} /></span> in your browser.</span></li>
      <li><span className="step-n">2</span><span>Scroll down and tap <b>Add to Home Screen</b> <span className="inline-icon"><Icon name="addbox" size={18} /></span>.</span></li>
      <li><span className="step-n">3</span><span>Open Where's That Tote from your home screen from now on.</span></li>
    </ol>
  )
}
