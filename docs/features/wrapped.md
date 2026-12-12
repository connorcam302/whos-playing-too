# Wrapped (`/wrapped`)

An annual recap of the group's Dota year, plus a personal recap for each tracked person. It replaces the hand-entered approach of `/2024-shareholder-report`. Every number is computed from stored match rows, so any year can be generated, including the current year.

## Entry points

Wrapped is not in the site navigation. During December (UK time) the home page shows a temporary promo (`WrappedPromo.svelte`): `getWrappedPromoYear` in `src/lib/wrapped.ts` returns the current year only in December, and `src/routes/+page.server.ts` passes it as `wrappedPromoYear`, so the promo disappears on 1 January and comes back each December. It is a card in the site's style with the Wrapped highlight (a Match Green border and faint tint) that links to the group story and, as **Your Wrapped**, to `/wrapped/{year}?player=N` when a profile is selected (otherwise **See the recap**, to `/wrapped/{year}`). Its ✕ hides it for that year in the browser (`whos-playing:wrapped-promo-dismissed:{year}` in localStorage); it renders after mount so a dismissed promo never flashes in. Otherwise people reach Wrapped by direct link, search, shared story links or the **Play {year} Wrapped** buttons on a profile's Cards tab, which collects a player's hands from every year (see [Players](players.md#wrapped-card-collection)).

## Routes and URL state

**When a year opens.** A year's Wrapped becomes available on 1 December of that year, UK time (`getLatestWrappedYear` in `src/lib/wrapped.ts`). Before then the latest open year is the previous one: `/wrapped` redirects there, the year links stop at it, and every route for the unopened year (recap, stories, cards and summary images) returns 404 through `isValidWrappedYear`. During December the year shows as year to date; from January it is complete.

| Route                                  | Behavior                                                                               |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `/wrapped`                             | 307 redirect to the latest open year, keeping the query string                         |
| `/wrapped/[year]`                      | Group report for that year; 404 for non-four-digit years, before 2021 or not yet open  |
| `/wrapped/[year]?player=N`             | Opens the personal report for internal player ID `N`                                   |
| `/wrapped/[year]/[player]`             | Full-screen personal story; 404 for an invalid year or a player with no eligible games |
| `/wrapped/[year]/[player]/card.png`    | 1200×630 PNG share card used as the story's link preview; same 404 rules               |
| `/wrapped/[year]/[player]/summary.png` | 1080×1350 PNG summary card to download or share (`?download` to save); same 404 rules  |
| `/wrapped/[year]/group`                | Full-screen group story; 404 for an invalid year or a year with no eligible games      |
| `/wrapped/[year]/group/summary.png`    | 1080×1350 PNG group summary card, also the group story's link preview; same 404 rules  |

The Group/Personal switch and the player select update `?player` with `replaceState`. They do not reload, because the server already sends every person's personal summary. **Personal** preselects the current-player preference (`whos-playing:current-player`) when that person has games, otherwise the first player alphabetically. An unknown or ineligible `?player` shows an inline empty state. The year links keep the selected player. **Copy link** copies the current URL (an icon-only button on phones). The header shows the period, the year's games, players and hours, and a year row and chapter row that scroll sideways on narrow screens.

There are three ways into a personal story. The group view ends with a **Pick a card** chapter: a face-down card for every player, with the current player first and marked "You". The personal breakdown opens with a **Play {name}'s Wrapped** banner. The group view opens with a **Play your Wrapped** banner when the current-player preference has games that year. Closing the story (✕ or Escape) returns to `/wrapped/[year]?player=N`.

The group story opens from the **Play the group's Wrapped** banner at the top of the group view (shown when the year has games). Its static `group` segment takes precedence over `[player]`, and closing it returns to `/wrapped/[year]`.

## Population

Source: `loadRows` in `src/lib/server/wrapped.ts`.

- Years are UTC calendar years (`[1 Jan 00:00, next 1 Jan 00:00)`). These match UK local year boundaries, because the UK is on GMT in winter.
- Duration must be **greater than 900 seconds**. All lobby types and game modes count.
- **Every account counts, smurfs included**, and players in `hiddenFromAggregatePlayerIds` are excluded. This differs from the `/stats` default, which leaves smurfs out: `/stats` with smurfs included and the date range set to the year should match. Records use different defaults, so the numbers won't reconcile with them.

