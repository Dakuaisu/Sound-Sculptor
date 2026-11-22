# Sound Sculptor design system

## 1. Atmosphere & identity

A dark, music-studio-inspired interface with violet light, warm accents, and
raised surfaces. Preserve the existing visual language when adding controls.

## 2. Color

The source of truth is `soundfrnt/tailwind.config.js`: `bg` and `surface-1..3`
form the surface hierarchy; `primary-50..900` is the violet ramp; `amber`,
`success`, `warn`, `danger`, and `info` carry accents and status. Use `text-1`,
`text-2`, `text-3`, and `line` tokens for content and boundaries.

## 3. Typography

Use Ruda for display and Inter for UI, with the existing `display`, `h1`, `h2`,
`h3`, `body-lg`, `body`, `body-sm`, `caption`, and `overline` Tailwind scales.
Use tabular numerals for values and counts.

## 4. Spacing & layout

Use Tailwind's spacing scale, predominantly four-pixel increments. Content is
bounded by `max-w-content` (1200px) and readable forms by `max-w-2xl`. Layouts
stack on mobile and may use responsive grids at `md` and `lg` breakpoints.

## 5. Components

- `Button`: primary, secondary, ghost, outline, destructive, and amber variants;
  visible focus, disabled and loading states, keyboard activation.
- `Card`: default, raised, glass and ghost surfaces; optional interactive state.
- `Chip`: selectable mood/suggestion control with checked state and keyboard focus.
- `Badge`: default, primary, amber, and success status labels.
- `FeatureSlider`: native keyboard-operable range with visible value and endpoints.
- `WizardShell`/`Stepper`: ordered progress, heading, content, and footer actions.
- `EmptyState`, `Loader`, and `Toaster`: empty, pending, and error feedback.

## 6. Motion & interaction

Use the existing motion presets and 120/200/320/520ms timing tokens. Controls
need focus and disabled feedback; respect the existing reduced-motion stylesheet.

## 7. Depth & surface

Use the existing mixed strategy: `line` borders, `surface` tonal steps, `e1..e3`
inset-plus-drop shadows, and the primary glow. Do not introduce unrelated colors.

## 8. Accessibility constraints & existing debt

Keep inputs labelled, controls keyboard reachable, focus visible, and mobile
layouts free of horizontal overflow. Respect reduced motion and provide text for
status and errors. Existing decorative animation and third-party player behavior
predate this work; new features must not depend on animation or the player.
