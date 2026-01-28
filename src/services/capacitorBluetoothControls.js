// Bridge between Capacitor native MediaButton plugin and the web app.
// Falls back to the browser MediaSession implementation if Capacitor is not available.

import fallback from './bluetoothControls';

let plugin = null;
let initialized = false;
let eventCount = 0;
let listenerHandle = null;

async function tryLoadPlugin() {
  if (plugin !== null) return plugin;
  try {
    // dynamic import to avoid bundling issues when not running inside Capacitor
    const cap = await import('@capacitor/core');
    const Plugins = cap.Plugins || cap;
    if (Plugins && Plugins.MediaButtonPlugin) {
      plugin = Plugins.MediaButtonPlugin;
      return plugin;
    }
  } catch (e) {
    // not running in Capacitor environment
  }
  plugin = null;
  return null;
}

export async function initBluetoothControls() {
  const p = await tryLoadPlugin();
  if (!p) {
    return fallback.initBluetoothControls();
  }

  if (initialized) return { initialized: true, eventCount };
  initialized = true;

  // start the native foreground service
  try {
    await p.start();
  } catch (e) {
    console.warn('Could not start native media service', e);
  }

  // listen for events emitted from the plugin
  try {
    listenerHandle = await p.addListener('mediaButton', (data) => {
      if (data && typeof data.count === 'number') {
        eventCount = data.count;
      } else {
        eventCount += 1;
      }
    });
  } catch (e) {
    console.warn('Could not add plugin listener', e);
  }

  return { initialized: true, eventCount };
}

export async function getBluetoothEventCount() {
  const p = await tryLoadPlugin();
  if (!p) return fallback.getBluetoothEventCount();

  try {
    const res = await p.getCount();
    if (res && typeof res.count === 'number') return res.count;
  } catch (e) { /* ignore */ }

  return eventCount;
}

export async function stopBluetoothControls() {
  const p = await tryLoadPlugin();
  if (!p) return fallback.stopBluetoothControls();

  try { await p.stop(); } catch (e) { console.warn('Stopping native service failed', e); }
  if (listenerHandle && listenerHandle.remove) {
    try { listenerHandle.remove(); } catch (e) {}
  }
  listenerHandle = null;
  initialized = false;
  eventCount = 0;
}

export default {
  initBluetoothControls,
  getBluetoothEventCount,
  stopBluetoothControls
};
