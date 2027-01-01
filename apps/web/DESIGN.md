# Design

**Say it in plain words.** Someone who has never seen Pulse should know within two seconds whether their sites work, and what to do if they don't.

## Rules

1. **The band is the answer.** The top of a page is a full-width coloured band with one sentence: "Everything is working", "Customer API is down". Green is fine, red is down, amber means the result can't be trusted, grey-blue means paused or not checked yet. Pages without a state (forms, alerts) have a plain white header.
2. **Everyday words.** Sites, outages, checks, messages. Not monitors, incidents, p95 or uptime. Raw errors go through `explainError()`; the original text stays in the `title` attribute.
3. **Colour means state and nothing else.** It always comes with a shape and a word (`StatusMark`) or a legend (`StripLegend`).
4. **Never show old results as current.** `isStale()` decides. A stale page says "Checks have stopped".
5. **No boxes.** Lists and sections are separated by space and 1px lines. Only controls have borders and rounded corners (8px).
6. **Ask before deleting**, in place, naming what will be lost. Keep what people typed when a form is rejected.

## Tokens (`src/app/globals.css`)

| Token | Value | Use |
| --- | --- | --- |
| `paper` / `wash` | `#ffffff` / `#eff3f0` | Page / row hover |
| `ink` / `ink-soft` | `#17211c` / `#55625b` | Text / supporting text |
| `line` / `line-strong` | `#d5dcd8` / `#7f8c85` | Dividers / control borders |
| `up` `down` `warn` `idle` | `#14703f` `#b92f18` `#865600` `#4c5a63` | Bands and state text, all at least 4.5:1 on white |
| `up-fill` `down-fill` `none-fill` | `#2f9c60` `#dc4527` `#dde4e0` | Solid shapes in charts |

**Type:** Atkinson Hyperlegible Next, made by the Braille Institute so similar letters are hard to confuse. One family, 17px body, tabular numbers. Headings use weight and size only.

**Times** render in the visitor's time zone through `<Time>` and `<Ago>`; the server may run in UTC.