People are resolved through `accounts.owner`, so a person's main and smurf accounts are combined. If two of one person's accounts appear in the same match, only the first row counts (`dedupePlayerMatches`), so nobody is counted twice in a game. Unlike record streaks, Wrapped streaks are per person and in start order, not per account.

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

| Slide                  | Content                                                                                                                                                                                                                          |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intro                  | Name, year (marked "so far" while the year is in progress), games and hours, over a scrolling ticker of the player's 24 most played heroes, with the main hero's render                                                          |
| Where it began         | Tickets for the first and latest game (hero art, result, time, duration, position, KDA, impact, GPM, tracked teammates, match link), the gap between them, and the first-game hero render                                        |
| Time served            | Count-up of games, hours and days, activity rank, change on the previous year                                                                                                                                                    |
| Your season            | Busiest month, a day-by-day calendar heatmap (UK days) with each day's games and win–loss on hover or tap, biggest single day, best win-rate month (10+ games)                                                                   |
| Dota o'clock           | Favourite start hour, a 24-hour bar chart with each hour's games and win–loss on hover or tap, share of games after midnight, best win-rate hour (10+ games)                                                                     |
| Your main              | Most played hero: games, hours, win rate, average KDA, impact against the player's average, GPM, longest win run on it, games by month (win–loss on hover or tap), first pick, usual position, best game on it, next four heroes |
| Your hero pool         | Every hero as an icon; played heroes light up in first-play order; each hero's games, win–loss and first pick on hover or tap; the newest hero                                                                                   |
| Where you actually won | Best hero (10+ games), only if it differs from the main                                                                                                                                                                          |
| Your lane              | Top position, the games in each position, and the most played hero in the top position (with its render)                                                                                                                         |
| The scoreline          | Wins and losses, totals, win-rate change on the previous year                                                                                                                                                                    |
| How you stack up       | Rank and position for nine metrics against the ranking pool; hovering, focusing or tapping a row shows that metric's full leaderboard                                                                                            |
| Game of your year      | Highest-impact game as a ticket, its impact against the player's average, kills, deaths, assists, GPM and hero damage against their per-game averages, and the lowest-impact game                                                |
| Runs                   | Longest winning and losing streaks side by side, each with its heroes in order (KDA on hover or tap) and total KDA, and the whole year as a win/loss strip with both runs marked                                                 |
| Your people            | Most frequent partner: hours and win rate together, win rate without them, the player's most picked hero with them, first and latest game together; top five partners; lucky charm; games by stack size (solo to 5-stack)        |
| Your hand              | Three face-down cards to flip: the player type in the middle and two side cards; only the middle (main type) card can be foil, and only for a standout (at most five players a year)                                                                                                                         |
| Share it               | The summary card image with Share (where the browser can share files), Download and Copy link                                                                                                                                    |
| That's a wrap          | Summary card, the top three heroes' renders, Copy link, Replay, Full breakdown, Group Wrapped                                                                                                                                    |

**Navigation.**

- Tap the left third of the screen to go back, and anywhere else to go forward. Links and buttons keep their own actions.
- Swipe horizontally, use the arrow keys or Page Up/Down, Space, or Home/End. Escape closes the story.
- There is no auto-advance.
- A segmented progress bar, the current slide number and previous/next buttons are always visible.
- A polite live region announces each slide's label.
- Slides scroll vertically when the content is taller than the screen.
- Charts with detail on hover use `HoverTip.svelte`: hovering, focusing or tapping a marked cell shows a tooltip, kept inside the chart and flipped below the cell near the top of the screen. Taps inside these charts do not advance the story. Hour bars, month bars, ranking rows and streak heroes are buttons, so the details are also reachable by keyboard; the calendar and hero pool are hover and tap only.
- Animations (reveals, count-ups, the card flip, sparks, the hero ticker, foil tilt and animated hero renders) are turned off under `prefers-reduced-motion`.

