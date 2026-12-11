# Project rules

- Project name: `genshin_artifacts_calculator`; product name: 圣遗物计算器.
- Use npm and package-lock.json. Do not add packageManager or engines without explicit request.
- Pure frontend: Vue 3, TypeScript, Vite, Pinia, Vue Router; no login or account API.
- Keep UI compact like teyvat.me's guest mode. No hero banners, slogans, English eyebrow headings, duplicated page headings, navigation counts, status dots or footer cards. Use only the app bar's module heading.
- Preserve overview, snapshots, characters, weapons, artifacts, optimizer and saved builds. No external-tool promotion cards.
- Do not add demo inventory / demo entrypoints. Tests can use clearly separate synthetic fixtures.
- User inventory stays in IndexedDB; never commit real exports or transmit them. Preserve raw imports and duplicate item instances. Maintain validated portable backups.
- Reuse @gdt/game-data for game formulas and resource mappings. Record adapted upstream components and retain MIT notices in THIRD_PARTY_NOTICES.md.
- Keep numerical search in the worker. Never claim global optimality for interrupted / time-limited results. Do not silently truncate candidate pools.
- Verify changes with npm test and npm run build when they affect imports, search or storage. Verify navigation and sidebar changes in the browser.
