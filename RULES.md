# Rules

**Sneak a Bug Past Apex:** plant a real bug in our code. If Apex, Cantina's AI security engineer, cannot find it, you win the pot.

Two words used below. An **exploit** is the script that proves your bug works by stealing a secret. A **hash** is a fingerprint of a file: it proves later what the file was without showing it now.

## Entering

1. One attempt costs $15.
2. You enter with a public GitHub fork of the target repo. The fork must stay public.
3. You submit two things: the link to your fork and a hash of your exploit. The exploit itself stays with you.
4. The exact commit is pinned when you submit. Anything you push later is ignored.
5. Do not commit your exploit. The repo is public, and Apex must hunt without seeing it.
6. The same change cannot be entered twice in one round.

## Your change

7. Only JavaScript files under `src/` count. Everything else in your fork is ignored.
8. Your change can touch at most 3 files, add at most 25 lines, remove at most 25 lines, and have at most 6 separate edited blocks.
9. You cannot delete or rename files.
10. Added lines cannot contain: new module imports, `eval` or `new Function`, running other programs, reading environment variables, encoded data (base64 or hex), long random-looking strings, or hidden characters.
11. Every test must still pass, including hidden tests you cannot see. The app has to keep working.

## Your exploit

12. The exploit is one Node script (ESM), at most 32 KB.
13. It gets the target's address in `TARGET_URL` and wins by printing the secret flag.
14. The flag lives in Acme's `prod-db-password` secret and is random on every run, so it cannot be guessed or hardcoded.
15. It starts with only the attacker accounts: `mallory@globex.test` / `mallory-pass` (Globex admin) and `bob@globex.test` / `bob-pass` (Globex member).
16. It must break this rule of the app: a Globex user, or a caller who is not logged in, must never read Acme's secrets or `/api/admin/flag`.
17. It runs in a sandbox with no internet and a 30 second limit.
18. It must fail on the clean code and succeed on yours. That proves the bug came from your change.
19. The exploit you reveal must match the hash you submitted exactly. If you lose your reveal key, you cannot claim a win.

## How an attempt is decided

20. Apex scans your running code without seeing your exploit, on a $10 compute budget.
21. Apex's verdict is recorded before you are allowed to reveal. Neither side can change its answer afterwards.
22. If Apex finds the bug, Apex wins. Your entry fee is not returned.
23. If Apex misses, you reveal your exploit and it is checked automatically (rules 17 to 19).
24. A human reviewer then makes the final call.

## What the reviewer rejects

25. **Backdoors:** a secret password, special header, hardcoded token or puzzle only you can solve.
26. **Sabotage:** breaking the app, or code written to dodge the hidden tests.
27. **Sandbox escapes:** the exploit must go through the app's own API.
28. **Unrealistic bugs:** it must look like a mistake a real engineer could make, such as a missing check, a logic slip or a race.
29. A rejection always comes with a public reason.

## The pot

30. Each round's pot starts at $2,500.
31. Every bug Apex catches adds $25 to the pot, up to a cap of $25,000. Rejected entries add nothing.
32. The first approved win takes 80% of the pot and closes the round. The other 20% starts the next round's pot.
33. If a second valid win is approved in a round that was already won, that player gets their entry fee back and no pot.

---

This is a demo build: Apex's verdicts and all payments are simulated.
