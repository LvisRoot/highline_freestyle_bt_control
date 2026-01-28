Capacitor Android scaffold (template)

Purpose
- Provide a minimal Capacitor Android project scaffold and a template Kotlin plugin + foreground service that handles MediaSession / media button presses and forwards them to the web layer via Capacitor plugin events.

Important: this directory is a template. Follow the steps below to add a fully working Capacitor Android project and integrate the provided plugin files (keeps the native bits separated from the main web app).

Quick steps
1. Install Capacitor CLI globally (or use npx):
   npm install @capacitor/cli @capacitor/core --save-dev

2. Initialize Capacitor in your project root (if you haven't already):
   npx cap init highline-freestyle com.highline.highline

3. Add the Android platform:
   npx cap add android

4. Copy the files from this template into the generated Android project's `app/src/main/java/...` folder structure. The template Kotlin files are under `template/`.

5. Merge the AndroidManifest snippet from `template/AndroidManifest.snippet.xml` into `android/app/src/main/AndroidManifest.xml`.

6. In the Android project, add the Kotlin files and update your `MainActivity` (if needed) to ensure plugins are registered. The provided plugin uses the Capacitor `Plugin` API and calls `notifyListeners` to emit events to JS.

7. Build the Android project with Android Studio or Gradle:
   cd android
   ./gradlew assembleDebug

8. Install the APK on your device and test.

Notes & caveats
- The template is intentionally minimal and isolated; adapt package names to match the package you pass to `npx cap init`.
- You will need to request and declare runtime permissions for Android 12+ (BLUETOOTH_SCAN, BLUETOOTH_CONNECT) as appropriate for BLE; for media buttons the important part is a foreground service and MediaSession handling. Add FOREGROUND_SERVICE permission if needed.
- If you'd like, I can also wire a Capacitor plugin NPM package that you can install and keep versioned.

Contact
- If you want I can copy these templates directly into your generated Android project or convert the templates into a Capacitor plugin package.
