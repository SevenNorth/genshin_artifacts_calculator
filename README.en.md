# Genshin Artifact Calculator

[简体中文](README.md)

[Open the app](https://sevennorth.github.io/genshin_artifacts_calculator/)

[v0.1.1 release notes](docs/releases/v0.1.1.md) | [All releases](https://github.com/SevenNorth/genshin_artifacts_calculator/releases) | [Report an issue](https://github.com/SevenNorth/genshin_artifacts_calculator/issues)

Import your Genshin Impact characters, weapons, and artifacts, then search your inventory for builds that meet your stat requirements. Everything runs in the browser, with no login, inventory uploads, or cloud sync.

The interface and inventory views are based on [teyvat.me](https://teyvat.me/), with components and logic adapted from [teyvat.me-tracker](https://github.com/tawan475/teyvat.me-tracker). Game stats and formulas come from [teyvat.me-game-data](https://github.com/tawan475/teyvat.me-game-data). Thanks to the original author for making these projects open source.

## Features

- **Build search**: choose a character, weapon, sets, main stats, and stat targets. Review each build's stats and five artifacts, save it, or export it as GOOD.
- **Inventory browsing**: filter, sort, and switch views for characters, weapons, and artifacts. Inspect talents, constellations, weapon effects, artifact CV / RV, and inferred substat rolls.
- **Snapshots**: import GOOD / Leyline JSON, group snapshots by UID, switch the active snapshot, and compare inventory counts within a group.
- **Saved builds**: view totals and character rankings, filter by character, inspect complete equipment and hover details, rename, delete, or export GOOD.
- **Backups**: export individual snapshots or full backups, and restore snapshots, saved builds, and settings.
- **Appearance**: light and dark themes and a language setting. English currently covers shared navigation, the character page, and character details; other pages are not fully translated.

## Getting started

1. Use the import button at the top right to load GOOD / Leyline JSON. Artifact-only files can be browsed; build search also needs character data.
2. Choose a character and weapon in the build calculator's toolbar. You can select no weapon. Separate copies of the same weapon remain individually selectable.
3. Set artifact sets, main stats, inventory filters, and stat targets, then choose an optimization stat, direction, and result count.
4. Start the search and let it finish, or stop it manually. Review, sort, save, or export the results.

For collecting game data, see the third-party tool [teyvat.me-capture](https://github.com/tawan475/teyvat.me-capture). It is a separate project; this calculator has no built-in capture feature. Read its instructions and the risks below before using it.

Exporting a build does not change equipment in the game. You must equip it yourself. Save any results you want to keep before refreshing or leaving the calculator.

### Example: meet an ER target, then compare offensive stats

Suppose you want a four-piece Emblem of Severed Fate build from your inventory, with at least 200% Energy Recharge and 60% CRIT Rate, ranked by "ATK × expected CRIT":

1. Import your data and select the character and weapon you intend to use.
2. Choose four-piece Emblem of Severed Fate. Leave sands, goblet, and circlet main stats unrestricted initially, and set rarity, level, and equipped-status filters as needed.
3. Add two stat targets: a lower bound of `200` for Energy Recharge and `60` for CRIT Rate. Leave the upper bounds empty.
4. Choose "ATK × expected CRIT" in descending order and keep `10` builds. Leave near matches off initially to see only builds meeting the targets.
5. Let the search finish, then inspect all five artifacts and their current owners. If no build meets the targets, enable near matches to inspect the gaps, or adjust conditions and search again.

These numbers illustrate the controls; they are not a character build recommendation. Emblem's conditional four-piece damage effect is outside this tool's permanent-stat scope. The ranking also excludes elemental damage bonuses, talent multipliers, and reactions. Save builds you want to keep, and run a new search when changing the optimization stat.

## Build calculator

### Search conditions

- **Sets**: four-piece, two plus two, or unrestricted. Four-piece is the default; select the set yourself.
- **Main stats**: select multiple allowed main stats for sands, goblet, and circlet. An empty selection allows any main stat.
- **Inventory**: filter four- and five-star artifacts by level (0–20) and equipped status. One- to three-star artifacts remain available for browsing and backups but are excluded from searches.
- **Stat targets**: set up to five final-stat conditions, each with an optional lower and upper bound. Empty bounds are unrestricted. Enter percentages as displayed, such as 70 for 70% CRIT Rate.
- **Optimization and count**: choose which stat to optimize once targets are met, ascending or descending, and keep 1–100 builds (10 by default). Optionally fill remaining places with builds close to the targets.

Calculations use current equipment levels, without assuming artifacts will be fully upgraded. Missing required character or weapon stats block the search rather than being treated as zero.

### What the stats include

The calculator uses a pinned version of `@gdt/game-data`: currently `teyvat.me-game-data` v7.3.1, for Genshin Impact 7.3. Stats include the character's base stats, weapon, artifact main stats and substats, and permanent weapon and set bonuses supported by the data library.

HP, ATK, and DEF are combined as follows:

```text
Final stat = (character base + weapon base) × (1 + total percentage bonus) + total flat bonus
```

The weapon base applies only to ATK. Elemental Mastery, Energy Recharge, CRIT stats, and other stats are summed from their respective sources. Percentage bonuses are added together before multiplication. Team buffs, Elemental Resonance, conditional effects, and skill damage are outside the calculation scope.

The "ATK × expected CRIT" sorting metric is:

```text
ATK × (1 + min(max(CRIT Rate, 0), 100) × max(CRIT DMG, 0) / 10000)
```

CRIT values here use displayed percentages, such as 70 and 140. This metric excludes talent multipliers, reactions, enemy defense, and resistance. It is neither actual damage nor a universal measure of the best build for a character.

### Targets, near matches, and sorting

Builds meeting every target come first, ordered by the chosen optimization stat and direction. With near matches enabled, builds that miss targets follow in order of increasing gap. **Only stat targets may be missed. Sets, main stats, rarity, level, and equipped-status filters remain mandatory.**

Gap distance is the sum of normalized deviations outside the target ranges: `Σ |actual - violated bound| / max(|bound|, minimum scale)`. The minimum scale is 100 for HP, ATK, and DEF, and 10 for other stats. Stats within their ranges contribute no gap. A distance of zero means all targets are met.

Sorting on the results page only reorders the builds retained by that search. To optimize for another stat, change the optimization setting and run the search again. Alternative builds may share artifacts; they are not a plan for equipping multiple characters at once.

### Progress and saved results

Search runs in a Web Worker using branch and bound over the full filtered candidate pool. It does not discard candidates using individual artifact scores and has no automatic time limit. Larger pools need more time and memory. Progress measures combinations evaluated or ruled out by pruning, not the fraction of total time elapsed.

**Results represent the best builds for the current data, calculation scope, and filters only after the search finishes.** Stopping or interrupting a search retains results from the explored portion and marks the search as incomplete.

You can switch between configuration and results. Changing conditions during a search stops it and keeps results already returned. Switching the active snapshot stops the search and clears results. Leaving the calculator terminates the search; unsaved results do not survive a refresh. The result character and weapon are locked. Saving or exporting uses equipment and stats from that search report, regardless of later configuration changes.

## Saved builds

The saved-builds page shows the total number of builds and the three characters with the most saved builds. Ties are ordered by character key. The character picker reuses the calculator's element, rarity, and sorting controls and only lists characters with saved builds. Filtering does not change the top statistics.

Builds appear in saved-list order, 10 per page, with their stat panel, weapon, and five artifacts. Statistics and filters stay at the top, pagination stays at the bottom, and the list scrolls between them. You can rename, delete, or export builds as GOOD. Failed deletions restore the record for retry; failed renames show a persistence error. Display and export use the character and equipment copies stored in the saved build, independently of the active snapshot.

Hover over a weapon card for the same details used on the weapons page, including base stats, refinement effects, and lore. Refinement switches only preview descriptions and do not change the saved build. Hover over an artifact for its set bonuses and that piece's description. Keyboard focus also opens details; Escape closes them. Failed loads offer a retry.

Artifact descriptions use a divider and italic text. Artifact hover details in the character dialog share this style. Opening an artifact on the artifacts page shows its piece description below the set name, with the card height adapting to its content; inventory list cards do not display it.

## Data and backups

Inventory, original imported JSON, settings, saved builds, and appearance preferences are stored in IndexedDB for the current site. Equipment with identical stats remains separate instances. Deleting a snapshot does not delete equipment copies held in saved builds.

Full backups are validated before restoration. Restoration appends snapshots and saved builds, assigns new IDs, and recalculates saved stats using the current data library while keeping existing records. Snapshot and saved-build operations wait for the storage transaction to finish; failed writes show an error.

Updating the data library does not automatically refresh old import warnings or saved stat panels. Recalculate builds containing content that was unsupported when saved. Reimporting the original file refreshes warnings; restoring a full backup validates and recalculates using current data.

When imports explicitly include `unactivatedSubstats`, these are displayed and preserved but excluded from current stats, CV / RV, substat filters, and searches. Missing hidden substats are not guessed. Roll counts and tiers are inferred from displayed values, exclude the initial roll, and cannot recover the actual upgrade order or initial tier. CV is substat CRIT Rate × 2 + CRIT DMG; RV is normalized against the highest five-star roll tiers. Neither directly measures a build's value.

## Risks and limitations

- **Third-party capture tools**: check their compatibility with the game's terms of service and assess account penalties and software security yourself. This project does not guarantee a capture tool's safety or that its use will avoid a ban. Verify download sources and do not give untrusted software your account details, password, or login credentials.
- **Export privacy**: original files may contain your UID, characters, and equipment. Full backups retain the original data too. Review files before sharing them, and do not commit personal exports or backups to public repositories.
- **Local data loss**: clearing site data, private browsing, browser storage eviction, or changing browsers can make records unavailable. Storage is separate across domains, ports, and browsers. Export full backups regularly. Writes are designed for a single tab; avoid editing the same workspace in several tabs at once.
- **External requests**: inventory is not uploaded, but images load from external servers configured by the upstream library. Those servers can receive normal request information such as your IP address and requested resources. Images may fail to load if those services are unavailable.
- **Incorrect or incomplete results**: missing imports, game updates, upstream data issues, and software bugs can affect results. Only the permanent stats described above are covered. Check important conclusions in the game, and do not destroy or consume equipment solely on the basis of these rankings.

This is an unofficial tool, unaffiliated with HoYoverse. Game data, text, and images belong to their respective rights holders; the source code's license does not change those rights.

## Running locally

```sh
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. Use `npm run build` followed by `npm run preview` for a production preview. The `dist/` directory supports static hosting and subdirectory deployments with hash routing. Do not open the HTML file directly.

Installation and builds have previously been verified locally with Node 22.18.0 / npm 11.11.0. Upstream `@gdt/game-data` declares Node >=24.12, so installing on Node 22 may show an `EBADENGINE` warning.

Built with Vue 3, TypeScript, Vite, Pinia, Vue Router, Tailwind CSS 4, and shadcn-vue. Package name: `genshin_artifacts_calculator`.

## Development and checks

GitHub Pages deployment is defined in [deploy-pages.yml](.github/workflows/deploy-pages.yml). Pushes to `master` build and publish automatically; the workflow also supports manual runs from Actions. It uses Node 24, installs locked dependencies with `npm ci`, and publishes `dist/`. The repository's Pages source must be set to GitHub Actions.

```sh
npm run type-check
npm test
npm run build
```

Tests include small exhaustive searches compared with upstream `computeStats`, strict filters, near matches, interrupted searches, import validation, IndexedDB round trips, and backup restoration. Test fixtures are not loaded into the normal application.

- `src/pages` / `src/components`: pages and components.
- `src/domain`: domain types, import and backup validation, search algorithms.
- `src/data/game.ts`: upstream stats, names, and resource mappings.
- `src/storage` / `src/stores`: IndexedDB and workspace state.
- `src/workers`: background search and progress messages.

Project notes are in [PROJECT.md](PROJECT.md), [AGENTS.md](AGENTS.md), and [TASKS.md](TASKS.md). Adapted sources and license notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
