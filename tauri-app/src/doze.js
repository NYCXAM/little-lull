/**
 * When the windows of the Mac version may stop their animations: a visible window is drawn again for every frame, also
 * behind another one, and that warms a Mac without a fan. Numbers and countdowns go on.
 */
export const BEHIND_MS = 10000; // no longer the current window
export const IDLE_MS = 60000; // the current window, but nobody touches it

/** The widget is there to be seen beside other work, so it moves as long as somebody uses the Mac or takes a break. */
export const widgetDozes = ({ quiet = 0, resting = false, over = false }) => !resting && !over && quiet * 1000 >= IDLE_MS;

/** `watching`: the landscape fills the screen or a break is on, so hands off does not mean nobody looks. */
export function dozes({ now, touched, focused, leftAt = 0, hidden = false, watching = false }) {
  if (hidden) return true;
  if (!focused) return now - Math.max(touched, leftAt) >= BEHIND_MS;
  return !watching && now - touched >= IDLE_MS;
}
