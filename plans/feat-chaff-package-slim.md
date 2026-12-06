# A smaller chaffjs package (#3088)

## Goal

`yarn add chaffjs` should download and install only what chaff runs. Two changes, each in its own PR so either can be
reverted alone.

## PR 1: ship only what runs

- `exports.*.types` point at the generated `./dist/*.d.ts`; `src` leaves `files`.
- The package builds stop emitting `.js.map` and `.d.ts.map`: a map without its source is of no use.
- Inside the monorepo, a custom export condition (`chaff-source`, set by `customConditions` in the root
  `tsconfig.json`) keeps type resolution on the sources. Without it, `yarn typecheck` (run before the build in CI)
  and the language packages' builds (which need `chaffjs/plugin` before chaffjs is built) would need a built `dist`.
  A consumer never sets the condition, so it reads the `.d.ts` files.
- The `browser` field keeps its `./src/...` mappings. The site playground and `test/test_browser_check.ts` import
  the sources of the checkout, and a bundler applies the field to them; in the published package the keys match
  nothing and cost nothing.
- `@chaffjs/lang-ja` and `@chaffjs/lang-en` have the same layout and get the same change.

Verification: `yarn pack` each package, install the tarballs into an empty folder outside the repository, run the CLI
on a Japanese and an English document, and type-check a small TypeScript consumer of `chaffjs`, `chaffjs/api`,
`chaffjs/plugin`, `chaffjs/grade` and `chaffjs/browser` with `moduleResolution` bundler and nodenext, with and
without `skipLibCheck`. `tar tzf <tarball>` lists what ships.

## PR 2: the AI SDKs become optional

- `openai` and `@anthropic-ai/sdk` move to optional `peerDependencies` and stay as devDependencies for the tests.
- No module that plain lint loads imports an SDK. Each backend loads its SDK with a dynamic import when it is chosen.
- A pure function in its own file (`backends/sdk-import.ts`) turns "this package is not installed" into a value and
  rethrows every other failure; the import itself is injected, so tests reach both paths without uninstalling.
- `chaff test` with a backend whose SDK is missing says, in the document's language, which package to add and the
  command to add it, and still reports every machine check, as it does when the key is missing. `--dry-run` needs no
  SDK.
- README (en, ja), the skill and the site guide say the SDK is added separately.

Verification: a packed tarball in an empty folder lints with neither SDK installed; `chaff test` with the openai
backend prints the message; after adding `openai` it gets past loading (to the missing-key notice).
