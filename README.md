# Prank Panic - online multiplayer (Android-ready PWA + Node server)

## Run locally (test with 2 browser tabs)
    npm install && npm start      # open http://localhost:3000 in two tabs

## Deploy free (so friends can join over the internet)
1. Put this folder in a free GitHub repo.
2. render.com -> New Web Service -> connect repo. Runtime Node, build `npm install`, start `npm start`, plan **Free**.
3. Open the `https://YOURAPP.onrender.com` URL. Free instances sleep after ~15 min idle (first load ~30-60s). Check Render's current free limits.

## Install on Android
- Fastest: open the URL in Chrome -> menu -> "Add to Home screen"/"Install app". Fullscreen, no store, free.
- Real APK (free): https://www.pwabuilder.com -> paste your URL -> Android -> download APK, or use Capacitor with `server.url` set to your Render URL and build in Android Studio (free). Enable "install unknown apps" to sideload.

## Play with friends
Create room -> tap "Invite friends" (shares the 4-letter code + link) -> friend opens the app/URL, types the code, Join -> host taps Start.
