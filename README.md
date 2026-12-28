# Apologetics

A Christian study and writing desk with a reading site for [apologetics.page](https://apologetics.page). The name is provisional. This project starts with the Trinity. Its first questions are about the identity of Jesus and what it means for him to have become human.

## Start here

- Read [If Jesus is God, why does he have a God?](content/essays/trinity/deity-of-christ.md), one of the [other Trinity essays](content/essays/trinity/) or the [short answers](content/answers.yaml).
- Explore [Catholicism](notes/catholicism/README.md) with [Does Haec Sancta disprove Roman Catholicism?](content/essays/catholicism/haec-sancta.md) and the [council records and source checks](research/catholicism/evidence.md).
- Follow the [Trinity study guide](notes/trinity/README.md) to the source material, unresolved questions and suggested reading order.
- Check the [evidence behind the essay](research/trinity/evidence.md) before revising it.
- Give an agent [the working instructions](AGENTS.md) and one specific question.

Six essays and 40 short answers are marked published in `content/`. The Trinity has five essays and 36 answers. Catholicism has one essay and four answers. A release decides what readers see on the site.

## Read the site locally

Use Node.js 26.13.1 (see `.node-version`) and pnpm 12.18.0. From the repository root run

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

Open [localhost:4321](http://localhost:4321/). The [essay](http://localhost:4321/trinity/deity-of-christ/) has a linked outline. On [Quick Answers](http://localhost:4321/answers/) try `Mark 13:32`, `hour Mk 13:32`, `omniscience` or the Prayer filter. [The Trinity](http://localhost:4321/trinity/) lists the essays and groups all visible questions by category. The [Scripture index](http://localhost:4321/passages/) goes from a passage to every essay section and answer that takes it up. New answers carry a draft label in local review. Press `/` to focus search. Open a question to get its link in the address bar. Search covers the answer index and its keywords, and works without JavaScript too. Edits to `content/` show on the next page load. Local reading needs no database. Use your editor for research and personal notes.

| Command | What it checks or produces |
| --- | --- |
| `pnpm run dev` | Local working site with drafts and live updates. Keep it on localhost. |
| `pnpm run build` | The production server in `build/`, and `build/library.json`, the published essays and answers this release will put in PostgreSQL. |
| `pnpm run review` | After a build: the built server at [localhost:4322](http://localhost:4322/) with drafts, marked noindex. Keep it local. |
| `pnpm run preview` | After a build: the built server at localhost:4322 with published content only, as readers will see it. |
| `pnpm run check` | Svelte, TypeScript and content-schema checks. |
| `pnpm test` | The checks, schema drift, the build, unit tests and `scripts/verify.ts` (below). External sources require a separate reading check. |

`pnpm test` needs PostgreSQL 18’s `initdb` and `pg_ctl` (Homebrew’s `postgresql@18` on a Mac, the `postgresql-18` package on Ubuntu, or `PGBIN`). It starts a disposable cluster of its own and never touches another database.

## From question to publication

1. **Capture.** Start with a question in [notes](notes/trinity/README.md). Copy [the study template](templates/study.md) for a sustained investigation. Use a short, descriptive filename and link it from the topic index.
2. **Research.** Keep primary sources, objections, locators and your assessment together under `research/<topic>/`. Record brief quotations only when needed. The [source note](research/trinity/sources/Addressing%20Objections%20to%20Jesus%20Christ.md) is the original three AI responses, retained for comparison.
3. **Write.** Copy [the essay template](templates/essay.md) to `content/essays/<topic>/<slug>.md`. Use one frontmatter title and level-two headings for the outline. The path becomes the public URL. Type curly quotation marks yourself: Markdown is rendered as written. A new topic needs an entry in `topics` in [src/lib/topics.ts](src/lib/topics.ts). Each topic gets a page and a navigation link.
4. **Condense.** Add an item from [the answer template](templates/answer.yaml) to [content/answers.yaml](content/answers.yaml). Use a unique, permanent ID. Copy the exact section fragment from the essay outline without the hash; it must be a level-two heading of that essay. The three lowest order values appear on the home page. Keep the main essay featured until another takes its place.
5. **Review.** Read the whole passage, verify quotations and their editions, inspect the opposing argument in its own words and test the draft on mobile. Check that each short answer retains its longer section’s important qualification. Record unresolved concerns in the topic notes.
6. **Publish.** Set `status` to `published` once sources and checks are complete (the owner authorized agents to publish new essays and answers without prior review on December 17, 2026). An answer needs a published parent. Run `pnpm test`, then `pnpm run preview`. Inspect the home page, topic, index and links. To withdraw an essay, return its answers and the essay to draft together.
7. **Release separately.** There is no automatic deployment. A release publishes exactly what `build/library.json` holds into PostgreSQL. The canonical URL is `https://apologetics.page` in [src/routes/+layout.svelte](src/routes/+layout.svelte). Commits, pushes and production releases need explicit authorization.

## How the site works

The site opens in dark mode. The top-right sun switches to light mode and the moon switches back. The browser keeps the choice in local storage. The preference never goes to the server. [theme.js](static/theme.js) restores it before the page paints. When storage is blocked, the switch still works until a full reload. Without JavaScript the site uses dark mode. Print uses the light palette.

The site is SvelteKit 3 with Svelte 5, strict TypeScript and Tailwind CSS 4, built with adapter-node and run by Node 26 behind Caddy. Each page is rendered on the server and then enhanced in the browser: instant answer search, the outline’s current section, page transitions, the mobile menu and the `/` shortcut.

Essays and answers are written in `content/` and compiled by [src/lib/server/content.ts](src/lib/server/content.ts), which also refuses broken links between them. In production the pages read from PostgreSQL 18 through Drizzle ORM. Each release publishes one **edition** of the library, keyed by its commit, and the server reads only the edition of its own `REVISION`. An edition never changes after it is written, so a release being checked never alters what the live release shows. The web process connects as a read-only role. Only published essays and answers are ever written to the database. Locally, `dev`, `review` and `preview` read `content/` directly and need no database.

The Scripture index is derived from the visible library by [src/lib/passages.ts](src/lib/passages.ts). It collects each answer’s own passage and every ESV link to Bible Gateway in an essay, so a new essay or answer appears there without a separate list to maintain.

`scripts/verify.ts` proves the two paths agree. It starts a disposable PostgreSQL cluster with the server’s real role model, runs the release’s migration and publishing programs, and crawls the production server: every link, asset and section anchor, the policy of every inline script, indexing, draft and source-note leaks, and the visibility of every essay and answer. It then requires every page from PostgreSQL to be byte-identical to the same page compiled from `content/`, crawls the drafts review, and stops and restarts PostgreSQL to check the outage response and recovery.

## What is visible

**Website visibility and repository visibility are independent.** Research, templates, working notes and draft text can be read by anyone who can read a Git remote after a push. Check both GitHub and Codeberg before sharing. Keep confidential material outside the checkout or in the ignored `.private/` folder. Ignored files do not travel with a clone or have a Git backup. Never put confidential material in site source, frontmatter, keywords, or `static/`.

The site always includes its layout, about page, public topic descriptions and assets. Files in `static/` are served as they are. The publication filter applies to essays and answers. Search covers only the published answers. The release holds no `content/`, so drafts cannot reach it. Generated folders and dependencies are ignored.

## Repository and maintenance

GitHub is `origin` and Codeberg is `codeberg` in the original checkout. Remotes are local configuration. On a fresh GitHub clone, add the second remote once with `git remote add codeberg ssh://git@codeberg.org/dunamismax/apologetics.git`. Verify both with `git remote -v`. No automatic mirror is configured.

The stack follows the owner’s shared web platform: SvelteKit 3, Svelte 5, TypeScript, Tailwind CSS 4, PostgreSQL 18 with Drizzle over `pg`, Node 26, pnpm and Caddy. Dependencies are pinned to the host’s baseline versions (`ubuntu-vm-backup/config/web-platform.json`). The fonts are Newsreader and Source Sans 3, served from the site. The Gethsemane illustrations were generated for this project. [The assets folder](src/lib/assets/) holds the day and night originals (`gethsemane.png` and `gethsemane-night.png`) and the responsive WebP files served on the home page. The cross is a local SVG, paired with `static/favicon.ico`. The pnpm override in `pnpm-workspace.yaml` pins drizzle-kit’s legacy esbuild to a patched version; drop it once drizzle-kit no longer depends on `@esbuild-kit`.

The schema is [src/lib/server/db/schema.ts](src/lib/server/db/schema.ts). Change it with `pnpm exec drizzle-kit generate --name=NAME`, review the SQL in `drizzle/` (remove any `CREATE SCHEMA "app"`, add grants by hand), and keep every migration additive: the release still serving must keep working. `pnpm run db:check` fails when the schema and `drizzle/` disagree.

## Ubuntu releases

Apologetics runs as `apologetics.service` (user `apologetics-web`) on `127.0.0.1:4332`, behind the Caddy fragment `deploy/apologetics.page.caddy`. Its database is `apologetics` on the host’s PostgreSQL 18 cluster. Releases follow the host contract, `ubuntu-vm-backup/docs/web-platform.md`: built and checked outside the lock, then staged, migrated, published, checked as a candidate, switched and verified inside it. The `www` hostname redirects to the apex and preserves paths and queries.

After an approved push, as `sawyer` in `/home/sawyer/github/apologetics`:

```sh
git pull --ff-only origin main
/home/sawyer/github/ubuntu-vm-backup/bin/web-conformance /home/sawyer/github/apologetics
bash deploy/build.sh
```

The build runs `pnpm test` (with its disposable PostgreSQL cluster) from a clean `git archive` and prints the deploy command. As root:

```sh
with-deploy-lock bash /home/sawyer/web-work/apologetics.page-COMMIT/src/deploy/deploy.sh COMMIT
```

The deploy dumps the database, runs `bin/migrate.ts` and `bin/publish.ts` as the migration role, starts the release as a candidate on a spare port under its new unit and checks it with `tests/http.ts`, switches `current`, restarts the service, verifies `/healthz`, the smoke check and `web-live`, applies the Caddy fragment if it changed, and checks the public site and the `www` redirect. Releases only move forward: fix a failed release in a new commit and deploy that.

**First release on a host.** Create the service account and the database once, under the lock:

```sh
useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin apologetics-web
cd /home/sawyer/github/ubuntu-vm-backup && with-deploy-lock bin/provision-app-database apologetics --web-access read-only
```

Host backup and recovery coverage (`config/applications.json` and `config/paths.txt` in `ubuntu-vm-backup`) and dynamic DNS are maintained in the server repositories.
