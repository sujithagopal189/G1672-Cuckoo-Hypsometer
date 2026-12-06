# The Cuckoo Hypsometer

A small, self-contained HTML5 Canvas game about operating a clockmaker's brass
hypsometer. Level 1 asks you to capture five elevation steps by balancing the
two barometric columns and timing each cuckoo chime with the pendulum.

## Run

Open `index.html` in a modern browser. No build step or external dependencies
are required. The synthesized sound effects begin after your first interaction
because browsers require a user gesture before starting Web Audio.

## Controls

- **Enter**: begin the selected level, continue after a level, or retry.
- **1–5** on the title screen: select a level; click a level tile to select it.
- **Click the canvas** on the title screen: begin the selected level.
- **Hold 1 / 2 / 3**: heat the corresponding node (Level 3 onward uses all
  three keys).
- **Hold the matching burner** at the bottom of the instrument with the mouse:
  heat that node.
- **Space** or click away from a burner: sound the chime.
- **R** or click the relief valve above the instrument: vent pressure and cool
  the columns slightly.
- **Hold Shift** in Level 4: brace the rig against the belfry cross-drafts.
- **Enter** or click after the finale: return to the level selector and review
  the run time and precision rating.

The required node alternates after each successful capture. Bring its amber
liquid into the green calibration line, then chime while the pendulum is inside
the center zone. Heating too long or chiming at the wrong time builds pressure;
the glass fails at 100%. The relief valve lowers pressure but also lowers both
liquid levels. The level has no external hazards.

## Ascending the tower

Level 1 is the five-step, hazard-free attic. After completing it, press Enter to
ascend into Level 2: a dusk-lit clocktower requiring six steps. Two independent
pinecone weights drop on different cycles; watch for their warning glints and
dust, and avoid raising the carriage through a falling weight. One weight can
also jam the relief valve until it retracts.

Level 4 (the High Belfry) raises the requirement to eight steps and three
independently timed weights. Its faster pendulum and thin-air heating leave a
narrower calibration window; timed door gusts can be resisted by holding Shift.
The ten-step Grandmaster Shaft adds four clockwork weights and turning gear
silhouettes as you approach the clock face. Its pendulum eases between slow and
fast tempos every three captured steps. Periodic synchronized cascades sweep
across the shaft; watch the weight glints and the HUD countdown. Consecutive
dead-center captures build a Precision Streak and automatically vent bonus
pressure on every third accurate reading.

Level 3 adds a staggered, three-node rig with different fluid viscosities, heat
bleed from an overheated center tube, and a swinging weight that crosses the
calibration lines. The final victory screen reports total run time, dead-center
accuracy, best streak, and a precision rating.

## Files

- `index.html` provides the responsive 800 × 600 canvas.
- `game.js` contains the five-level configuration, canvas renderer, entity and
  particle pools, AABB collision checks, responsive viewport, controls, state
  transitions, and procedural Web Audio synth.
- `style.css` styles the page around the canvas.