**Slide URLs.** Each slide has its own URL: `?slide=<id>` (for example `?slide=card`), and the first slide uses the bare story URL. The parameter follows the current slide with `replaceState`, so a reload keeps the place without adding history entries, and Escape or ✕ still leaves the story. An unknown or skipped slide ID opens the first slide. Slide IDs are `intro`, `first-game`, `volume`, `calendar`, `clock`, `main`, `pool`, `best-hero`, `role`, `record`, `rankings`, `best-game`, `streaks`, `people`, `card`, `share` and `outro`. **Copy link** on the last slide copies the story's start URL, without `slide`.

**Ranking pool.** People with at least `STORY_POOL_GAMES` (10) games that year. Each ranking is `1 + the number of pool members with a strictly higher value`. Its percentile is the share of the pool below the player, with ties counted as half. A player under the threshold has no rankings and is a **Cameo**. Rankings with no data (GPM or hero damage that is always null or zero) are left out.

**Player types.**

- There are 16 types, each scored from 0 to 1 from the player's percentiles in the pool and their shares of positions, times of day, solo games and top hero. See `archetypes` in `wrapped-story.ts`.
- Position types (Farmer, Mid Menace, Frontliner, Playmaker, Guardian Angel) need at least 35% of games in that position.
- Assignment is greedy across the whole group. The strongest (player, type) pairs at or above 0.5 are claimed first, so most people get a type nobody else has. A player whose types have all been taken keeps their own best type. A player with no score at or above 0.5 becomes **The All-Rounder**.
- Each type shows a tagline and one line of evidence built from the player's numbers, plus a headline stat (`stat`: a value and short label, such as "9.7 Kills/game" or "36% After 12am"). The card shows the stat beside the type name, like a trading card's HP, and a set line along its foot reading "Wrapped {year}".

**The hand.** Every player is dealt `STORY_HAND_SIZE` (3) cards in `cards`, with no type repeated. The first is their assigned type (`archetype`). The two side cards are the player's next-highest types scoring at least `STORY_SIDE_CARD_THRESHOLD` (0.4). Unlike the main type, side cards may also be held by other players. A Cameo has no percentiles, so only types scored from their own games (One-Trick, Night Shift, Lone Wolf) can be side cards. Stand-ins complete a hand that is still short, in order: The All-Rounder, The Regular (months played) and The {Hero} Loyalist (games on the main hero).

On the slide the main card sits raised in the middle, between the two side cards. Tapping a card flips it and shows its type, tagline and evidence below; tapping a face-up card shows its details again. Each card shows a different top-three hero's animated render, except One-Trick and Loyalist cards, which show the main hero (`getCardHeroes`, also used by the profile card collection). Renders mount only once a card is face up. Cards are sized in container units, so all three fit side by side on a phone.

**Hero pool and calendar.** `heroPool` lists each distinct hero with games, wins and the first-played date, in first-play order. `daily` and `dailyWins` hold games and wins per Europe/London day, index 0 being 1 January; `hourlyWins` holds wins per UK start hour, matching `summary.hourly`.

