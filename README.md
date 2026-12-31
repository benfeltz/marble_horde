# Marble Horde

You are a marble, and speed is your weapon. Tilt the phone to roll, hit monsters fast and they fly; get caught slow and they hurt you.

- iPhone: [App Store](https://apps.apple.com/us/app/marble-horde/id6851892545)
- Browser: [marblehorde.app/play](https://marblehorde.app/play/), or [the newest work in progress](https://marblehorde.app/next/)

It is plain JavaScript with three.js, no build step, and Capacitor for the iPhone app. The code is public to read, but not open source: no licence is given.

## Run it

    just setup      # once: what the tests and linters need
    npm run dev     # serves the page; drag, arrow keys and WASD work anywhere
    npm run phone   # the same over https, because an iPhone only gives tilt to a secure page

Add `?debug` to the address for the Tune panel and the test rooms.

## Test it

    just lint             # seconds: mistakes, types and the unit tests
    just test             # plays the game in Chrome, all suites
    just test boss arena  # only these
    just check            # everything a pull request must pass

If you change the game on purpose, run `just record` and say so in the pull request.

## Release it

`main` is locked: every change is a pull request, merged once `all tests` has passed. Where a version goes is decided by its tag.

| Tag | Goes to | Who makes it |
|---|---|---|
| none, just a merge to `main` | [/next](https://marblehorde.app/next/) and the website's pages, at once | GitHub |
| `web-1`, `web-2`, … | [/play](https://marblehorde.app/play/): the highest number is live | `just release-web` |
| `v1.1-beta.1`, `v1.1-beta.2`, … | TestFlight | a GitHub pre-release |
| `v1.1` | TestFlight, then the App Store by hand | a GitHub release |
| `v1.0-fix.1` | the same, for a fix to a version that is out or in review | a GitHub release |

- After the `v` comes the version in the Xcode project, or the build stops.
- Never move or reuse a tag. If a build fails, fix it and make the next number: a gap is fine.
- The website and the app can be on different versions.

### The website

    DRY=1 just release-web   # shows what would go live, changes nothing
    just release-web         # the newest main goes to /play
    just release-web web-3   # goes back to web-3, under a new number

Then open [/play](https://marblehorde.app/play/) and check the version on the opening page.

### TestFlight

    gh release create v1.1-beta.3 --prerelease --target main --title "1.1 beta 3" --notes "What to try"

GitHub runs all tests, builds, uploads, and writes the build number in the release notes. If a test fails, nothing is uploaded. Apple then takes a few minutes before testers see it. `--target` can also be a branch, to try something before it is merged.

### App Store

1. Check the version: `version` in `package.json` and `MARKETING_VERSION` in the Xcode project must be the same (`just lint` checks).
2. Make the release from `main`: `gh release create v1.1 --target main --title "1.1" --notes "What is new"`
3. When the build is in TestFlight, play it.
4. In App Store Connect: pick that build for the version, fill in what is new, and submit it for review. Nothing gets there by itself.
5. For the next version, raise both numbers from step 1 in a pull request.

To fix a version that is out or in review, see "To patch a version" in `ASSETS.md`.

## Find your way

- `CLAUDE.md`: the code rules. `HOW-IT-WORKS.md`: what is where. `DESIGN.md`: the rules of the game.
- `ASSETS.md`: art, sound and the iPhone app. `PACKS.md`: what the marble can wear. `LICENSING.md`: where everything comes from.
