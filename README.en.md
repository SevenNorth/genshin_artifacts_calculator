# Genshin Artifact Calculator

[Open the app](https://sevennorth.github.io/genshin_artifacts_calculator/) | [简体中文](README.md) | [User guide](docs/guide.en.md) | [Release notes](docs/releases/v0.1.1.md) | [Report an issue](https://github.com/SevenNorth/genshin_artifacts_calculator/issues)

Import your Genshin Impact inventory and search for builds by sets, main stats, and final-stat targets. No login is needed. Inventory stays in your browser.

![Build results with stat panels and five artifacts per build](docs/screenshots/optimizer-results.png)

This screenshot shows near matches. Stats missing their targets appear in red so you can inspect the gaps and adjust conditions.

## Features

- **Build search**: four-piece, two-plus-two, or unrestricted sets; main-stat, rarity, level, and equipped-status filters; up to five stat targets and 1–100 results.
- **Inventory browsing**: filter and sort characters, weapons, and artifacts; inspect progression, equipment details, and CV / RV.
- **Snapshots and saved builds**: switch inventory snapshots, save and rename builds, and export GOOD.
- **Backups**: export and restore original imports, snapshots, saved builds, and settings.

<details>
<summary>More screenshots: search configuration, artifacts, and character details</summary>

### Search configuration

![Sets, main stats, stat targets, and inventory filters](docs/screenshots/optimizer-config.png)

### Artifact inventory

![Artifact bag with filters, sorting, and equipped characters](docs/screenshots/artifact-inventory.png)

### Character details

![Character permanent stats, weapon, and five artifacts](docs/screenshots/character-details.png)

</details>

## Getting started

1. Import GOOD / Leyline JSON. For collecting game data, see the separate tool [teyvat.me-capture](https://github.com/tawan475/teyvat.me-capture).
2. Select a character and weapon, then set artifact conditions and stat targets, such as at least 200% ER and 60% CRIT Rate.
3. Choose an optimization stat and start searching. Review, save, or export results once finished. Enable near matches to inspect gaps if no build meets your targets.

Artifact-only imports can be browsed; searching also requires character data. The example numbers are not build recommendations. See the [user guide](docs/guide.en.md) for formulas, sorting, a worked example, and backup behavior.

## Before you use it

- Calculations use current equipment levels and supported permanent bonuses. Skill damage, team buffs, resonance, and conditional effects are excluded. "ATK × expected CRIT" is only a ranking metric.
- Near matches never relax equipment filters. Stopped searches do not establish the best result across all candidates. Exports do not change equipment in the game.
- Export full backups regularly. Clearing site data may delete local records. Check files for personal information such as UID before sharing. Images load from external servers.
- Assess third-party capture tools' account and software security risks yourself. This project guarantees neither their safety nor protection from account bans.
- In-app English translation is incomplete; screenshots show the Chinese interface. See the [full risks and limitations](docs/guide.en.md#risks-and-limitations).

## Running locally

Node 24.12+ is recommended to match the upstream data library's requirement.

```sh
npm ci
npm run dev
```

Use `npm run build` for a production build. The `dist/` folder supports static hosting. Built with Vue 3, TypeScript, and Vite. See the [development guide](docs/guide.en.md#development-and-checks) for checks and deployment.

## Credits

The interface and some logic are based on [teyvat.me](https://teyvat.me/) and [teyvat.me-tracker](https://github.com/tawan475/teyvat.me-tracker). Stats and formulas come from [teyvat.me-game-data](https://github.com/tawan475/teyvat.me-game-data). Thanks to the original author for making these projects open source. Adapted sources and licenses are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

This is an unofficial tool, unaffiliated with HoYoverse. Game assets belong to their respective rights holders.
