# Licensing

What the services and libraries behind Marble Horde ask of us. Terms read on 27 December 2026; they change, so read them again before a big release or a new service.
This is a plain summary, not legal advice. Which file came from where is in `ASSETS.md`.

## What we must do

1. **Say that AI was used.** Keep the line on the website and in the App Store description: "Some of the art, 3D models, music and sounds in this game are AI-generated." Never claim a person made them by hand.
2. **Keep the companies' names out of marketing.** No service names or logos in the App Store text, on the website or in ads, and nothing that sounds like they approve of the game. They are named in this repo only as a record of sources.
3. **Don't call these services from the game.** Everything was made beforehand and ships as plain files. Google's terms don't allow its service inside an app that under-18s are likely to use, and ours is rated 13+.
4. **Don't train AI models on the files** or use them to build a competing AI service.
5. **Keep the original of every generated file**, with its AI label. See "AI labels inside the files" below.
6. **Ship the library and font licences** in `vendor/`. `npm run vendor` puts them there.

No service asks for credit or a share of income, and we found no limit on the countries where the game can be released.

## Services

All were used through OpenRouter's paid API. [Its terms](https://openrouter.ai/terms) (section 6.1) leave ownership to each model's own terms, and [its provider list](https://openrouter.ai/docs/guides/routing/provider-selection#terms-of-service) says which those are.

| Used for | Model | Who owns the result | May we sell it? | Terms |
|---|---|---|---|---|
| Music and sounds | Seed Audio 1.5 (ByteDance, through BytePlus) | We do, "to the extent permitted by applicable law" (2.1) | Not mentioned. Nothing forbids it | [AI services](https://docs.byteplus.com/en/docs/legal/AI-Services-terms), [acceptable use](https://docs.byteplus.com/en/docs/legal/docs-acceptable-use-policy) |
| Enemies, bosses, props, title, cloth, website pictures | Gemini Nano Banana 3 (Google) | Google "does not assert any ownership rights" (20a) | Not mentioned. Nothing forbids it | [Google Cloud](https://cloud.google.com/terms/service-terms) section 20, [prohibited uses](https://policies.google.com/terms/generative-ai/use-policy) |
| Website video | Veo (Google) | Same | Same | Same |
| Floor stone | FLUX 3 Image (Black Forest Labs) | We do (3b) | Yes, "personal or commercial purposes" (4b) | [Developer terms](https://bfl.ai/legal/developer-terms-of-service) |

Worth knowing:

- **BytePlus** tells us to follow the law on labelling AI content (1.4), to give notice that content is AI generated, not to remove AI labels, and not to use its names without written consent.
- **BytePlus and Black Forest Labs** say someone else may get something similar. BytePlus also doesn't promise that a result is original, can be protected, or is free of other people's rights.
- **Google** adds that its promise to defend us against copyright claims covers only unmodified results. Ours are cut out and edited, so don't count on it.
- **Black Forest Labs** is listed by OpenRouter under its [website terms](https://bfl.ai/legal/terms-of-service). The table uses its developer terms, which are about the API. Both let us use the results.
- **Copyright** in purely AI-made work is limited in some countries, including the US. Others may be able to copy a picture or a tune even though we may use it freely.
- **Music services** (Spotify, YouTube's Content ID) have their own rules on AI music. Check them before releasing the soundtrack on its own.

### No longer used

Tencent Hunyuan3D 3.6 made the hats, bands, collar and banner pole up to TestFlight build 518564. All 15 were replaced by our own Blender scripts. [Its terms](https://www.tencentcloud.com/en/document/product/301/78869) matter only for builds and commits that still contain them.

## AI labels inside the files

The services put a hidden, signed label (Content Credentials, also called C2PA) in what they return. Cutting, resizing and converting the files dropped it, so the files in the game don't have one.

- **BytePlus** forbids removing its labels, and the original sounds we kept have them.
- **Black Forest Labs** forbids it too. The original floor pictures weren't kept, so we can't tell whether they had one.
- **Google**: the originals we kept have labels. We found no rule against losing them in the terms we read.

**Decided 27 December 2026: leave the files as they are.** The label was lost as a side effect of editing, not to hide anything; it described the original, not our edited version; and we tell players openly that AI was used. The terms have no exception for edited files that we found, so this is a small risk we accept. Keep the originals, so a label can be added later if anyone asks.

## Our own work

- Code, levels and Blender scripts are ours, written with AI help. Blender's licence doesn't cover what you make with it.
- The repo is public but has no open-source licence, so all rights are reserved: people can read the code but not reuse it.

## Libraries and fonts

All of these allow use in a paid or free app. Each asks us to include its copyright notice and licence text.

| What | Licence | Text |
|---|---|---|
| three.js | MIT | `vendor/three.LICENSE` |
| Draco decoder | Apache 2.0 | `vendor/licenses/draco.LICENSE` |
| Basis Universal | Apache 2.0, and its notice must be included | `vendor/licenses/basis.LICENSE`, `basis.NOTICE` |
| meshoptimizer, ktx-parse | MIT | `vendor/licenses/` |
| zstddec, which contains Zstandard | MIT and BSD | `vendor/licenses/zstddec.LICENSE`, `zstd.LICENSE` |
| Capacitor and its plugins (iPhone app) | MIT | `vendor/licenses/capacitor*.LICENSE` |
| Lilita One, Rubik | SIL Open Font License 1.1: don't sell the fonts on their own | `vendor/fonts/*.LICENSE` |

A new library or font needs a row here, and its text in `licenses/` if it isn't already copied by `scripts/vendor.mjs`.
