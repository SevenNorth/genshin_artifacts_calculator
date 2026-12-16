# Third-party notices

## Teyvat.me Tracker

Source: https://github.com/tawan475/teyvat.me-tracker

Reference commit: e0fa7aa4ba7a49095666f644d56a4bdd799b72c5

The global scrollbar styles in `src/style.css` adapt `apps/tracker/src/assets/main.css`. The character table header adapts `apps/tracker/src/lib/sticky-head.ts` for the local main scroll container and filter panel.

`src/components/ui/UiEmpty.vue` and `UiStat.vue` are adapted from this project. Local changes simplify props and dependencies, use local CSS instead of Tailwind utility classes, and remove server / account / internationalization / sticky-toolbar coupling. The slate, indigo and amber palette and IndexedDB storage approach also follow this project. Whole account views were not copied because they depend on the original API, shared codecs, live-sync and account contexts.

`src/components/ui/UiSelect.vue` retains the original grouped-options interface and attribute forwarding, with its native control replaced by shadcn-vue Select. `src/components/AppearanceButton.vue` adapts `components/shell/AppearanceButton.vue` and the language controls in `components/settings/AppearanceControls.vue`: the Globe button opens a native dialog with the two locally supported languages, saved to the local workspace.

The character roster and detail UI in `src/pages/CharactersPage.vue`, `src/components/characters/`, and `src/characters.css` are adapted from `CharacterToolbar.vue`, `CharacterCard.vue`, `CharacterModal.vue`, `CharacterDetail.vue`, `TalentLevels.vue`, `ConstellationIcons.vue`, and the character showcase. `src/data/characters.ts` adapts the roster join, optional capture fields, filters, facet counts, CV/RV and sorting from `apps/tracker/src/data/characters.ts` and `packages/shared/src/artifact.ts`; `src/utils/wiki.ts` adapts `apps/tracker/src/lib/wiki.ts`. Local changes use Vue state and local IndexedDB snapshots, standalone CSS, and shadcn-vue Dialog / Popover; remove account APIs, sharing, custom artwork and guides; retain Wiki navigation and add an optimizer action and Chinese/English UI.

`src/components/characters/CharacterTable.vue` and `TalentChips.vue` adapt the upstream CharacterTable, SortHeader, LevelText, TalentChips, CritValue and build CV tiers. The local version retains the optimizer action and uses local snapshots and CSS.

`src/pages/WeaponsPage.vue`, `src/data/weapons.ts`, `src/components/weapons/` and `src/weapons.css` adapt `WeaponsView.vue`, `data/weapons.ts`, `WeaponToolbar.vue`, `WeaponBag.vue`, `WeaponTile.vue`, `WeaponGroupRow.vue`, `WeaponTable.vue`, `WeaponDetail.vue`, `WeaponCopyChip.vue`, `ItemTile.vue`, `ItemArt.vue`, `UiModal.vue`, and their refinement marks and tile presentation. Ascended weapon art and game cell backgrounds in `src/data/game.ts` follow `lib/assets.ts` and `lib/item-art.ts`. The local version omits statistics, account APIs and unowned-weapon browsing; retains every inventory instance, uses shadcn-vue Select / Table / Dialog, and paginates only the list. Weapon browsing is read-only. Missing capture EXP stays unknown instead of defaulting to zero. Weapon descriptions and base stats come from the existing game-data adapters.

The character dialog, `splash-layout.ts`, `use-detail-tip.ts`, `piece-scores.ts`, `src/data/game.ts` and `src/characters.css` adapt the tracker's `ShareCard.vue`, `share-card.ts`, `share-card-model.ts`, `ElementDisc.vue`, `CardRollBars.vue`, `detail-tip.ts`, `DetailTipPanel.vue`, `crit-tiers.ts`, `item-art.ts` and `piece-name.ts`. The local version scales artwork responsively, retains the hover / pin interaction, and delegates popover positioning to reka-ui. `src/data/artifact-rolls.ts` adapts `apps/tracker/src/utils/artifact-rolls.ts` to infer rolls from displayed substat totals using `@gdt/game-data` tiers. Full wish artwork for selected characters follows the upstream gi-cdn mapping and Genshin Impact Wiki artwork attribution in `share-card.ts`.

The artifact inventory in `src/pages/ArtifactsPage.vue`, `src/data/artifacts.ts`, `src/components/artifacts/` and `src/artifacts.css` adapts Teyvat.me Tracker's `ArtifactsView`, `ArtifactToolbar`, `ArtifactCard`, `ArtifactTile`, `ArtifactTable`, `ArtifactDetail`, `ArtifactSetsTable`, set pickers, `card-style.ts`, and artifact filtering / ranking. Local changes use normalized local instances, multi-select set and wearer popovers, a shadcn-vue Sheet for advanced filters without external filter pills, equal-height responsive cards, and the existing game-data / roll inference adapters. Account APIs, sharing, image exports, catalog-based freshness, and unsupported potential / special-mark filters are omitted.

`src/components/artifacts/ArtifactInventoryBag.vue` follows `ArtifactBag.vue` and `components/planner/use-progressive.ts` in splitting large tile mounts into batches after a paint. The local version automatically completes every result in batches of 80, cancels pending work when results change or the component unmounts, and memoizes unchanged tiles; it does not require scrolling or a manual load-more button.

MIT License

Copyright (c) 2026 tawan475

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## shadcn-vue

Source: https://github.com/unovue/shadcn-vue

`src/components/ui/button/`, `src/components/ui/separator/`, `src/components/ui/table/`, `src/components/ui/select/`, `src/components/ui/slider/`, `src/components/ui/dialog/`, `src/components/ui/popover/` and `src/components/ui/sheet/` were generated with shadcn-vue 2.9.0 from the New York registry; only the components currently used are retained. The app supplies its own theme and base styles. The table delegates scrolling to the page so the character list can pin its header below the filters. Select uses the existing Lucide dependency and allows its portal to stay inside native dialogs and popovers. Slider forwards accessible labels to its thumbs and exposes a slot for step markers. Dialog uses the existing Lucide dependency and accepts an overlay class. Character details customize Popover's preview semantics, focus and dismissal behavior. Sheet uses the existing Lucide dependency and accepts a localized close label.

MIT License

Copyright (c) 2023 unovue

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Game data

Source: https://github.com/tawan475/teyvat.me-game-data (v7.2.11).

The `@gdt/game-data` package is used as a dependency. Its code license and notices ship with the dependency. Game data, text, names and artwork remain the property of their respective owners; this application's source code does not grant rights to those assets. Images are loaded from the hosts resolved by this package, and are not bundled into this repository.

`src/data/details.ts` adapts the package's detail chunk loading and English fallback, using its decoder and shard mapping while including only the two supported languages. Game descriptions are rendered through the package's `gameTextLines` as text nodes.

Other npm dependencies retain the licenses shipped in their packages.
