Integration steps (copy into your Capacitor Android project)

1. After running `npx cap add android`, open the generated `android/` project in Android Studio.

2. Copy Kotlin files from `native/android-capacitor/template/` into your app package under `android/app/src/main/java/<your/package>/` and adjust the package name at top of Kotlin files to match your app (e.g., `package com.yourcompany.app`).

3. Merge the `AndroidManifest.snippet.xml` contents into `android/app/src/main/AndroidManifest.xml` inside `<application>`. Ensure the `MediaButtonService` fully-qualified name matches the package you used.

4. Add required dependencies in `android/app/build.gradle` if needed (androidx media, capacitor dependencies are usually already present when you add Capacitor). Example:
   implementation "androidx.media:media:1.5.0"

5. Register the plugin in your Capacitor project (the automatic plugin discovery will pick up `@CapacitorPlugin` if placed under the app module; otherwise, register using the appropriate Capacitor APIs in `MainActivity`).

6. To start the background media session from the web app, call the plugin from JS (see example below):

import { Plugins } from '@capacitor/core';
const { MediaButtonPlugin } = Plugins;

await MediaButtonPlugin.start();
MediaButtonPlugin.addListener('mediaButton', (data) => {
  // data.count, data.keycode
  console.log('Native media event', data);
});

7. Ensure your app requests the `FOREGROUND_SERVICE` permission and follows Android 12+ Bluetooth permission flows if you later add BLE features.

8. Build and run the Android app, confirm the service starts and events are emitted to JS.

Optional: Convert this template into a reusable Capacitor plugin NPM package and install it into your app for easier maintenance.
