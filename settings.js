/* INK BURST: GAME FEEL SETTINGS
   This is the only file you need to change to alter how the game plays.
   Change the number after "value:". min, max and step set the range of the
   slider in the on-screen TUNE panel, which shows when the address ends in #tune.
   All distances are in game pixels: the play area is 360 wide and 640 tall. */
window.SETTINGS = {

  /* The five values in the on-screen TUNE panel */
  gravity:     { label: 'GRAVITY', value: 1500, min: 600, max: 2600, step: 50 },  // higher = sinks faster
  tapStrength: { label: 'TAP',     value: 420,  min: 200, max: 700,  step: 10 },  // upward speed of one tap
  scrollSpeed: { label: 'SCROLL',  value: 130,  min: 60,  max: 260,  step: 5 },   // how fast gates come at you
  gapSize:     { label: 'GAP',     value: 208,  min: 120, max: 300,  step: 2 },   // height of the opening
  gateSpacing: { label: 'SPACING', value: 210,  min: 150, max: 400,  step: 5 }    // distance from gate to gate
};

/* Set here only, not in the panel */
window.FIXED = {
  fastestFall: 520,      // top sinking speed
  gapShift: 120,         // most the opening moves up or down between two gates
  metresPerPixel: 16 / 210, // about 16m of depth per gate at the starting spacing
  closeCall: 10          // pixels to spare that count as a close call
};
