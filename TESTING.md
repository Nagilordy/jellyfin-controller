# Testing

Jellyfin Controller can't be tested automatically: it needs a real Jellyfin, a browser and a
controller. This is the checklist to go through by hand before a release, and the record of what
works and what doesn't yet.

**Status:** ✅ works · ⚠️ partly works · ❌ broken · ❔ not tested yet

**Last run:** 2026-12-19 · Jellyfin 12.4.0 · Firefox 162 (Linux) · Steam Controller through Steam

## Setup

Before testing, check that:

- Jellyfin is opened over HTTPS, or the browser treats its address as secure.
  For Firefox, set `dom.securecontext.allowlist` in `about:config` to the server's address.
- The script is loaded: through JavaScript Injector, or with `dev/devserver.py` while developing.
- You've clicked the page once, then pressed a button: browsers only report a controller after a press.

## Loading

| # | Test | Steps | Expected | Status |
|---|------|-------|----------|--------|
| L1 | Script loads | Open Jellyfin, open the console (F12) | `[controller] loaded` in the console | ✅ |
| L2 | Controller found | Press any button | "🎮 Controller connected" at the bottom | ✅ |
| L3 | Plain http:// warning | Open Jellyfin over plain `http://` without the browser setting | A message saying HTTPS is needed | ❔ |
| L4 | Loaded from a GitHub raw link | Point JavaScript Injector at `raw.githubusercontent.com/...` | ❌ by design: GitHub serves it as text and the browser refuses it. Paste the code instead | ❌ |

## Moving around

| # | Test | Steps | Expected | Status |
|---|------|-------|----------|--------|
| M1 | Home rows | D-pad left / right along a home row | One poster per press, nothing skipped | ✅ |
| M2 | Between rows | D-pad up / down on Home | Next row, poster closest to where you were | ⚠️ |
| M3 | Library grid | Shows or Movies tab, move in all 4 directions | Moves one poster at a time, page scrolls with it | ✅ |
| M4 | Row end | Right on the last poster of a row | Selection stays put | ❔ |
| M5 | Row scrolling | Move along a row with ‹ › arrows | The row scrolls; the page never slides sideways | ✅ |
| M6 | Season / episode rows | On a show's page, left to the first season or episode | Reaches the first one without dropping to the cast | ⚠️ |
| M7 | Up past scrolled content | On a show's page, from the episodes press Up repeatedly | Episodes → seasons → Play button → top bar | ❔ |
| M8 | Back down from the top bar | Go up into the top bar, then press Down | Back to what was selected before | ❔ |
| M9 | A–Z bar | In a library, move right past the last poster | Never lands on the A–Z letters | ❔ |
| M10 | Title page | Move around a show or movie page | Never lands on the cover, genres, studios or other text | ⚠️ |
| M11 | Holding a direction | Hold the D-pad | Repeats smoothly after a short pause | ❔ |
| M12 | Mouse takes over | Move the mouse | The white outline disappears | ❔ |

## Buttons

| # | Test | Steps | Expected | Status |
|---|------|-------|----------|--------|
| B1 | Open a show or movie | A on a poster in a library | Its page opens | ⚠️ |
| B2 | Play an episode tile | A on an episode tile | The episode plays (resumes) | ❔ |
| B3 | Play an episode line | On a season's page, A on an episode line | The episode plays (resumes) | ⚠️ |
| B4 | Back | B on any page | Previous page; on Home nothing happens | ❔ |
| B5 | Back out of a text box | Click into search, press B | Leaves the text box, stays on the page | ❔ |
| B6 | Options | X on a poster or episode line | Its ⋮ menu opens | ❔ |
| B7 | Search | Y | Search opens | ❔ |
| B8 | Tabs | LB / RB on a library page | Previous / next tab | ❔ |
| B9 | Main menu | Start | The side menu opens; B closes it | ❔ |
| B10 | Home | Select (View) | Home | ❔ |
| B11 | Scroll | Right stick (right trackpad) up / down / sideways | Page scrolls; sideways scrolls the row | ❔ |
| B12 | Dialogs | Open a ⋮ menu, move around | Selection stays inside the menu | ❔ |

## Video player

| # | Test | Steps | Expected | Status |
|---|------|-------|----------|--------|
| P1 | Controls appear | Start a video, press the D-pad | Player controls show, pause button selected | ✅ |
| P2 | Controls stay | Keep moving between player buttons | Controls stay visible while you use them | ✅ |
| P3 | Player buttons | A on pause, subtitles, audio | Each one works | ✅ |
| P4 | Pause with nothing selected | A right after the controls hid | Pauses / plays | ❔ |
| P5 | Rewind / forward | LT / RT | −10 s / +30 s | ❔ |
| P6 | Controls hide | Stop pressing for 3 s | Controls hide, come back on the next press | ✅ |
| P7 | Leave the player | B | Back to the previous page | ❔ |

## Other setups

| # | Test | Expected | Status |
|---|------|----------|--------|
| S1 | Chrome / Edge | Same as Firefox | ❔ |
| S2 | Xbox controller | Buttons do what the list above says | ❔ |
| S3 | PlayStation controller | A = ✕, B = ○, X = □, Y = △ | ❔ |
| S4 | Steam Deck | Same as the Steam Controller | ❔ |
| S5 | Jellyfin's TV layout | No double moves | ❔ |
| S6 | Jellyfin's own "Enable Gamepad" setting on | No double presses | ❔ |
| S7 | Jellyfin Desktop app | Works, no double presses (it may have its own controller support) | ❔ |

## Known gaps

These aren't bugs yet: they're things the script doesn't do.

- **Typing needs a keyboard.** Search has no on-screen keyboard yet.
- **The small buttons on an episode line** (ⓘ, ✓, ♥, ⋮) can't be selected one by one. X opens the ⋮ menu instead.
- **No way to leave a row sideways.** From the last poster, Right does nothing; use Up or Down.
- **No button legend** on screen yet.
- **Plain `http://` addresses** need HTTPS or a browser setting. That's a browser rule the script can't change.

## Reporting a problem

Say which test number fails, what you pressed and what happened instead. A screenshot or a short
video helps a lot.
