# Wrapped (`/wrapped`)

An annual recap of the group's Dota year, plus a personal recap for each tracked person. It replaces the hand-entered approach of `/2024-shareholder-report`. Every number is computed from stored match rows, so any year can be generated, including the current year.

## Routes and URL state

| Route                      | Behavior                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------- |
| `/wrapped`                 | 307 redirect to the current UTC year, keeping the query string                         |
| `/wrapped/[year]`          | Group report for that year; 404 for non-four-digit years, before 2021 or in the future |
| `/wrapped/[year]?player=N` | Opens the personal report for internal player ID `N`                                   |

The Group/Personal switch and the player select update `?player` with `replaceState`. They do not reload, because the server already sends every person's personal summary. **Personal** preselects the current-player preference (`whos-playing:current-player`) when that person has games, otherwise the first player alphabetically. An unknown or ineligible `?player` shows an inline empty state. The year links keep the selected player. **Copy link** copies the current URL.

## Population

Source: `loadRows` in `src/lib/server/wrapped.ts`.

- Years are UTC calendar years (`[1 Jan 00:00, next 1 Jan 00:00)`). These match UK local year boundaries, because the UK is on GMT in winter.
- Duration must be **greater than 900 seconds**. All lobby types and game modes count.
- Only **non-smurf** accounts count, and players in `hiddenFromAggregatePlayerIds` are excluded.
- These rules match the `/stats` defaults with the date range set to the year. Records use different defaults, so the numbers won't reconcile with them.

People are resolved through `accounts.owner`, so a person's main accounts are combined. Unlike record streaks, Wrapped streaks are per person and in start order, not per account.

## Calculations

Pure functions in `src/lib/wrapped.ts`, covered by `src/lib/wrapped.test.ts`.

- **Games** are distinct match IDs. **Appearances** are rows. **Hours** add up distinct match durations, so a stack's game counts once for the group. A personal total adds up that person's games.
- **Group win rate** uses match sides (`matchId:team`). A game with tracked players on both teams counts as one win and one loss.
- **Month, hour, weekday and busiest day** use `Europe/London` local time and count each game once.
- **Comparison with last year**: a finished year is compared with the whole previous year. The current year is compared with the same elapsed span of the previous year (`previousComparison: 'year-to-date'`). Deltas are hidden for the first year (2021) or when the previous year has no rows.
- **Stacks** are the exact set of tracked people on one side of a match, with a minimum of 5 games for the top-five list. **Duo of the year** is the best win rate among pairs with 20+ games together, with ties going to more games.
- **Personal**:
  - Top five heroes are by games.
  - **Best hero** is the highest win rate with 10+ games.
  - **Best partner** is the highest win rate with 10+ games together.
  - Best and worst game are the highest and lowest stored `impact`. Longest game is the longest duration.
  - Streaks must be at least 2 games long.
  - Activity rank is by games among people with games that year.
- **Personas** need 10+ games, and at most three are shown:
  - Night owl: at least 20% of games start 00:00–04:59.
  - Weekend warrior: at least 45% of games on Saturday or Sunday.
  - Hero loyalist: at least 20% of games on the top hero. Otherwise, Hero explorer: 40+ heroes, or heroes ≥ 50% of games.
  - Role specialist: at least 60% of games in the top position.
  - Lone wolf: at least 50% of games with no other tracked player. Otherwise, Stack regular: at most 10% of games solo.
- **Awards** are listed in `calculateAwards`. Rate awards (win rate, average impact) need 50+ games, and One-trick needs 30+. An award with no qualifier is left out. Game awards link to `/match/[id]`; player awards link to the profile. Ties go to more games, then username, or to the earlier match.

The thresholds are in `WRAPPED_THRESHOLDS`, and the UI reads its copy from them.

## Caching and failure modes

`getWrappedReport(year)` caches each year in process: 10 minutes for the current year and 6 hours for a finished year. Concurrent requests for a year share one build. Newly scraped games can therefore take up to 10 minutes to appear, and the cache resets on restart. A database failure fails the page load (SvelteKit error page), because there is no partial report. A year with no eligible rows renders an empty state. The payload holds every person's summary, which is fine at the group's size. If the number of tracked people grows a lot, move to loading per person.

## Presentation

Components are in `src/lib/components/wrapped`: `Chapter`, `HeadlineStat`, `MonthBars`, `HourStrip`, `HeroList`, `GameCard`, `AwardCard`, and the two view compositions.

- The page is a vertical scroll of numbered, bordered chapter panels with anchor navigation. It does not auto-advance like a "stories" format, so users keep control and keyboard access.
- Charts are CSS bars, each with a screen-reader-only data table.
- Amber marks highlighted awards and "of the year" picks. Green and red are used only for win/loss.
- Wrapped is the documented exception to the Data Scale Rule (see `DESIGN.md`).

## Verification

```bash
bun test src/lib/wrapped.test.ts
```

For UI changes, check the group and personal views, `?player` with an unknown ID, a year with no data, the current (year-to-date) year, and a phone-width layout. Live numbers need the configured database. You can reconcile a group total with `/stats` filtered to the same dates.
