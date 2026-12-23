// Thin wrapper round the Poki SDK. The game must keep working when the SDK is blocked,
// so every call falls through safely. TARGET is set by the build: poki, preview or web.
import * as audio from './audio.js';

// The public web page has no ads, so it must not offer videos.
export const hasVideos = TARGET !== 'web';

let ready = false, playing = false;
const sdk = () => (ready ? window.PokiSDK : null);
const safe = (fn) => { try { fn(); } catch { /* the SDK must never stop the game */ } };

export async function init() {
  if (!window.PokiSDK) return;
  try {
    await Promise.race([window.PokiSDK.init(), new Promise((_, no) => setTimeout(no, 4000))]);
  } catch { /* ad blocker or offline: play on without ads */ }
  ready = true;
}
export const loaded = () => safe(() => sdk()?.gameLoadingFinished());

// Poki rejects games that send the same event twice in a row, hence the flag.
export function start() {
  if (playing) return;
  playing = true;
  safe(() => sdk()?.gameplayStart());
}
export function stop() {
  if (!playing) return;
  playing = false;
  safe(() => sdk()?.gameplayStop());
}
export async function commercial() {
  if (!sdk()) return;
  try { await sdk().commercialBreak(() => audio.hold(true)); } catch { /* no ad */ }
  audio.hold(false);
}
export async function rewarded() {
  if (!sdk()) return TARGET === 'preview'; // the test page hands out rewards without a video
  let ok = false;
  try { ok = await sdk().rewardedBreak(() => audio.hold(true)); } catch { /* no ad */ }
  audio.hold(false);
  return !!ok;
}
