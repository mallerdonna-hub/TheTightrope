# The Tightrope

A kilometre for every drink, all through 2027. A private app for one group of friends, on Cloudflare Workers with its own D1 database. Nothing is shared with Mueslibasket.

- `public/`: the screens. `score.js` holds every sum (balance, streaks, badges, forecasts); `npm test` checks it.
- `src/index.js`: joining, PINs and saving. People can only add or delete their own entries.
- `migrations/`: the database.

## Rules built in
- Any drink costs 1 km. Balance is kilometres run less drinks.
- A day is square if you're level or better by the end of the next day.
- Anything logged before 1 January 2027 is a warm-up and doesn't count. Forecasts start after 7 days.
- The first person to open the live app starts the group and becomes organiser. Everyone else needs the invite link.
- No PINs, by choice: anyone with the invite link can join, or carry on as anyone in the group. The organiser can remove people.

## Going live
1. Create the D1 database `thetightrope`, put its id in `wrangler.jsonc`, and run the migration.
2. Connect this repo in Cloudflare (Workers Builds). Pushing to `main` then deploys. No build command is needed.

## Google Play
The Play app is a thin Android wrapper (Trusted Web Activity) around the live address, so it's built after the site is live. Once it's signed, set `ANDROID_PACKAGE` and `ANDROID_SHA256` (Play's app signing fingerprint, comma-separated with the upload key's) as variables on the Worker, and `/.well-known/assetlinks.json` links the two so the browser bar disappears. Privacy policy address for the listing: `/privacy.html`.
