# Measurement scripts

Run with `npm run measure` (all) or `npm run measure -- test/measure/<name>`.
They use the same throwaway SQLite file as the tests (`prisma/test.db`,
recreated from the migrations) and mock only the session, `next/cache`
and Twilio. No external service or API key is needed.

| Script | What it measures |
| --- | --- |
| `sms-before.measure.ts` | SMS code issuing before the fix: SMS body, time until the code row exists, unhandled rejections (5 runs) |
| `comment-limit.measure.ts` | A. 20 comments in ~1 min (3s apart), before (1b1514b) vs 843a5ab. B. 10 concurrent comments, 5 trials. C. client sends another user's username (843a5ab snapshot) |
| `like-clicks.measure.tsx` | 10 / 9 rapid clicks (100ms apart, jsdom) on the like button before the debounce (0dd1515) vs current: server action calls and final DB state |

`MEASURE_INTERVAL_MS` changes the gap between comment requests in A (default 3000).
`fixtures/` holds the older versions of the code, copied from git history.
