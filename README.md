# Jellyfin Controller

Full controller support for Jellyfin's web app. Made for the Steam Controller first, and works with any standard controller (Xbox, PlayStation…).

## Buttons

| Button | Does |
|---|---|
| D-pad / left stick | Move the selection |
| A | Open / click |
| B | Back |
| X | More options for the selected item |
| Y | Search |
| LB / RB | Previous / next tab |
| LT / RT | Rewind 10 s / forward 30 s (in the player) |
| Start | Main menu |
| Select (View) | Home |
| Right stick / right trackpad | Scroll |

## Install (Jellyfin 12)

1. In Jellyfin, open **Dashboard → Plugins → Repositories** (or **Catalog → ⚙**) and add:
   - **Name:** `Jellyfin Controller`
   - **URL:** `https://raw.githubusercontent.com/Nagilordy/jellyfin-controller/main/manifest.json`
2. Go to **Catalog**, find **Controller Support**, and click **Install**.
3. Restart Jellyfin.
4. Open Jellyfin in your browser and press a button on your controller. A "Controller connected" message appears.

## Good to know

- **Steam Controller:** keep Steam running. Steam turns it into a standard controller that the browser can read.
- **Firefox installed as a Flatpak (Linux):** it can't see controllers until you run this once in a terminal, then restart Firefox:
  ```
  flatpak override --user --filesystem=/run/udev:ro org.mozilla.firefox
  ```
- **Typing** (search) still needs a keyboard. With Steam, press **Steam + X** for the on-screen keyboard.
- If you used this script through JavaScript Injector before, turn that script off after installing the plugin.
