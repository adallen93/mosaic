# mosaic

Goals and days, in color. A low-friction planning app, and a sibling to [habitat](https://github.com/adallen93/habitat).

- **Today**: add tasks, check them off, or log something you already did.
- **Ahead**: goals for any week, month, quarter or year, with planning for each and a suggestion when one is due. Yearly goals can be part of long-term ones. A goal can track a number, like 25 books, and linked goals count toward it.
- **Look back**: a color calendar, area balance and goal progress.

## Run it

```sh
npm install
npm run dev      # then open http://localhost:5173/mosaic/
npm test
npm run lint
npm run build
```

Needs Node 22.12 or later.

## Data

Everything is stored in the browser under one localStorage key, `mosaic_store`. There is no server and no sync; export and import (in Settings) move data between browsers. The first run shows about six weeks of sample data, which "Clear sample data" removes. Anything you add or change stays.

If saved data can't be read, it is copied to `mosaic_store_recovery` and the app starts empty.

## Code

- `src/lib/`: dates, storage, planning rules, progress, changes to data, and their tests
- `src/hooks/useMosaicStore.ts`: the one hook that connects data to the screens
- `src/components/`: grouped by screen
- `docs/planner-prototype-prompt.md`: the original brief
- `scripts/make-icons.mjs`: redraws the app icons
