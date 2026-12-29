# Ink Burst

A one-tap arcade game: jet a squid through the gaps in the reef. Plain HTML, CSS and JavaScript, with nothing to build or install.

This prototype holds two levels: the Sunlit Reef, then from 1000m, once the depth tracker is full, the darker Twilight Drop.

## Play

- **Phone or tablet:** tap to jet.
- **Computer:** space bar or click to jet, P to pause, Enter to retry.

## Change how it feels

Edit the numbers in `settings.js`, or use the TUNE panel in the game. Visitors don't see the panel: it appears when `#tune` is added to the end of the address. The panel remembers changes in your own browser only, so copy the ones you like into `settings.js` to make them everyone's.

## Files

| File | What it is |
| --- | --- |
| `settings.js` | Each level's length, gravity, tap strength, scroll speed, gap size, gate spacing and height changes |
| `js/game.js` | Rules, controls and drawing |
| `js/art.js` | Loads and pre-draws the art |
| `js/painter.js` | Puts the art on screen with the phone's graphics chip |
| `js/share.js` | The SHARE and PICTURE buttons |
| `assets/share-card.jpg` | The card apps show under a link to the game |
| `js/brand.js` | The name and logo |
| `js/tune.js` | The TUNE panel |
| `design/`, `fonts/`, `sprites/`, `css/tokens.css` | Art, lettering and colours from the design system, which was made under the working title Ink & Abyss |
