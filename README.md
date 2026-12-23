# QuakeRoute

QuakeRoute includes a native Android app that packages the website in an
installable APK. The APK uses Android's location permission prompt and includes
the website files, so the local route graph can run without a browser install.

## Get the Android APK

The **Build Android APK** workflow builds a debug APK and uploads it as an
artifact. Open the workflow run in GitHub Actions and download the
`quakeroute-debug-apk` artifact. On an Android phone, install the APK and allow
location access when prompted.

The debug APK is for testing and direct installation; it is not signed for
Google Play release.

## Build locally

Install JDK 17, Gradle 8.9, and Android SDK Platform 35, then run:

```sh
cd android
gradle --no-daemon assembleDebug
```

The APK is created at
`android/app/build/outputs/apk/debug/app-debug.apk`.

## Offline and routing limitations

The app package includes the website and local demonstration route data. GPS
location and local route calculation can work offline, but map tiles and
OSRM-provided road geometry still require internet. Evacuation centers, hazard
values, and the road graph must be verified before any real emergency use.
