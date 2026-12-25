# Crest

[Play Crest in Chrome](https://sleeckx.github.io/Crest/)

Tap Crest to say hello. Rub a belly for a purr, tickle a foot for giggles, or open the paw menu for games and music. The game opens directly on the page.

## Install on your phone

1. Open the link in the latest Chrome on Android and play with Crest.
2. Tap **Install** when Crest asks to live on your phone. You can also use **Paw → Settings → Install Crest** or Chrome’s **⋮ → Add to Home screen → Install**.
3. Check for **Ready offline** in Crest’s settings before going offline.

Chrome and the installed app share your save in the same browser profile. Your pet’s name, treats, friendship progress, outfits, stickers, best scores and settings stay on the device. Clearing site data removes your save and offline files.

Use **Settings → Download HTML** for a single-file copy with its own separate save. All game art, audio and fonts are included.

The interface follows the phone's language and supports English, Nederlands and Português. Music is optional. Sound effects begin with the first interaction. Tilt, vibration and screen wake lock depend on device and browser permissions. Crest needs WebGL 2.

## Development

Use Node.js 24 and run `npm ci`, then `npm test`. The unbundled game lives in `src/`, the artwork and sound in `public/` and the installation code in `pwa/`.

- `npm run build` writes the standalone game to `dist/Crest.html`.
- `npm run pages` also builds the installable version under `build/pages/`.
- After building, set `CHROME` to a recent Chrome for Testing executable. Run `npm run check:pwa` to test the phone layout, cache, offline play and HTML download. Run `npm run check:install` for a full install and offline restart with an isolated Chrome profile. Both use a temporary local server by default.
- `npm run publish:files` rebuilds and copies the deployable files to the repository root. Commit the generated files together with the source changes. GitHub Pages serves the root of `main`.

The app identity is scoped to `/Crest/`. The service worker installs each release into a separate cache and verifies the files before replacing the previous one. Existing sessions can keep playing during updates. Reopen the game after the new version finishes downloading.
