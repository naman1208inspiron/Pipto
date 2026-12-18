# Building and releasing Pipto

This Capacitor 8 project replaces the Pipto interface from index2.html with a mobile layout. The original website remains independent. CapTrack is a separate app.

## Run the project

Double-click **Start Pipto.cmd** to rebuild and preview the app at http://127.0.0.1:41739/ in your browser. Leave the terminal open while using the preview. Press Ctrl+C to stop it. After editing files in src, run `npm.cmd run build` and refresh.

For Android, copy **Pipto-debug.apk** to the phone by USB, open it in Files and follow the installation prompts. The APK runs independently of the laptop. Phone and browser data are separate.

Use Node 22+, JDK 21, Android SDK 36 and Build Tools 35.0.0. Set JAVA_HOME and ANDROID_HOME. The build uses the included Android icon.

```powershell
npm.cmd ci
npm.cmd run sync
npm.cmd test
Set-Location android
.\gradlew.bat :app:assembleDebug --max-workers=1
```

The test launches headless Microsoft Edge with synthetic data and simulates native callbacks. Browser preview data uses unencrypted localStorage. Use fictional data for testing. Android uses SQLite and an Android Keystore AES-GCM key. The app writes its collection snapshot in a transaction on each save. Very large datasets have not been benchmarked.

On this Windows machine, run `./build-android.ps1` from PowerShell in mobile-app to use the local JDK and Gradle installation with reduced memory limits. Add `-Bundle` for an unsigned release bundle. The script verifies the debug signature and compares the APK assets to the current web build.

## Activate Google sign-in

1. Configure an OAuth audience and branding in [Google Auth Platform](https://console.cloud.google.com/auth/overview). Add test accounts if the project is in testing.
2. Create an Android client for `app.pipto.organizer`. Use the actual app signing certificate for distributed builds. Changing the package name requires a matching OAuth client.
3. Create a Web application client in the same project. Use only its public client ID. Do not embed a client secret. See [Google's Android sign-in guide](https://developer.android.com/identity/sign-in/credential-manager-siwg-implementation).
4. In PowerShell run the following before building. The ID is compiled into the web assets. Set it on every configured build.

```powershell
$env:PIPTO_GOOGLE_WEB_ID = 'REPLACE_WITH_WEB_CLIENT_ID.apps.googleusercontent.com'
npm.cmd run sync
```

Settings shows the sign-in button on Android when this ID is configured. The app uses the Google profile for a local greeting and drops the ID token. It has no server session, cloud sync or per-account partition. Signing out leaves local records in place. Device authentication controls access to the local app.

## Transfer from the existing PWA

1. Build and deploy only www/transfer.html, www/transfer.js and www/style.css together in a new folder on the same HTTPS origin as the PWA. Keep the PWA's original files in place.
2. Open transfer.html in the browser profile holding the original data. Choose a unique passphrase of at least 12 characters and save the encrypted file. Keep the original data until you have checked the import.
3. In the Android app enable app lock before importing private notes or cards. Back up any current app records first. In Settings select Restore backup, choose the file, enter its passphrase and review the item count before confirming replacement.
4. Check notes, links, tasks and cards. The dedicated CVV field is deliberately excluded. Free text is copied as entered. The transfer cannot remove sensitive data already saved in the original browser.

## Verify on Android

- Install the debug APK on a test phone. Launch in airplane mode, add sample records and relaunch after force stop.
- Enable lock, background the app, cancel authentication, unlock and confirm private content stays out of search. Check device credential fallback. Test with synthetic card data only.
- Test dictation with permission granted and denied. Try “Add milk and coffee to tasks”. Test reminder delivery, editing, completion, cancellation, notification taps and reboot. Timing depends on Android scheduling.
- Export an encrypted backup through the share sheet and restore it on a second test installation. Verify the original record count and future reminders.
- Configure Google, verify login, cancel and sign out. Confirm the same local records remain.

## Release

Before distribution review the application ID, privacy notice, data safety disclosures, target audience, permissions and store listing. Test the release variant, run a security review and sign with the owner's upload key. Build the bundle using `gradlew.bat :app:bundleRelease`. An unsigned bundle or a debug APK is not ready for Play distribution. Export data before uninstalling or switching signing keys.


## Version 1.3
See [Weekly targets and evening review](Weekly-targets.md) for the product analysis, usage and device checks. Run `node test-weekly.mjs` for calendar and scheduling inputs and `node test.mjs` for the browser suite after building. ReviewClockTest.java exercises the native calendar helper with assertions enabled.
