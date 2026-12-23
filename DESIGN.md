# Sound Sculptor design system

## 1. Idea

One painted landscape runs through the product and answers to the mix. Everything
around it stays quiet: pale paper, deep tidal green, large calm type. The restraint is
borrowed from Apple's marketing pages; no Apple logos, imagery or font files are used.

## 2. The landscape

`lib/scenes.js` holds six recipes (one per mood) made only of numbers and colours, so
moods and sliders can blend them. `lib/landscape.js` paints a recipe on canvas: sky and
light, five hazed ridges, mist between them, then a rippled mirror of all of it as water.
`components/Landscape.jsx` runs it.

- Sliders change it: energy and tempo roughen the water, acousticness grows trees and
  reeds, instrumentalness thickens mist, loudness raises the mountains, danceability
  brings flowers.
- It is decorative (`aria-hidden`). Every value it expresses is also shown as text.
- It pauses off screen, and is a still picture under reduced motion and in small tiles.
- Text on artwork sits on the upper sky, in `SCENE_INK`. Small text gets a scrim or a card.

## 3. Colour

Tokens live in `soundfrnt/tailwind.config.js`.

| Token | Use |
|---|---|
| `bg` #F3F5F1, `surface-1..3` | paper, white cards, inset wells |
| `text-1` #172C2B, `text-2`, `text-3` | headline, body, secondary; all at least 4.5:1 on `bg` |
| `primary` #23635C | actions, selection and focus only |
| `line`, `line-strong` | hairlines; `line-strong` where a border identifies a control |
| `success` `warn` `danger` `info` | status only |

## 4. Type

System UI first (San Francisco on Apple devices), Inter elsewhere. Headings are weight 600
with slight negative tracking that eases as they shrink; never heavier. Scale: `display`,
`h1`, `h2`, `h3`, `body-lg`, `body` (17px), `body-sm`, `caption`, `overline`. Use `.tnum`
for values. Headlines are 4-8 words; buttons 2-4.

## 5. Layout

Full-width chapters, narrow text. `max-w-content` 1120px, forms and lists 640px, gutters
20/24px, chapters padded 80/128px, grids 16/20px. Radii say what a thing is: `xl` 28px
artwork and panels, `lg` 20px cards, `md` 14px fields, `pill` actions.

## 6. Components

- `Button`: `primary`, `secondary`, `ghost`; `light` and `glass` for artwork. One primary per view.
- `Segmented`: native radio group for one-of-few choices. `Chip`: toggle for suggestions.
- `MoodTile`: checkbox with a still scene, name and check mark.
- `FeatureSlider`: native range, 44px hit area, visible value and end labels.
- `Card`, `Badge`, `Stepper`, `EmptyState`, `Loader`, `Toaster`, `WizardShell`.

## 7. Motion

120ms press, 200ms state, 420ms reveal with a 14px rise, 900ms scene cross-fade. Controls
respond immediately. `MotionConfig reducedMotion="user"` and the stylesheet cover reduced motion.

## 8. Accessibility

Labelled controls, visible focus, 44px touch targets for main actions, no horizontal
overflow at 375px, status in text. The interface is light only for now.
