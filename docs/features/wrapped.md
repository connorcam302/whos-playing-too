# Wrapped (`/wrapped`)

An annual recap of the group's Dota year, plus a personal recap for each tracked person. It replaces the hand-entered approach of `/2024-shareholder-report`. Every number is computed from stored match rows, so any year can be generated, including the current year.

## Routes and URL state

| Route                      | Behavior                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------- |
| `/wrapped`                 | 307 redirect to the current UTC year, keeping the query string                         |
| `/wrapped/[year]`          | Group report for that year; 404 for non-four-digit years, before 2021 or in the future |
| `/wrapped/[year]?player=N` | Opens the personal report for internal player ID `N`                                   |
| `/wrapped/[year]/[player]` | Full-screen personal story; 404 for an invalid year or a player with no eligible games |

The Group/Personal switch and the player select update `?player` with `replaceState`. They do not reload, because the server already sends every person's personal summary. **Personal** preselects the current-player preference (`whos-playing:current-player`) when that person has games, otherwise the first player alphabetically. An unknown or ineligible `?player` shows an inline empty state. The year links keep the selected player. **Copy link** copies the current URL.

There are three ways into a personal story. The group view ends with a **Pick a card** chapter: a face-down card for every player, with the current player first and marked "You". The personal breakdown opens with a **Play {name}'s Wrapped** banner. The header shows **Play your Wrapped** when the current-player preference has games that year. Closing the story (✕ or Escape) returns to `/wrapped/[year]?player=N`.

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

## Personal story

Calculations: `buildWrappedStories` in `src/lib/wrapped-story.ts`, tested by `src/lib/wrapped-story.test.ts`. Presentation: `src/lib/components/wrapped/story`.

The story is a deck of full-screen slides in a fixed overlay above the site navigation. Slides are skipped when their data is missing:

| Slide                  | Content                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Intro                  | Name, year (marked "so far" while the year is in progress), games and hours        |
| Where it began         | First game of the year (hero, position, result, KDA) and the most recent game      |
| Time served            | Count-up of games, hours and days, activity rank, change on the previous year      |
| Your season            | Busiest month with month bars, biggest single day, best win-rate month (10+ games) |
| Dota o'clock           | Favourite start hour, hour strip, share of games after midnight                    |
| Your main              | Most played hero, games, hours on it, win rate, next four heroes                   |
| Where you actually won | Best hero (10+ games), only if it differs from the main                            |
| Your lane              | Top position and the games in each position                                        |
| The scoreline          | Wins and losses, totals, win-rate change on the previous year                      |
| How you stack up       | Rank and position for nine metrics against the ranking pool                        |
| Game of your year      | Highest-impact game with a match link, and the lowest-impact game                  |
| Runs                   | Longest winning and losing streaks                                                 |
| Your people            | Most frequent partner, hours together, other partners, lucky charm, solo share     |
| Player card            | Face-down card that flips to reveal the player type                                |
| That's a wrap          | Summary card, Copy link, Replay, Full breakdown, Group Wrapped                     |

**Navigation.**

- Tap the left third of the screen to go back, and anywhere else to go forward. Links and buttons keep their own actions.
- Swipe horizontally, use the arrow keys or Page Up/Down, Space, or Home/End. Escape closes the story.
- There is no auto-advance.
- A segmented progress bar, the current slide number and previous/next buttons are always visible.
- A polite live region announces each slide's label.
- Slides scroll vertically when the content is taller than the screen.
- Animations (reveals, count-ups, the card flip) are turned off under `prefers-reduced-motion`.

The slide index is not kept in the URL.

**Ranking pool.** People with at least `STORY_POOL_GAMES` (10) games that year. Each ranking is `1 + the number of pool members with a strictly higher value`. Its percentile is the share of the pool below the player, with ties counted as half. A player under the threshold has no rankings and is a **Cameo**. Rankings with no data (GPM or hero damage that is always null or zero) are left out.

**Player types.**

- There are 16 types, each scored from 0 to 1 from the player's percentiles in the pool and their shares of positions, times of day, solo games and top hero. See `archetypes` in `wrapped-story.ts`.
- Position types (Farmer, Mid Menace, Frontliner, Playmaker, Guardian Angel) need at least 35% of games in that position.
- Assignment is greedy across the whole group. The strongest (player, type) pairs at or above 0.5 are claimed first, so most people get a type nobody else has. A player whose types have all been taken keeps their own best type. A player with no score at or above 0.5 becomes **The All-Rounder**.
- Each type shows a tagline and one line of evidence built from the player's numbers.

**Comparison with last year.** The story's `previous` is the same player's games, win rate and average impact over the same span used by the group comparison: the whole previous year, or the same elapsed span for the current year.

## Caching and failure modes

`getWrappedReport(year)` and `getWrappedStory(year, playerId)` share one cached bundle per year (the report plus every story). It is cached in process: 10 minutes for the current year and 6 hours for a finished year. Concurrent requests for a year share one build. Newly scraped games can therefore take up to 10 minutes to appear, and the cache resets on restart. A database failure fails the page load (SvelteKit error page), because there is no partial report. A year with no eligible rows renders an empty state. The payload holds every person's summary, which is fine at the group's size. If the number of tracked people grows a lot, move to loading per person.

## Presentation

Components are in `src/lib/components/wrapped`: `Chapter`, `HeadlineStat`, `MonthBars`, `HourStrip`, `HeroList`, `GameCard`, `AwardCard`, and the two view compositions.

- The page is a vertical scroll of numbered, bordered chapter panels with anchor navigation. It does not auto-advance like a "stories" format, so users keep control and keyboard access.
- Charts are CSS bars, each with a screen-reader-only data table.
- Amber marks highlighted awards and "of the year" picks. Green and red are used only for win/loss.
- Wrapped is the documented exception to the Data Scale Rule (see `DESIGN.md`).
- The story uses its own presentation style: a near-black canvas, one accent glow per slide, Poppins 600–900 loaded only on story pages, oversized uppercase headlines, and hero art as a blurred backdrop.
- The player-card back and the deck cards use a purple crosshatch.
- Green and red stay limited to win/loss.

## Verification

```bash
bun test src/lib/wrapped.test.ts src/lib/wrapped-story.test.ts
```

For UI changes, check the group and personal views; the story with keyboard, tap, swipe and reduced motion; a short phone screen (360×640) for slide scrolling; `?player` with an unknown ID, a year with no data, the current (year-to-date) year, and a phone-width layout. Live numbers need the configured database. You can reconcile a group total with `/stats` filtered to the same dates.
