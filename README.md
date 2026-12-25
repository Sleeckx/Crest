# Crest

[Open Crest in Chrome](https://sleeckx.github.io/Crest/)

Crest is a pocket pet for Android. Tap to say hello, rub to pet, tickle a foot for giggles, or open the paw menu for games and music.

## Install on your phone

1. Open the link in the latest Chrome on Android.
2. Tap the paw, then the settings gear and **Install Crest**. You can also use Chrome’s **Add to Home screen** menu.
3. Confirm **Install** and wait for **Ready offline** in Crest’s settings before going offline.

The same settings screen lets you save the game as one standalone HTML file. The downloaded file runs separately from the installed web app. Each keeps its own progress on the device. Clearing site data removes saved progress and offline files.

## Hosting

The site runs directly from the root of `main` with GitHub Pages over HTTPS. All gameplay, audio, artwork and fonts are bundled in `index.html`. The app manifest, launcher icons and service worker live alongside it to support installation and offline launch. Asset paths are relative so the site works under a GitHub Pages project path.

The interface follows the phone's language and supports English, Nederlands and Português. Music is optional. Sound effects begin with the first interaction. Tilt, vibration and screen wake lock depend on device and browser permissions.
