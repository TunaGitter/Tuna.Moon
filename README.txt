Moon finder (installable web app)

Put it online
  1. Go to https://app.netlify.com/drop
  2. Drag this whole "moon-finder-pwa" folder onto the page.
  3. Open the https link it gives you in Chrome on your phone.
  4. Chrome menu (three dots) > Install app (or Add to Home screen > Install).
  Any HTTPS host works (GitHub Pages, Cloudflare Pages). It will not run from a file on the phone.

Updating
  Upload the new folder to the same site. The app shows "Update available - tap to refresh"
  the next time you open it. Each new version raises VERSION in sw.js and APP_VERSION in index.html.

Files
  index.html            the app
  manifest.webmanifest  name, icon, full-screen and portrait settings
  sw.js                 keeps the app on your phone so it works with no signal
  icons/                app icons
