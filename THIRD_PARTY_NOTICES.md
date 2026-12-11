# Third-party notices

## Teyvat.me Tracker

Source: https://github.com/tawan475/teyvat.me-tracker

Reference commit: e0fa7aa4ba7a49095666f644d56a4bdd799b72c5

`src/components/ui/UiEmpty.vue`, `UiStat.vue`, and `UiPanel.vue` are adapted from this project. Local changes simplify props and dependencies, use local CSS instead of Tailwind utility classes, and remove server / account / internationalization / sticky-toolbar coupling. The slate, indigo and amber palette and IndexedDB storage approach also follow this project. Whole account views were not copied because they depend on the original API, shared codecs, live-sync and account contexts.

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

## Game data

Source: https://github.com/tawan475/teyvat.me-game-data (v7.2.11).

The `@gdt/game-data` package is used as a dependency. Its code license and notices ship with the dependency. Game data, text, names and artwork remain the property of their respective owners; this application's source code does not grant rights to those assets. Images are loaded from the hosts resolved by this package, and are not bundled into this repository.

Other npm dependencies retain the licenses shipped in their packages.
