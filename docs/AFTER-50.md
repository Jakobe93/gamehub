# After 50 games

Planned on 2026-12-18 with Jakobe, to start once the game count reaches 50. Nothing here is built
yet, and nothing here is a design decision until he approves a mockup.

## 1. A launcher-style hub

The current UI stays; it gets a launcher layout like the older Epic Games launcher, in the NXT
style Serverboard uses (nxt-md `THEME.md`, `ui/`, the tool set).

- Sidebar: Store, Library, Friends; the profile and the chip wallet at the top right.
- Search across every game (Ctrl+K on a computer).
- A page per game: art, rules, player counts, variants, your stats.
- Library: the games you have added or played; Store: browse and discover (featured,
  categories, new).
- Mockup first (renders for Jakobe's OK), then build.

## 2. Real accounts

Coworkers want balances that last ("keep track of their blackjack balance... they're not able to
rebuy"): Game Night as a game room with its own currency.

- Sign in (Google or email) on a free backend (Supabase planned). Jakobe makes the account;
  Claude cannot.
- A profile, a chip balance that carries over, unlocks, stats, friends.
- Chips that matter cannot be decided only on the host's device: casino payouts and balance
  changes are checked on the server, or a host could award themselves chips.

## 3. The Store's unlockables

Cosmetics earned with chips won in play. No real money, nothing that changes a game's odds.

- Cues and tables (pool), card backs, cribbage boards, chip sets, and more.
- The coworker requests already in the game are first in line as unlockables: the Unicorn Dream
  and Penguin Pal cribbage boards and the Pink Glam card back.

## 4. Download it

- Windows: installed from Edge or Chrome as an app (its own window, Start menu, works offline).
  Not Tauri: Jakobe finds Serverboard's load slow and wants to stay away from it. Offer a classic
  .exe installer only if he asks.
- Android: an APK of the same app (Trusted Web Activity), Chrome's full speed.

## 5. Phone pass

Screenshot all 50 games at phone size and fix what is cramped.
