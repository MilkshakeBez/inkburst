/* INK BURST: GAME FEEL SETTINGS
   This is the only file you need to change to alter how the game plays.
   All distances are in game pixels: the play area is 360 wide and 640 tall.

   One row for each level:
     metres   how long the level is. The tracker on the left fills once per level. The last level never ends
     speed    how fast the pillars come at you
     gap      height of the opening. The squid needs about 120 to fit through, so keep it above 140
     spacing  distance from one pillar to the next. Pillars are 78 wide, so keep it above 150
     heights  the most an opening moves up or down between two pillars
     least    the least it moves, as a share of heights (0 to 1)

   Speed goes up 10% a level to level 7. Gap and spacing shrink 10% a level to level 3, then stop
   at level 4, where they reach the smallest a squid can get through. */
window.LEVELS = [
  { metres: 1000, speed: 130, gap: 192, spacing: 210, heights: 120, least: 0 }, // 1: sunlit reef
  { metres: 1000, speed: 143, gap: 173, spacing: 189, heights: 150, least: 0.4 }, // 2: twilight
  { metres: 1000, speed: 157, gap: 156, spacing: 170, heights: 120, least: 0.4 }, // 3: wreck
  { metres: 1000, speed: 173, gap: 145, spacing: 155, heights: 85, least: 0.4 }, // 4: midnight
  { metres: 1000, speed: 190, gap: 145, spacing: 155, heights: 85, least: 0.4 }, // 5: abyss
  { metres: 1000, speed: 209, gap: 145, spacing: 155, heights: 85, least: 0.4 }, // 6: trench
  { metres: 1000, speed: 230, gap: 145, spacing: 155, heights: 85, least: 0.4 }, // 7: hadal floor
  { metres: 1000, speed: 230, gap: 145, spacing: 155, heights: 95, least: 0.5 }, // 8: cracked crust
  { metres: 1000, speed: 230, gap: 145, spacing: 155, heights: 105, least: 0.5 }, // 9: volcanic rift
  { metres: 1000, speed: 230, gap: 145, spacing: 155, heights: 115, least: 0.5 }  // 10: earth's core
];

/* The same in every level */
window.SQUID = { gravity: 1500, tapStrength: 420 };  // higher gravity sinks faster; tap is the upward speed of one tap
window.FIXED = {
  fastestFall: 520,         // top sinking speed
  metresPerPixel: 16 / 210, // about 16m of depth for each pillar in level 1
  closeCall: 10,            // pixels to spare that count as a close call
  restBetweenLevels: 500    // clear water after a level is completed
};

/* The sliders in the TUNE panel, which shows when the address ends in #tune */
window.SLIDERS = {
  gravity:     { label: 'GRAVITY', min: 600, max: 2600, step: 50 },
  tapStrength: { label: 'TAP',     min: 200, max: 700,  step: 10 },
  speed:       { label: 'SPEED',   min: 60,  max: 320,  step: 1 },
  gap:         { label: 'GAP',     min: 120, max: 300,  step: 1 },
  spacing:     { label: 'SPACING', min: 140, max: 450,  step: 1 },
  heights:     { label: 'HEIGHTS', min: 0,   max: 330,  step: 5 }
};
