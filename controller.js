/*
  Jellyfin Controller
  Full controller support for Jellyfin's web app, made for the Steam Controller first.

  With Steam running, Steam turns the Steam Controller into a standard controller
  that the browser can read. This script reads it about 60 times a second and turns
  each button into an action in Jellyfin.

  Loaded through the JavaScript Injector plugin.

  Buttons:
    D-pad / left stick   move the selection
    A                    open / click
    B                    back
    X                    more options for the selected item
    Y                    search
    LB / RB              previous / next tab
    LT / RT              rewind 10 s / forward 30 s (in the player)
    Start                main menu
    Select (View)        home
    Right stick / pad    scroll
*/

(function () {
  // Never run twice on the same page (Jellyfin doesn't reload between screens).
  if (window.__jellyfinController) return;
  window.__jellyfinController = true;

  // ---------------------------------------------------------------------------
  // 1. Settings: change these to taste
  // ---------------------------------------------------------------------------

  const SWAP_XY = false;        // true if X and Y come out the wrong way round
  const STICK_DEADZONE = 0.5;   // how far a stick must move before it counts (0 to 1)
  const FIRST_REPEAT = 380;     // ms a direction is held before it starts repeating
  const REPEAT_EVERY = 110;     // ms between repeats after that
  const SCROLL_SPEED = 22;      // pixels per frame at full right-stick tilt
  const REWIND_SECONDS = 10;
  const FORWARD_SECONDS = 30;

  // ---------------------------------------------------------------------------
  // 2. The standard controller layout: button number → name
  // ---------------------------------------------------------------------------

  const BUTTONS = {
    0: 'A',
    1: 'B',
    2: SWAP_XY ? 'Y' : 'X',
    3: SWAP_XY ? 'X' : 'Y',
    4: 'LB',
    5: 'RB',
    6: 'LT',
    7: 'RT',
    8: 'Select',
    9: 'Start',
    10: 'LeftStickClick',
    11: 'RightStickClick',
    12: 'Up',
    13: 'Down',
    14: 'Left',
    15: 'Right'
  };

  // ---------------------------------------------------------------------------
  // 3. The look: a big white outline on whatever is selected
  // ---------------------------------------------------------------------------

  const style = document.createElement('style');
  style.textContent = `
    html.pad-on .pad-focus,
    html.pad-on.layout-tv :focus {
      outline: 4px solid #F4F5F7 !important;
      outline-offset: 4px !important;
      border-radius: 6px;
    }
    html.pad-on .card.pad-focus {
      transform: scale(1.04);
      transition: transform 0.12s ease-out;
    }
    .pad-toast {
      position: fixed; left: 50%; bottom: 40px; transform: translateX(-50%);
      background: rgba(20, 20, 24, 0.92); color: #F4F5F7;
      padding: 12px 22px; border-radius: 999px; font-size: 16px;
      z-index: 99999; pointer-events: none; max-width: 80vw; text-align: center;
    }
  `;
  document.head.appendChild(style);

  // "Controller mode" is on while the controller is being used, off when the mouse moves.
  function padOn() {
    document.documentElement.classList.add('pad-on');
  }
  document.addEventListener('mousemove', function () {
    document.documentElement.classList.remove('pad-on');
  });

  function toast(text) {
    const box = document.createElement('div');
    box.className = 'pad-toast';
    box.textContent = text;
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 2500);
  }

  // ---------------------------------------------------------------------------
  // 4. Looking at the page
  // ---------------------------------------------------------------------------

  // Jellyfin has a "TV" layout with its own controller navigation.
  function isTvLayout() {
    return document.documentElement.classList.contains('layout-tv');
  }

  // Jellyfin's own "Enable Gamepad" setting. When it's on, Jellyfin already handles
  // the D-pad, stick, A and B, so we leave those to it (otherwise every press counts twice).
  function jellyfinHandlesBasics() {
    return localStorage.getItem('enableGamepad') === 'true';
  }

  // True if the element is really shown on the page.
  function visible(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return false;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || s.opacity === '0') return false;
    return !!el.offsetParent || s.position === 'fixed';
  }

  function onScreen(el) {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  }

  function firstVisible(selector) {
    return Array.from(document.querySelectorAll(selector)).find(visible) || null;
  }

  // When a dialog or the side menu is open, only things inside it can be selected.
  function scope() {
    const open = Array.from(
      document.querySelectorAll('.dialogContainer .dialog, .actionSheet, .mainDrawer.drawer-open')
    ).filter(visible);
    return open.length ? open[open.length - 1] : document;
  }

  // Everything that can be selected. A poster ("card") counts as one thing,
  // not as the several buttons inside it.
  const SELECTABLE = [
    '.card', 'button:not([disabled])', 'a[href]', 'input:not([type=hidden])',
    'select', 'textarea', '.listItem', '.emby-tab-button', '.navMenuOption',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  // Things that can technically be clicked but aren't controls, so the selection
  // never lands on them. On a title page: the cover, and text that happens to be
  // a link (title, genres, directors, studios, tags…). Seasons, episodes, cast and
  // the Play / ⋮ buttons stay selectable.
  const NOT_SELECTABLE = [
    '.detailImageContainer', '.detailLogo', '.itemBackdrop', '.nameContainer',
    '.itemMiscInfo', '.itemGenres', '.itemDetailsGroup', '.tagline', '.overview',
    '.itemTags', '.itemExternalLinks',
    '.itemDetailPage .button-link', '.itemDetailPage .textlink'
  ].join(',');

  function selectable() {
    const result = [];
    scope().querySelectorAll(SELECTABLE).forEach(function (el) {
      const card = el.closest('.card');
      if (card && card !== el) return;      // a button inside a card: the card already counts
      if (el.closest(NOT_SELECTABLE)) return;
      if (visible(el)) result.push(el);
    });
    return result;
  }

  // ---------------------------------------------------------------------------
  // 5. The selection
  // ---------------------------------------------------------------------------

  let current = null;   // what is selected right now (outside TV layout)

  // smooth: glide to it on a single press; jump straight there while a direction repeats,
  // so holding a direction doesn't stutter.
  function select(el, smooth) {
    if (current) current.classList.remove('pad-focus');
    current = el;
    el.classList.add('pad-focus');
    if (jellyfinHandlesBasics()) {
      // Jellyfin's own gamepad code also clicks the focused element when A is pressed.
      // Keep real focus off our selection so A doesn't click it twice.
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    } else {
      el.focus({ preventScroll: true });
    }
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
  }

  // True if the element is still on the page and not the empty page itself.
  function stillThere(el) {
    return !!el && el !== document.body && document.contains(el);
  }

  function centre(r) {
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // Where an element sits on screen at its real size. The selected poster is drawn
  // a little bigger (see the look above); measured that way it would overlap its
  // neighbours, which would then be skipped. The enlargement is around the middle,
  // so keep the middle and use the unscaled width and height.
  function box(el) {
    const r = el.getBoundingClientRect();
    const w = el.offsetWidth || r.width;
    const h = el.offsetHeight || r.height;
    const c = centre(r);
    return { left: c.x - w / 2, right: c.x + w / 2, top: c.y - h / 2, bottom: c.y + h / 2, width: w, height: h };
  }

  // Pick the closest selectable thing in a direction ('up', 'down', 'left', 'right').
  function moveOurselves(dir, smooth) {
    const list = selectable();
    if (!list.length) return;

    // Nothing selected yet (or it vanished): start with the first poster on screen.
    if (!stillThere(current) || !visible(current)) {
      const shown = list.filter(onScreen);
      const pause = video() && firstVisible('.videoOsdBottom .btnPause');
      if (pause) { select(pause, smooth); return; }
      select(shown.find(function (el) { return el.matches('.card'); }) || shown[0] || list[0], smooth);
      return;
    }

    const from = box(current);
    const a = centre(from);
    let best = null;
    let bestScore = Infinity;

    list.forEach(function (el) {
      if (el === current || current.contains(el) || el.contains(current)) return;
      const r = box(el);
      const b = centre(r);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      let distance, sideways;

      // Skip anything that isn't in the direction we're going.
      if (dir === 'left')  { if (r.right > from.left + 4) return;  distance = -dx; sideways = Math.abs(dy); }
      if (dir === 'right') { if (r.left < from.right - 4) return;  distance = dx;  sideways = Math.abs(dy); }
      if (dir === 'up')    { if (r.bottom > from.top + 4) return;  distance = -dy; sideways = Math.abs(dx); }
      if (dir === 'down')  { if (r.top < from.bottom - 4) return;  distance = dy;  sideways = Math.abs(dx); }

      // Prefer things in the same row (left/right) or column (up/down).
      const inLine = (dir === 'left' || dir === 'right')
        ? (r.bottom > from.top + 8 && r.top < from.bottom - 8)
        : (r.right > from.left + 8 && r.left < from.right - 8);

      const score = (inLine ? 0 : 100000) + distance + sideways * 3;
      if (score < bestScore) { bestScore = score; best = el; }
    });

    if (best) select(best, smooth);
  }

  // Send Jellyfin a key press, the same way Jellyfin's own gamepad code does.
  function sendKey(name, keyCode) {
    ['keydown', 'keyup'].forEach(function (type) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      event.key = name;
      event.code = name;
      event.keyCode = keyCode;
      (document.activeElement || document.body).dispatchEvent(event);
    });
  }

  const ARROW_CODES = { up: 38, down: 40, left: 37, right: 39 };

  function move(dir, smooth) {
    if (isTvLayout()) {
      sendKey('Arrow' + dir[0].toUpperCase() + dir.slice(1), ARROW_CODES[dir]);   // Jellyfin moves
    } else {
      moveOurselves(dir, smooth);                                                  // we move
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Actions
  // ---------------------------------------------------------------------------

  function video() {
    const v = document.querySelector('video');
    return v && visible(v) ? v : null;
  }

  // Jellyfin's player hides its controls 3 s after the last mouse move or key press,
  // and a controller is neither. So before acting in the player, tell it the mouse
  // moved (by 10 px or more, or it doesn't count): the controls come back.
  let wiggle = false;
  function wakePlayerControls() {
    if (!video()) return;
    wiggle = !wiggle;
    const x = wiggle ? 100 : 140;
    document.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, pointerType: 'mouse', screenX: x, screenY: x, clientX: x, clientY: x
    }));
  }

  // Click an element. In Firefox, Jellyfin's player throws a click away unless a
  // key or mouse press landed on that same element first, so press a key that
  // means nothing on it before clicking.
  function activate(el) {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Unidentified', bubbles: true, cancelable: true }));
    el.click();
  }

  function press() {
    const v = video();
    const target = isTvLayout() ? document.activeElement : current;

    // A selection left over from the previous screen doesn't count.
    const hasTarget = stillThere(target);

    // In the player with nothing selected: A pauses / plays, through Jellyfin's own
    // pause button so its controls stay in step.
    if (v && !hasTarget) {
      const pause = firstVisible('.videoOsdBottom .btnPause');
      if (pause) { select(pause, true); activate(pause); }
      else if (v.paused) v.play(); else v.pause();
      return;
    }
    if (!hasTarget) {
      moveOurselves('down', true);   // nothing selected yet: select something first
      return;
    }
    // A poster opens through its picture link.
    const action = target.matches('.card')
      ? (target.querySelector('.cardImageContainer, .itemAction, a, button') || target)
      : target;
    activate(action);
  }

  function back() {
    // Leave a text box first.
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      active.blur();
      return;
    }
    // Close the side menu if it's open.
    if (document.querySelector('.mainDrawer.drawer-open')) {
      const menuButton = firstVisible('.mainDrawerButton');
      if (menuButton) { menuButton.click(); return; }
    }
    if (isTvLayout()) {
      sendKey('Escape', 27);   // Jellyfin's TV layout treats Escape as Back
      return;
    }
    // On Home with nothing open, Back would leave Jellyfin: do nothing.
    // Jellyfin's address ends in "#/home…" on Home, or in nothing at all on first load.
    const page = location.hash.replace(/^#\/?/, '');
    const onHome = page === '' || /^home/i.test(page);
    if (onHome && scope() === document) return;
    history.back();            // also closes dialogs: Jellyfin listens for it
  }

  function switchTab(step) {
    const tabs = Array.from(document.querySelectorAll('.emby-tab-button')).filter(visible);
    if (!tabs.length) return;
    const now = tabs.findIndex(function (t) { return t.classList.contains('emby-tab-button-active'); });
    const next = Math.min(Math.max(now + step, 0), tabs.length - 1);
    if (next !== now) activate(tabs[next]);
  }

  function moreOptions() {
    const target = isTvLayout() ? document.activeElement : current;
    if (!stillThere(target)) return;
    const card = target.closest('.card') || target;
    const menuButton = card.querySelector('[data-action="menu"]');
    if (menuButton) {
      activate(menuButton);
    } else {
      // Same as a right-click on the item.
      const r = card.getBoundingClientRect();
      card.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2
      }));
    }
  }

  function clickIfShown(selector) {
    const el = firstVisible(selector);
    if (el) activate(el);
    return !!el;
  }

  function goHome() {
    if (!clickIfShown('.headerHomeButton')) location.hash = '#/home';
  }

  function seek(seconds) {
    const v = video();
    if (v) v.currentTime = Math.max(0, v.currentTime + seconds);
  }

  // What each button does when pressed once.
  const ACTIONS = {
    A: press,
    B: back,
    X: moreOptions,
    Y: function () { clickIfShown('.headerSearchButton'); },
    LB: function () { switchTab(-1); },
    RB: function () { switchTab(1); },
    LT: function () { seek(-REWIND_SECONDS); },
    RT: function () { seek(FORWARD_SECONDS); },
    Start: function () { clickIfShown('.mainDrawerButton'); },
    Select: goHome
  };

  // ---------------------------------------------------------------------------
  // 7. Reading the controller
  // ---------------------------------------------------------------------------

  // The first standard controller plugged in (Steam's virtual one for a Steam Controller).
  function findPad() {
    const pads = Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(Boolean);
    return pads.find(function (p) { return p.mapping === 'standard'; }) || pads[0] || null;
  }

  // Which direction the D-pad or left stick points to right now, or null.
  function direction(pad) {
    const b = pad.buttons;
    if (b[12] && b[12].pressed) return 'up';
    if (b[13] && b[13].pressed) return 'down';
    if (b[14] && b[14].pressed) return 'left';
    if (b[15] && b[15].pressed) return 'right';
    const x = pad.axes[0] || 0;
    const y = pad.axes[1] || 0;
    if (Math.abs(x) < STICK_DEADZONE && Math.abs(y) < STICK_DEADZONE) return null;
    if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left';
    return y > 0 ? 'down' : 'up';
  }

  let wasPressed = {};        // button name → was it held last time we looked?
  let heldDirection = null;   // direction being held
  let nextRepeat = 0;         // when the held direction fires again

  function check(now) {
    const pad = findPad();

    // Only while the Jellyfin page has focus, like Jellyfin's own gamepad code.
    // Note when testing: clicking into the browser's Console takes focus away,
    // so click the page itself before pressing buttons.
    if (pad && document.hasFocus()) {
      // Jellyfin's own gamepad support only moves and goes back in TV layout,
      // so we only leave the basics to it there.
      const leaveBasics = jellyfinHandlesBasics() && isTvLayout();

      // Buttons: act once per press, on the moment it goes down.
      pad.buttons.forEach(function (button, number) {
        const name = BUTTONS[number];
        if (!name) return;
        const down = button.pressed;
        if (down && !wasPressed[name] && ACTIONS[name]) {
          if (!(leaveBasics && (name === 'A' || name === 'B'))) {
            padOn();
            wakePlayerControls();
            ACTIONS[name]();
          }
        }
        wasPressed[name] = down;
      });

      // Directions: once when pushed, then repeat while held.
      const dir = leaveBasics ? null : direction(pad);
      if (dir && dir !== heldDirection) {
        padOn();
        wakePlayerControls();
        move(dir, true);
        nextRepeat = now + FIRST_REPEAT;
      } else if (dir && now >= nextRepeat) {
        wakePlayerControls();
        move(dir, false);
        nextRepeat = now + REPEAT_EVERY;
      }
      heldDirection = dir;

      // Right stick (the right trackpad on a Steam Controller): scroll.
      const sx = pad.axes[2] || 0;
      const sy = pad.axes[3] || 0;
      if (Math.abs(sy) > STICK_DEADZONE) {
        (document.scrollingElement || document.body).scrollBy(0, sy * SCROLL_SPEED);
      }
      if (Math.abs(sx) > STICK_DEADZONE) {
        const row = (current || document.activeElement || document.body).closest('.emby-scroller, .scrollX');
        if (row) row.scrollBy(sx * SCROLL_SPEED, 0);
      }
    }

    requestAnimationFrame(check);
  }

  window.addEventListener('gamepadconnected', function (event) {
    toast('🎮 Controller connected');
    console.log('[controller] connected: ' + event.gamepad.id + ' (' + event.gamepad.mapping + ')');
  });

  // Browsers only let "secure" pages (HTTPS or localhost) read controllers.
  // Say so plainly instead of silently doing nothing.
  if (!window.isSecureContext || !navigator.getGamepads) {
    const why = 'Controller support needs Jellyfin opened over HTTPS (or localhost): '
      + 'this browser hides controllers on a plain http:// address.';
    console.warn('[controller] ' + why);
    setTimeout(function () { toast('🎮 ' + why); }, 1500);
    return;
  }

  requestAnimationFrame(check);
  console.log('[controller] loaded: press any button on the controller to wake it up');
})();