**Game details.** `firstGame`, `lastGame` and `bestGame` (the report's highest-impact game) add GPM, hero damage and `with`: the other tracked players on the same side of that match. `with` comes from `sideRows`, every tracked account in the year's matches longer than 15 minutes, including smurf accounts and players hidden from group stats, so a game's teammates match its match page. A game with nobody in `with` shows "No tracked teammates": untracked friends may still have been in the party. `mainHero` holds averages, monthly games and wins, first pick, usual position, longest win run and best game on the most played hero. `form.results` is every game in order as `W` or `L`, with the index where the report's longest winning and losing streaks start; `winStreakGames` and `lossStreakGames` list those streaks' games. `stackSizes` counts games by the number of tracked players on the side (solo to five), from the same complete `sideRows`. `partner` compares the top partner, using only the eligible rows like the report's partner figures: win rate in games without them, the player's most picked hero with them, first and latest game together, and the best game together.

**Leaderboards.** `leaderboards` holds, for each ranking metric, every player in the ranking pool with their formatted value and rank, best first. It is the same for every story in a year and empty for a Cameo. The heatmap uses Monday-first weeks and shows "Played on X of Y days", where Y counts only the days elapsed so far in the current year.

**Foil cards.** Foils are rare (`awardFoils` in `src/lib/wrapped-story.ts`, which sets `foil` on the year's cards). Only a main type can be foil; side cards never are. The main type must be a standout: its score at least `FOIL_FIT` (0.98) of the type's `peak`, the highest score that type can reach. For types ranked against the group ("more than X% of the group") that means being #1 in the group at the stat; for role and solo types it means fitting the type completely (for example 60%+ of games in the role and near the top on its stat, or 30%+ of games after midnight for The Night Shift). Stand-in types (The Cameo, The All-Rounder, The Regular, The Loyalist) have no peak and never foil. Each type foils for at most one player, and at most `FOILS_PER_YEAR` (5) foils are given a year. Foils are spread around: players with fewer foils in earlier Wrapped years go first, then the strongest fits, then more games, then the lower player ID. Without that, the busiest players took every foil, because several players a year fit their type completely. So most players have no foil in a given year, some years may have fewer than five, and a year's foils depend on the years before it: `buildBundle` in `src/lib/server/wrapped.ts` gets the earlier years' counts (`foilsThrough`) from the previous year's bundle, which builds or reuses the years before it, and passes them to `buildWrappedStories` as `pastFoils`. A new year never changes an earlier year's foils. A foil card is styled like a real holo trading card: the face turns brushed silver, with dark text, the hero art in an inset frame, rainbow holographic bands (multiplied over the silver so they tint it rather than wash it out), a fine sparkle and a soft glare. The bands, sparkle, glare and silver highlight follow the pointer (or device tilt on phones), and the face-up card leans up to 8° toward the pointer. Reduced motion turns the lean off. Every card back is identical, foil or not, and a card's face (type, art and foil finish) is only rendered once it is flipped, so nothing about a card shows while it is face down. The badge reads "Your type · 1 of 1 foil", the foot of the card adds "★ 1/1", and the text under a selected foil card says it is the only one in the group that year. The group story's Roll call gives players holding a foil a pastel edge and a Foil chip next to their type.

**Celebrations.** A spark burst plays on Time served when the player is the most active, on How you stack up when they are #1 at anything, on Runs for a winning streak of 5+, and as each card flips (the most for a foil card).

**Comparison with last year.** The story's `previous` is the same player's games, win rate and average impact over the same span used by the group comparison: the whole previous year, or the same elapsed span for the current year.

## Group story

Calculations: `buildWrappedGroupStory` in `src/lib/wrapped-group-story.ts`, tested by `src/lib/wrapped-group-story.test.ts`. It uses the same eligible rows as the report, plus the unfiltered side rows (see `loadSideRows`) for the best game's teammates. It returns `null` for a year with no rows. Presentation: `GroupStory.svelte` in `src/lib/components/wrapped/story`, which reuses the personal story's deck, `?slide=` URLs, hover tooltips and celebrations.

Slides, in order (a slide with no data is skipped): Intro, By the numbers, Where it began (first and latest game), Our season (calendar), Dota night (weekdays and start hours), The roster, Our heroes, Weapon and curse, Positions, Better together? (stacks), Civil war, Game of the year, The awards (face-down cards; **Reveal all** flips them), Roll call (a hand of cards, below), Share it and That's a wrap.

**Roll call hand.** `RosterHand.svelte` deals every roster player's main type card (`roster[].card`, the same `PlayerCard` as their personal hand) face up into a fan, like a hand of cards held below the frame. It deals out from a stacked deck when the slide opens, and starts on the viewer's own card when a profile is selected, otherwise in the middle. The selected card is lifted, full colour and animated; the rest are dimmed stills, with up to five shown each side. Clicking a card, the previous and next buttons, the arrow keys (while a card has focus; they don't change slide) or a swipe across the hand (which doesn't change slide either) move through it. Below the hand are the position, the player's evidence line and a button to play their Wrapped. A selected foil card sets off sparks. Cards are sized from the viewport width and height (`--card-w`) so the hand and its controls fit on one screen.

Metric definitions:

- **Games and sides.** Games are distinct matches. Wins, losses and win rates count sides (`matchId` + team), so a match with tracked players on both teams counts one win and one loss. This applies to the calendar, weekday and hour tooltips, heroes, positions and stack sizes.
- **Sums.** Kills, deaths, assists and hero damage add up every eligible appearance. **Gold earned** is an estimate: GPM × duration ÷ 60 for appearances with stored GPM.
- **Calendar.** Days are UK calendar days. **Active days** have at least one game; the **day run** is the longest run of consecutive active days; the **busiest day** has the most games.
- **Roster.** Every eligible player by games, with win rate, hours, average impact, player type, whether that type is foil (`foil`), their main type card (`card`) and most-played hero.
- **Weapon and curse.** The best and worst win rates among heroes the group picked at least `GROUP_HERO_GAMES` (20) times. With no hero at that threshold the slide is skipped.
- **Positions.** Picks and win rate per position, and the player who played each most.
- **Stacks.** Win rate by the number of tracked players on a side (solo to five), the most-played lineups of two or more, and the best duo from the report.
- **Civil war.** Matches with tracked players on both teams, a win/loss table per player (top six shown) and the latest such match.
- **Game of the year.** The highest-impact appearance, with its teammates, plus the fastest win and the longest game.

## Hero art

Asset URLs are derived from the hero image slug in `src/lib/hero-assets.ts` (Valve's CDN: crops, icons and renders).

- **Animated renders.** The hero's transparent animated render appears on Intro (main hero), Where it began, Your main, Where you actually won, Your lane (top position hero), Game of your year, each face-up card in Your hand, and That's a wrap (the top three heroes). `HeroRender.svelte` shows the static PNG poster first and fades the video in once it plays: HEVC `.mov` for Safari, VP9 `.webm` for everyone else. Video is skipped under reduced motion or the Save-Data hint, or when `animate` is false (`PlayerCard`'s `still`, used for the cards not in focus in the Roll call hand), and the art hides if the poster fails. The next slide's posters are preloaded.
- **Hero colours.** Hero slides take their accent colour from `src/lib/data/heroColours.ts`, falling back to the slide's default. Valve's CDN does not send CORS headers for this site, so colours cannot be read from images in the browser. Instead `bun run build-hero-colours` (`src/scripts/buildHeroColours.ts`) downloads every hero crop, takes the dominant saturated hue and writes the file. It is a heuristic: skin tones sometimes win over a hero's theme colour. Rerun it when heroes are added.

## Share images

There are three images, all from `src/lib/server/wrapped-card.ts`.

**Summary card.** `summary.png/+server.ts` renders a 1080×1350 (4:5) PNG with `renderWrappedSummary`: the player, type and tagline, games, hours, win rate and impact, the top five heroes with crops, games and win rates, top position, best win run, most frequent partner, the side cards, and the site address. The address comes from `BASE_URL` (falling back to the request origin), without its scheme. `?download` adds a `Content-Disposition: attachment` header named `wrapped-{year}-{player}.png`. The Share it slide loads it with `?v={dataThrough}` so new games bust browser caches. **Share card** fetches the PNG and passes it to the Web Share API; it appears only where `navigator.canShare` accepts an image file, otherwise **Download** is the main action.

**Group summary card.** `group/summary.png/+server.ts` renders a 1080×1350 PNG with `renderWrappedGroupSummary`: the first eight roster avatars, games, hours, win rate, kills, heroes played and active days, the five most-picked heroes with crops, the best duo, the civil-war leader (or the busiest day when there were none), the first three awards and the site address. `?download` names it `wrapped-{year}-group.png`. The group story's Share it slide and its Open Graph tags use it; its accent comes from the most-picked hero.

**Link preview card.** `card.png/+server.ts` renders a 1200×630 PNG with `renderWrappedCard` (`src/lib/server/wrapped-card.ts`): the hero crop, player type, avatar, a "1 of 1 foil · {type}" badge when the player's type is foil, and four stats, in Satori (to SVG) then sharp (to PNG). Poppins SemiBold and Black are bundled in `src/lib/server/fonts` under the SIL Open Font License (`OFL.txt`) and read with `read()` from `$app/server`. Images are fetched with a 4-second timeout and left out on failure.

The story page sets Open Graph and Twitter `summary_large_image` tags pointing at the card, so a pasted story link shows the card in Discord and similar apps. Previews need absolute URLs: the page builds them from `BASE_URL` (trailing slashes removed) and falls back to the request origin. Set `BASE_URL` to the public site address in production, or the preview may point at an internal host.

Rendered PNGs of both kinds share an in-process LRU of 100 entries keyed by image type, year, player (none for the group card) and the data's last game (and the site address for the summary), and served with `Cache-Control: public, max-age=86400` for finished years and `max-age=600` for the current year.

## Caching and failure modes

`getWrappedReport(year)`, `getWrappedStory(year, playerId)` and `getWrappedGroupStory(year)` share one cached bundle per year (the report, every story, the group story and the running foil counts). Building a year also builds or reuses every earlier year, for foils, so the first request after a restart builds the years from 2021 in order. It is cached in process: 10 minutes for the current year and 6 hours for a finished year. Concurrent requests for a year share one build. Newly scraped games can therefore take up to 10 minutes to appear, and the cache resets on restart. A database failure fails the page load (SvelteKit error page), because there is no partial report. A year with no eligible rows renders an empty state. The payload holds every person's summary, which is fine at the group's size. If the number of tracked people grows a lot, move to loading per person.

## Presentation

Components are in `src/lib/components/wrapped`: `Chapter`, `StoryBanner` (the highlighted Play banners: avatars, title, description and a Play button), `HeadlineStat`, `MonthBars`, `HourStrip`, `HeroList`, `GameCard`, `AwardCard`, `CardDeck`, and the two view compositions. Story components (`StoryDeck`, `StorySlide`, `PlayerCard`, `HeroRender`, `HeroTicker`, `HeroMosaic`, `YearHeatmap`, `Sparks`, `CountUp`, plus `GroupStory`, `SideCard`, `AwardFlip` and `RosterHand` for the group story) are in `story/`. `CountUp` takes an optional `format` (the group story uses compact numbers such as 51.1m).

- The page is a vertical scroll of numbered, bordered chapter panels with anchor navigation. It does not auto-advance like a "stories" format, so users keep control and keyboard access.
- Charts are CSS bars, each with a screen-reader-only data table.
- The recap page uses the site's own card, heading and button styles (`rounded-md` cards, `text-base` section titles, primary buttons). One highlight, a Match Green (`primary`) border with a faint tint, marks the Play banners, highlighted awards, "of the year" picks and the home-page promo; the busiest month, peak hours and top position use `bg-primary`. Win/loss stays on the semantic green and red. The year links keep the sky active-navigation style.
- Wrapped is the documented exception to the Data Scale Rule (see `DESIGN.md`).
- The story uses its own presentation style: a near-black canvas, one accent glow per slide (hero-coloured on hero slides), Poppins 600–900 loaded only on story pages, oversized uppercase headlines, hero art as a blurred backdrop and animated hero renders.
- The deck cards on the recap page use a faint zinc crosshatch, with the current player's card outlined in primary. The story's own player-card back keeps the purple crosshatch.
- Green and red stay limited to win/loss.

## Verification

```bash
bun test src/lib/wrapped.test.ts src/lib/wrapped-story.test.ts src/lib/wrapped-group-story.test.ts
```

For UI changes, check the group and personal views; the story with keyboard, tap, swipe and reduced motion; a short phone screen (360×640) for slide scrolling; Safari and Chrome for the animated renders; `/wrapped/[year]/[player]/card.png`, `summary.png` and `/wrapped/[year]/group/summary.png` for the share images; every slide of `/wrapped/[year]/group`; hover and tap tooltips on the calendar, hours, hero pool, rankings and streaks; `?player` with an unknown ID, a year with no data, the current (year-to-date) year, and a phone-width layout. Live numbers need the configured database. You can reconcile a group total with `/stats` filtered to the same dates.
