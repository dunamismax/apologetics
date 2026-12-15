# Apologetics

A Christian study and writing desk with a static reading site for [apologetics.page](https://apologetics.page). The name is provisional. This project starts with the Trinity. Its first questions are about the identity of Jesus and what it means for him to have become human.

## Start here

- Read [If Jesus Is God, Why Does He Have a God?](content/essays/trinity/deity-of-christ.md) or open its [short answers](content/answers.yaml).
- Follow the [Trinity study guide](notes/trinity/README.md) to the source material, unresolved questions and suggested reading order.
- Check the [evidence behind the essay](research/trinity/evidence.md) before revising it.
- Give an agent [the working instructions](AGENTS.md) and one specific question.

The first release includes the Trinity essay and 13 short answers, approved December 15, 2026. New material starts in draft.

## Read the site locally

Use Node.js 26.13.1 (see `.node-version`) and pnpm 12.18.0. From the repository root run

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

Open the local URL printed by Astro. The usual address is [localhost:4321](http://localhost:4321/). The [essay](http://localhost:4321/trinity/deity-of-christ/) has a linked outline. On [Quick Answers](http://localhost:4321/answers/) try `Mark 13:32`, `omniscience` or the Prayer filter. Press `/` to focus search. Open a question to get its link in the address bar. Search covers the answer index and its keywords. Use your editor for research and personal notes.

| Command | What it checks or produces |
| --- | --- |
| `pnpm run dev` | Local working site with drafts and live updates. Keep it on localhost. |
| `pnpm run review` | A static copy including drafts in `.review/`, marked noindex. Keep it local. |
| `pnpm run check` | Astro content and type checks. |
| `pnpm run build` | Production files in `dist/`. Only explicitly published essays and answers enter the reading collection. |
| `pnpm run preview` | Local preview of the production build. |
| `pnpm test` | Type checks, both builds, internal links, section anchors, duplicate IDs and draft visibility. External sources require a separate reading check. |

## From question to publication

1. **Capture.** Start with a question in [notes](notes/trinity/README.md). Copy [the study template](templates/study.md) for a sustained investigation. Use a short, descriptive filename and link it from the topic index.
2. **Research.** Keep primary sources, objections, locators and your assessment together under `research/<topic>/`. Record brief quotations only when needed. The [source note](research/trinity/sources/Addressing%20Objections%20to%20Jesus%20Christ.md) is the original three AI responses, retained for comparison.
3. **Write.** Copy [the essay template](templates/essay.md) to `content/essays/<topic>/<slug>.md`. Use one frontmatter title and level-two headings for the outline. The path becomes the public URL. A new topic needs an entry in `topics` in [src/library.ts](src/library.ts). Each topic gets a page and a navigation link.
4. **Condense.** Add an item from [the answer template](templates/answer.yaml) to [content/answers.yaml](content/answers.yaml). Use a unique, permanent ID. Copy the exact section fragment from the essay outline without the hash. The three lowest order values appear on the home page. Keep the main essay featured until another takes its place.
5. **Review.** Read the whole passage, verify quotations and their editions, inspect the opposing argument in its own words and test the draft on mobile. Check that each short answer retains its longer section’s important qualification. Record unresolved concerns in the topic notes.
6. **Approve.** Only after the owner chooses the exact pieces, change their individual `status` values to `published`. An answer needs a published parent. Run `pnpm test`, then `pnpm run preview`. Inspect the home page, topic, index, links and production files. To withdraw an essay, return its answers and the essay to draft together and rebuild.
7. **Release separately.** There is no automatic deployment. Only `dist/` is intended for the web host. The canonical URL is configured in [astro.config.mjs](astro.config.mjs). Commits, pushes and production releases need explicit authorization.

## What is visible

**Website visibility and repository visibility are independent.** Research, templates, working notes and draft text can be read by anyone who can read a Git remote after a push. Check both GitHub and Codeberg before sharing. Keep confidential material outside the checkout or in the ignored `.private/` folder. Ignored files do not travel with a clone or have a Git backup. Never put confidential material in site source, frontmatter, keywords, or `public/`.

The site always includes its layout, about page, public topic descriptions and assets. Files in `public/` are copied directly. The publication filter applies to essays and answers. The browser searches only the answers rendered for that build. Generated folders and dependencies are ignored.

## Repository and maintenance

GitHub is `origin` and Codeberg is `codeberg` in the original checkout. Remotes are local configuration. On a fresh GitHub clone, add the second remote once with `git remote add codeberg ssh://git@codeberg.org/dunamismax/apologetics.git`. Verify both with `git remote -v`. No automatic mirror is configured.

The website uses Astro with locally served Newsreader and Source Sans 3 fonts. The Gethsemane illustration was generated for this project. The cross is a local SVG. Dependencies are locked. The pnpm override for SVGO selects the patched css-what 8.1.0. Recheck it when updating Astro or SVGO and remove it when the dependency chain resolves a patched version unaided.

## Ubuntu releases

Apologetics is a static Caddy site. The server runs no application process or database for this site. The public root is the active release’s `build/` directory. The `www` hostname redirects to the apex and preserves paths and queries.

After an approved push, fast-forward the Ubuntu checkout to the expected main commit. As the checkout owner, run the host conformance check and `deploy/prepare.sh`. This builds a clean Git archive in a new candidate directory using the host toolchain. Verify the printed revision, candidate checksums and production output. As root, use the printed candidate path and full approved revision with

```sh
/usr/local/sbin/with-deploy-lock "$candidate/release/deploy/cutover.sh" "$revision"
```

The script validates the Caddy fragment, switches the release link atomically, applies changed configuration through the host helper and checks HTTPS locally. Verify the public `/version.txt`, home page, article, answer search, www redirect and absence of draft or research files. Fix a failed release forward. Host backup and dynamic DNS coverage are maintained separately in the server repositories.
