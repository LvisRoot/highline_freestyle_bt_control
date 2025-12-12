// Bluetooth / Media Session helper for headset media button handling
// Exposes an init function that starts a short silent looping audio (user gesture required)
// and hooks navigator.mediaSession action handlers so headset play/pause/next/prev/stop
// increment an internal counter and update document.title to: [originalTitle]_event:[n]

let initialized = false;
let eventCount = 0;
let audioEl = null;
let originalTitle = (typeof document !== 'undefined' && document.title) ? document.title : '';

function writeString(view, offset, str) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
}

function generateSilentWav(durationSeconds = 1, sampleRate = 44100) {
  const numSamples = durationSeconds * sampleRate;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

function updateTitle() {
  if (typeof document === 'undefined') return;
  document.title = `${originalTitle}_event:${eventCount}`;
}

function incrementAndUpdate() {
  eventCount += 1;
  updateTitle();
}

export function initBluetoothControls() {
  // Safe-guard: only init once
  if (initialized) return { initialized: true, eventCount };
  initialized = true;
  if (typeof document !== 'undefined') originalTitle = document.title || originalTitle;

  // create audio element and start playing a short silent loop
  audioEl = new Audio();
  audioEl.loop = true;
  audioEl.src = generateSilentWav(10);
  audioEl.preload = 'auto';

  // Try to play (must be called from user gesture; caller should ensure button click)
  audioEl.play().catch((e) => {
    // Playing may be blocked by browser policies; that's okay - the call came from a user click normally
    console.warn('Silent audio play blocked:', e);
  });

  // Keep media session metadata so some headsets display something
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: originalTitle || 'Silent Audio',
        artist: 'Generator'
      });

      const handler = (actionName) => () => {
        // we don't control playback here (we keep it silent loop), just track events
        incrementAndUpdate();
        // reflect some playback state for play/pause
        if (actionName === 'play') navigator.mediaSession.playbackState = 'playing';
        if (actionName === 'pause') navigator.mediaSession.playbackState = 'paused';
        // no-op for next/prev/stop beyond counting
      };

      navigator.mediaSession.setActionHandler('play', handler('play'));
      navigator.mediaSession.setActionHandler('pause', handler('pause'));
      navigator.mediaSession.setActionHandler('stop', handler('stop'));
      navigator.mediaSession.setActionHandler('previoustrack', handler('previoustrack'));
      navigator.mediaSession.setActionHandler('nexttrack', handler('nexttrack'));
    } catch (e) {
      console.warn('Could not set mediaSession handlers', e);
    }
  }

  // Also hook audio events just in case (some devices send real play/pause events)
  if (audioEl) {
    audioEl.addEventListener('play', () => {
      incrementAndUpdate();
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
    });
    audioEl.addEventListener('pause', () => {
      incrementAndUpdate();
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    });
  }

  return { initialized: true, eventCount };
}

export function getBluetoothEventCount() {
  return eventCount;
}

export function stopBluetoothControls() {
  if (!initialized) return;
  if (audioEl) {
    try { audioEl.pause(); } catch (e) {}
    audioEl.src = '';
    audioEl = null;
  }
  eventCount = 0;
  initialized = false;
  if (typeof document !== 'undefined') document.title = originalTitle;
}

export default {
  initBluetoothControls,
  getBluetoothEventCount,
  stopBluetoothControls
};
