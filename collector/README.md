# Run collector

A small Cloudflare Worker that receives the recordings a testers' build makes, so playtest runs reach the dev machine
without anyone tapping "save". The game posts to it; `npm run pull` copies new runs into `runs/`.

- `POST /run` — a recording, from the game's origin only. Checked for shape and size (256 KB at most).
- `GET /runs`, `GET /runs/<name>` — need the read token. Recordings say what device a tester plays on, so reading is not open.

What a recording holds: the button presses of the run, the score, how smoothly it ran, the browser's user-agent and screen
size, and a random six-letter name for that browser. No account, no name, no location.

## Deploy (once, about five minutes)

Needs a Cloudflare account. The free plan is enough: runs are about 5 KB each and KV allows 1,000 writes a day.

```sh
cd collector
npx wrangler login
npx wrangler kv namespace create RUNS        # prints an id: paste it into wrangler.toml
npx wrangler secret put READ_TOKEN           # type a long random string; keep it
npx wrangler deploy                          # prints the worker's URL
```

Then tell the two ends where it is:

1. **The testers' build.** GitHub → the repo → Settings → Secrets and variables → Actions → Variables → new variable
   `RUN_COLLECTOR_URL` = the worker's URL. The Pages workflow passes it to the build; the next push to `main` turns it on.
   Until it is set the build behaves as before (runs stay on the device).
2. **The dev machine.** In the project folder, a file `.env.local` (git-ignored):

   ```
   SK8_COLLECTOR=https://sk8scroller-runs.<your-subdomain>.workers.dev
   SK8_READ_TOKEN=<the string you typed>
   ```

`npm run pull`, then `npm run replay -- --all`.

## Changing it

`src/worker.ts` is the whole thing and is tested in `tests/collector.test.ts` with a Map in place of KV.
If the game moves to another address, add it to `ALLOW_ORIGIN` in `wrangler.toml` (comma-separated) and deploy again.
