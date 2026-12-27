/**
 * Auto-dismiss timer controller for the floating reminder card (cue.html).
 * Avoids sticky hover locks after the card hides without firing mouseleave:
 * every new card arms its own timer, pointer movement on the card extends to 30 s,
 * leaving shortens to 7 s, and cards without auto-dismiss ("现在眼睛累吗") stay unarmed.
 */

export const MOVE_DISMISS_MS = 30000;
export const LEAVE_DISMISS_MS = 7000;

export function createCueTimer({
  setTimeout: setT = globalThis.setTimeout.bind(globalThis),
  clearTimeout: clearT = globalThis.clearTimeout.bind(globalThis),
  onExpire = () => {},
  moveMs = MOVE_DISMISS_MS,
  leaveMs = LEAVE_DISMISS_MS,
} = {}) {
  let handle = null;
  let armed = false;

  function clear() {
    if (handle !== null) {
      clearT(handle);
      handle = null;
    }
  }

  function schedule(ms) {
    clear();
    if (!ms || ms <= 0) return;
    handle = setT(() => {
      handle = null;
      armed = false;
      onExpire();
    }, ms);
  }

  return {
    /** Arm a newly shown card (ms > 0) or explicitly mark a card as never auto-dismissing (ms <= 0 / falsy). */
    arm(ms) {
      clear();
      armed = Boolean(ms && ms > 0);
      if (armed) schedule(ms);
    },
    /** Pointer moved onto or inside the card: keep it open for 30 s, only if this card auto-dismisses. */
    onMove() {
      if (!armed) return;
      schedule(moveMs);
    },
    /** Pointer left the card: close 7 s later, only if this card auto-dismisses. */
    onLeave() {
      if (!armed) return;
      schedule(leaveMs);
    },
    /** Cancel any pending dismiss timer (e.g., card hidden or acted on). */
    disarm() {
      armed = false;
      clear();
    },
    isArmed() {
      return armed;
    },
  };
}

/** Auto-dismiss callback: always hides the cue window even if notifying the backend fails. */
export async function dismissCue({ hasPrompt, fade, hide }) {
  try {
    if (hasPrompt) await fade();
  } catch {
    // Ignore fade error so the cue window always closes in finally.
  } finally {
    await hide();
  }
}
