/* INK BURST: GAME FEEL SETTINGS
   This is the only file you need to change to alter how the game plays.
   Change the numbers to the right of each name.
   All distances are in game pixels: the play area is 360 wide and 640 tall. */

window.LEVELS = [
  {
    zone: 'reef',        // Level 1: The Sunlit Reef
    endsAt: 1000,        // depth in metres that completes the level: the bottom of the tracker on the left
    gravity: 1500,       // higher = sinks faster
    tapStrength: 420,    // upward speed of one tap
    scrollSpeed: 130,    // how fast gates come at you
    gapSize: 208,        // height of the opening
    gateSpacing: 210,    // distance from one gate to the next
    heightChange: 120,   // most the opening moves up or down between two gates
    leastChange: 0       // least it moves, as a share of heightChange (0 to 1)
  },
  {
    zone: 'twilight',    // Level 2: The Twilight Drop. Runs on until you crash
    endsAt: Infinity,
    gravity: 1500,
    tapStrength: 420,
    scrollSpeed: 130,
    gapSize: 200,        // slightly tighter: without this, the wider spacing makes level 2 no harder than level 1
    gateSpacing: 260,
    heightChange: 210,
    leastChange: 0.5
  }
];

/* The sliders in the TUNE panel, which shows when the address ends in #tune */
window.SLIDERS = {
  gravity:      { label: 'GRAVITY', min: 600, max: 2600, step: 50 },
  tapStrength:  { label: 'TAP',     min: 200, max: 700,  step: 10 },
  scrollSpeed:  { label: 'SCROLL',  min: 60,  max: 260,  step: 5 },
  gapSize:      { label: 'GAP',     min: 120, max: 300,  step: 2 },
  gateSpacing:  { label: 'SPACING', min: 150, max: 450,  step: 5 },
  heightChange: { label: 'HEIGHTS', min: 0,   max: 330,  step: 10 }
};

/* The same in every level */
window.FIXED = {
  fastestFall: 520,         // top sinking speed
  metresPerPixel: 16 / 210, // about 16m of depth for each gate in level 1
  closeCall: 10,            // pixels to spare that count as a close call
  restBetweenLevels: 500    // clear water after a level is completed
};
