# Benchmark — what to steal, what to skip

Short and honest. Savepoint is a local-first diary of endings with
clips; every idea below is judged against that, not against "more
features". Written 2026-12-26.

## Letterboxd

- **Steal:** the four favorites pinned on the profile (identity in
  four covers, zero explanation needed); diary entries as dated
  events, so a rewatch is a new entry with a replay flag instead of
  overwriting history; lists as a personal shelf language ("souls-
  likes I finished"); a Year in Review computed from the diary you
  already kept.
- **Skip:** half-star granularity fights (we have 0–10 + 11, keep
  it), public-by-default profiles, follower counts as the point,
  stats behind a paywall. Our stats are free and local because the
  data never leaves the PC.

## Backloggd

- **Steal:** honest statuses. Playing / Backlog / Completed /
  Abandoned are real states; today Savepoint only knows "want" and
  "finished", so a game being played now and a game dropped in
  anger have nowhere to live. Also: one log per playthrough, hours
  on the log.
- **Skip:** status taxonomy sprawl (Played vs Completed vs Retired
  vs Shelved vs Mastered is five ways to say "done"), public-by-
  default everything, web-only logging. The ending moment is ours:
  we are on the PC when it happens.

## HowLongToBeat

- **Steal:** time as planning data. A manual "hours played" field
  on the entry, and totals in stats. Their three tiers (Main Story /
  Main + Extras / Completionist) are the right mental model for
  "how long is this, really".
- **Skip:** pretending we know times we don't. No HLTB API scrape,
  no invented estimates. If a number is in Savepoint, the user
  typed it or the diary computed it. Crowdsourced times can come
  later only with a legitimate data source.

## Medal

- **Steal:** the clip is the artifact; one hotkey, trim fast, share
  in one motion. Already our core. Their lesson is friction:
  every extra click between the ending and the saved clip loses
  endings.
- **Skip:** feed-first design, clip virality metrics, account-
  required capture. Our diary works with no account, forever.

## PlayStation / Xbox trophies

- **Steal:** the ceremony. A trophy pop says "that counted". Our
  score-card burn and the save celebration are that moment; the
  Top 4 shelf is the trophy cabinet.
- **Skip:** rarity percentages, grind checklists, completion
  percentage as homework. Finishing is the achievement; 100% is
  optional and personal.

## Goodreads

- **Steal:** shelves. Want to Read / Currently Reading / Read is
  the simplest status model that ever worked, and custom shelves
  carry the rest. That is exactly our Shelf tab shape.
- **Skip:** star-rating inflation, reading challenges with guilt
  mechanics, review spam. No streaks, no yearly goal nagging.

## Strava

- **Steal:** kudos. One tap, no comment obligation, no downvote.
  The lightest possible "I saw your ending and it ruled". Fits the
  friends feed without turning it into a comments section that
  needs moderation.
- **Skip:** leaderboards, segments, public-by-default activity,
  subscription walls around your own data.

## Spotify Wrapped

- **Steal:** the shareable year card. One image, your numbers,
  designed to be posted. Computed locally from the diary; sharing
  is the user saving a PNG, not us uploading anything.
- **Skip:** personality-type horoscopes, forced December timing
  (our year card works any day), listening-data surveillance as
  the price of the recap.

## Steam

- **Steal:** the library as ground truth (installed = real), cover
  art as the interface, playtime as a first-class number, wishlist
  as intent. We already build on all four.
- **Skip:** storefront gravity. Discover exists to log games, not
  to sell them; no prices, no sale countdowns, no review-score
  sorting of your own taste.

## What this round implemented

Shelf statuses (Want / Playing / Abandoned) on the existing
wishlist store, Top 4 favorites, replay flag, manual hours,
custom lists as entry labels with diary filters, diary stats +
year-in-review card (PNG via canvas), and kudos on community posts
(new Supabase migration; inert until configured). Deferred, with
reasons, in docs/TODO.md: comments (moderation cost), HLTB times
(no legitimate source yet), trophy/achievement import (platform
APIs + scope), ranked lists (ordering UI), public profiles.
