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

## Configure Google Maps

Google Maps is optional. Until a key is configured, the website continues to
use OpenStreetMap. To enable Google Maps:

1. Create a Google Maps Platform browser key, enable the **Maps JavaScript API**,
   and enable billing.
2. Restrict the key to the website referrer
`https://markthespot6.github.io/MAPS-Earthquake-Evacuation-Routing-System/*`
and to the Maps JavaScript API.
3. Add a repository Actions secret named `GOOGLE_MAPS_API_KEY` in
   **Settings → Secrets and variables → Actions**.
4. Run the **Deploy static content to Pages** workflow again.

The deploy workflow writes the secret into the published client configuration.
Browser map keys are visible to site visitors even when stored as an Actions
secret, so never use an unrestricted key or share one in chat.

## Offline and routing limitations

The app package includes the website and local demonstration route data. GPS
location and local route calculation can work offline, but map tiles and
OSRM-provided road geometry still require internet. Evacuation centers, hazard
values, and the road graph must be verified before any real emergency use.
