# HARI.FLY design.md: "Pop-up Sky"

## 0. Rules for the coding agent
- This file **replaces the whole visual design**. Delete old styles, colours, fonts, buttons, panels and layout. Reuse nothing visual.
- Keep game logic, physics, save data, the photo face and sounds unchanged.
- No backend and no build step. Fonts and assets are local, so the game works offline.
- Do one step from section 9 per "proceed with next step", then stop and report.

## 1. Concept
The game is a **handmade pop-up book**. The sky, hills and obstacles are cut paper in layers. The player is a paper puppet with the photo face. Every button is a physical paper object that lifts, presses, tears, folds or flips.

**Browser chrome:** change the `theme-color` meta tag from `#0f172a` to `#86CDE8`, and use the same colour in the web manifest if there is one.

## 2. Tokens
| Token | Value | Use |
|---|---|---|
| `--sky` | `#86CDE8` | Background paper |
| `--paper` | `#FDFBF4` | Cards, face border |
| `--ink` | `#23295C` | Text, shadows |
| `--tomato` | `#EA4B3C` | Primary action |
| `--sun` | `#FFC435` | Coins, rewards |
| `--leaf` | `#2F9468` | Hills, obstacles |

Fonts (bundled `.woff2`): **Bagel Fat One** for titles and scores, **Nunito** 700/900 for everything else. Fallback: `system-ui`.

Type sizes: 14, 18, 24, 36, 72 px. Spacing: multiples of 8 px.

## 3. Paper material
- **Grain:** one inline SVG `feTurbulence` noise tile, used as a background overlay at 12% opacity. Never apply a live filter to moving elements.
- **Edges:** irregular `clip-path` polygons. Vary them so no two large pieces match.
- **Depth:** hard offset shadows with `filter: drop-shadow()` on a wrapper, since `clip-path` cuts off `box-shadow`.
  - Level 1: `0 2px 0 rgb(35 41 92 / .25)`
  - Level 2: `0 6px 4px rgb(35 41 92 / .25)`
  - Level 3: `0 12px 10px rgb(35 41 92 / .3)`
- **Tilt:** pieces rest between -3° and 3°. Text blocks stay at 0°.
- No gradients, glass, glow or uniform rounded rectangles.

## 4. Components
| Element | Paper object |
|---|---|
| Start flying | Large tomato paper plane; launches off screen on tap |
| Coins | Stack of punched sun-yellow discs |
| Keys | Luggage tag on a string; swings when tapped |
| Daily wheel | Pinwheel on a stick; spins when ready |
| Modes | Fanned postcards; swipe to shuffle |
| Soundtrack | Paper record sliding out of a sleeve |
| Best score | Pennant flag |
| Settings and back | Folded page corner |
| Toggles | Flap that flips open or shut |

All touch targets are at least 48 px. Show a 3 px ink focus outline on the unclipped wrapper.

## 5. Screens

### Main menu
```
┌──────────────────────┐
│ [coins]       [keys] │
│      HARI.FLY        │  cut-out letters
│                      │
│    ☺ paper puppet    │  bobbing on a string
│     [best pennant]   │
│ [pinwheel]  [record] │
│   ‹ mode postcards › │
│     ✈ START FLYING   │
│  developed by Karthik│
└──────────────────────┘
```
On short screens (under 700 px high), shrink the puppet first. Respect safe-area insets.

### In game
- Three parallax layers: clouds (0.2×), far hills (0.5×), near grass (1×).
- Obstacles are rolled and layered paper columns with zigzag-cut caps. Keep the current hitboxes.
- Score is a large flip-number at the top centre.
- Pause is a folded corner; the pause panel unfolds in three parts.

### Game over
A newspaper page drops in with the score, best score and coins earned. A "New best" rubber stamp slams on when earned. Actions: **Fly again** (tomato ticket) and **Home** (folded corner).

### Daily wheel
A full-screen pinwheel-style paper wheel with a clothes-peg pointer. When locked, show the timer on a hanging tag.

### Face picker (if present)
The photo sits in a scrapbook frame with tape corners. The cut-out gets a 6 px white paper border.

## 6. Motion
| Moment | Animation | Time |
|---|---|---|
| App open | Book opens; layers stand up back to front | 900 ms |
| Idle menu | Puppet bobs, clouds drift | 3 s loop |
| Press | Drops 4 px, shadow shrinks to level 1 | 90 ms |
| Release | Springs back, `cubic-bezier(.34,1.56,.64,1)` | 240 ms |
| Start | Plane flies out, page turns into game | 700 ms |
| Flap | Puppet tilts up, paper scraps puff | 200 ms |
| Coin | Disc flips and flies to the stack | 450 ms |
| Crash | Puppet crumples, screen shakes 6 px | 500 ms |
| New best | Stamp slam, confetti punch-outs | 800 ms |

Animate only `transform` and `opacity`. Cap particles at 40. With `prefers-reduced-motion`, replace movement with 150 ms fades and remove shake.

## 7. Modes
**Snowfall:** sky becomes `#5366A8`, hills turn white paper, and flakes are folded six-point cut-outs. Future modes change only the sky, hill and particle tokens.

## 8. Performance
- Target 60 fps on a mid-range Android phone.
- Pre-render paper textures and obstacles to offscreen canvases once.
- Cap canvas `devicePixelRatio` at 2.

## 9. Build steps
1. Remove old styling; add tokens, fonts and grain.
2. Build paper shapes, shadows and press states.
3. Rebuild the main menu.
4. Add menu and opening animations.
5. Redraw the game world and HUD.
6. Build pause and game over.
7. Build wheel, modes, soundtrack and face picker.
8. Add Snowfall, reduced motion and performance fixes.

## 10. Done when
- No old colour, font or button remains on any screen.
- Every control has rest, pressed, focus and disabled states.
- It works offline at 360×640 and 412×915.
- Scores, coins and keys from the old version still load.
