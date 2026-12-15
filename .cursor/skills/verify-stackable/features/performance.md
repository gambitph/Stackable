# Performance

The readme says the frontend CSS stays small, the plugin does not use jQuery, and images stay responsive.

Edition: free.

Map status: mapped.

## Sub-features

- `test-perf` the performance script is the check for these claims.

## How to get to it (user POV)

- This is not an editor control.
- Run the performance script from the repo root.

## Driving it with Playwright

Do not invent a browser lighthouse check for this claim.
The command is `npm run test:perf`.
That script is not in `package.json` today.
A journey that runs it should fail and record that the script is missing.
A small CSS file or a missing jQuery handle is not a substitute pass.

## Gotchas

- Passing a different script does not prove the readme's performance claim.
