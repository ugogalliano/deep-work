# Deep Work — Design System

Identità visiva minimalista ispirata a **Linear**, **Apple** e **Things 3**.

## Principi

1. **Sottrazione** — ogni elemento presente è necessario. Se dubbi, togli.
2. **Coerenza** — stesso trattamento per elementi equivalenti, in ogni schermata.
3. **Accessibilità** — WCAG AA, focus visibile, `prefers-reduced-motion`.
4. **Privacy** — nessun asset da CDN esterni. Font di sistema, zero tracking.

---

## Palette

Un solo colore accent (**indigo**). Tutto il resto è neutro.

### Tema chiaro

| Token | Valore | Uso |
|-------|--------|-----|
| `--color-bg` | `#f8f9fb` | Sfondo pagina |
| `--color-surface` | `#ffffff` | Card, input, pulsanti |
| `--color-surface-hover` | `#f3f4f6` | Hover su elementi interattivi |
| `--color-surface-active` | `#ebedf0` | Active/pressed |
| `--color-text` | `#111827` | Testo principale |
| `--color-text-muted` | `#6b7280` | Testo secondario, hint |
| `--color-border` | `#e5e7eb` | Bordi card, divider |
| `--color-control-border` | `#d1d5db` | Bordi input (più visibili) |
| `--color-primary` | `#4f46e5` | Accent: pulsanti, link, focus |
| `--color-primary-hover` | `#4338ca` | Hover su accent |
| `--color-primary-subtle` | `#eef2ff` | Focus ring, sfondi accent leggeri |
| `--color-on-primary` | `#ffffff` | Testo su sfondo accent |
| `--color-success` | `#047857` | Pausa, conferme |
| `--color-danger` | `#dc2626` | Elimina, errori |
| `--color-warning` | `#b45309` | Avvisi |

### Tema scuro

| Token | Valore |
|-------|--------|
| `--color-bg` | `#0c0d12` |
| `--color-surface` | `#16181f` |
| `--color-surface-hover` | `#1e2028` |
| `--color-surface-active` | `#272a33` |
| `--color-text` | `#e5e7eb` |
| `--color-text-muted` | `#8b949e` |
| `--color-border` | `#2d3139` |
| `--color-control-border` | `#3d4451` |
| `--color-primary` | `#818cf8` |
| `--color-primary-hover` | `#a5b4fc` |
| `--color-primary-subtle` | `#1e1b4b` |
| `--color-on-primary` | `#0c0d12` |
| `--color-success` | `#34d399` |
| `--color-danger` | `#f87171` |
| `--color-warning` | `#fbbf24` |

---

## Tipografia

Font di sistema: San Francisco (macOS), Segoe UI (Windows), Roboto (Android).

| Token | Valore | Uso |
|-------|--------|-----|
| `--font-size-xs` | `0.75rem` (12px) | Etichette, hint |
| `--font-size-sm` | `0.875rem` (14px) | Testo secondario, pulsanti |
| `--font-size-base` | `1rem` (16px) | Testo body |
| `--font-size-lg` | `1.125rem` (18px) | Titoli sezione |
| `--font-size-xl` | `1.5rem` (24px) | Titoli pagina |
| `--font-size-2xl` | `2rem` (32px) | Titoli grandi |
| `--font-size-timer` | `clamp(3.5rem, 16vw, 8rem)` | Display timer |

| Token | Valore | Uso |
|-------|--------|-----|
| `--font-weight-regular` | `400` | Testo body |
| `--font-weight-medium` | `500` | Etichette, pulsanti secondari |
| `--font-weight-semibold` | `600` | Titoli, timer, pulsanti primari |
| `--font-weight-bold` | `700` | Enfasi massima (raro) |

| Token | Valore | Uso |
|-------|--------|-----|
| `--letter-spacing-tight` | `-0.025em` | Titoli grandi |
| `--letter-spacing-wide` | `0.025em` | Etichette uppercase |

### Gerarchia tipografica

- **Titoli** → `--font-weight-semibold` + `--letter-spacing-tight`
- **Etichette** → `--font-size-xs` + `text-transform: uppercase` + `--letter-spacing-wide` + `--color-text-muted`
- **Body** → `--font-size-base` + `--font-weight-regular`
- **Timer** → `--font-family-mono` + `--font-weight-semibold` + `tabular-nums`

---

## Spaziature

Scala a base 4px:

| Token | Valore | Pixel |
|-------|--------|-------|
| `--space-1` | `0.25rem` | 4px |
| `--space-2` | `0.5rem` | 8px |
| `--space-3` | `0.75rem` | 12px |
| `--space-4` | `1rem` | 16px |
| `--space-5` | `1.5rem` | 24px |
| `--space-6` | `2rem` | 32px |
| `--space-7` | `3rem` | 48px |
| `--space-8` | `4rem` | 64px |

---

## Bordi e raggi

| Token | Valore | Uso |
|-------|--------|-----|
| `--radius-sm` | `8px` | Input, elementi piccoli |
| `--radius-md` | `12px` | Card, sezioni |
| `--radius-lg` | `16px` | Contenitori grandi |
| `--radius-pill` | `999px` | Pulsanti, chip |

Bordi: sempre `1px solid var(--color-border)`.
Input hover: `var(--color-control-border)`.

---

## Ombre

| Token | Uso |
|-------|-----|
| `--shadow-xs` | Pulsanti primari, chip attivi |
| `--shadow-sm` | Card, hover su primari |
| `--shadow-md` | Elementi elevati, dropdown |
| `--shadow-ring` | Ring decorativo sottile |

Le ombre cambiano tra tema chiaro e scuro automaticamente.

---

## Componenti

### Pulsante primario

```scss
@use 'styles/mixins' as m;
button { @include m.button-primary; }
```

Sfondo accent, bordo accent, testo bianco, pill shape.
- **Hover**: sfondo più scuro (`--color-primary-hover`), ombra sm.
- **Active**: `scale(0.97)`, niente ombra.
- **Focus**: ring 2px con `--color-focus`.
- **Disabled**: opacity 0.45, pointer-events none.

### Pulsante secondario

```scss
button { @include m.button; }
```

Sfondo surface, bordo border, pill shape.
- **Hover**: sfondo `--color-surface-hover`, bordo `--color-control-border`.
- **Active**: sfondo `--color-surface-active`, `scale(0.97)`.

### Pulsante ghost

```scss
button { @include m.button-ghost; }
```

Trasparente, testo muted.
- **Hover**: sfondo `--color-surface-hover`, testo `--color-text`.

### Input di testo

```scss
input { @include m.input; }
```

Sfondo surface, bordo border, radius sm.
- **Hover**: bordo `--color-control-border`.
- **Focus**: bordo `--color-primary`, box-shadow `--color-primary-subtle`.
- **Placeholder**: colore muted, opacity 0.6.

### Card

```scss
section { @include m.card; }
```

Sfondo surface, bordo border, radius md, ombra sm.

### Chip

```scss
span { @include m.chip; }
// Stato selezionato:
input:checked + span { @include m.chip-active; }
```

Pill shape, sfondo surface.
- **Attivo**: sfondo primary, testo on-primary, ombra xs.
- **Hover**: sfondo `--color-surface-hover`.

---

## Animazioni

| Token | Valore |
|-------|--------|
| `--motion-duration` | `180ms` |
| `--motion-easing` | `cubic-bezier(0.2, 0, 0, 1)` |
| `--motion-bounce` | `cubic-bezier(0.34, 1.56, 0.64, 1)` |

### Transizioni

Ogni elemento interattivo transiziona: `background`, `border-color`, `color`, `box-shadow`, `transform`, `opacity`.

### Ingresso

Pagine e card:
```scss
animation: slide-up calc(var(--motion-duration) * 2) var(--motion-easing) both;
@keyframes slide-up {
  from { opacity: 0; transform: translateY(8px); }
}
```

### Accessibilità

```css
@media (prefers-reduced-motion: reduce) {
  :root { --motion-duration: 0ms; }
}
```

---

## Responsività

- Layout fluido: `max-width` + `margin-inline: auto`.
- Timer: `clamp(3.5rem, 16vw, 8rem)`.
- Grid preset: `auto-fit` + `minmax()`.
- Nessun breakpoint rigido se non strettamente necessario.

---

## File di riferimento

| File | Ruolo |
|------|-------|
| `src/styles/_tokens.scss` | Token: colori, spazi, tipografia, ombre, raggi, motion |
| `src/styles/_mixins.scss` | Mixin: button, input, card, chip |
| `src/styles.scss` | Reset globale e stili base |
| `.claude/agents/ui-ux-designer.md` | Agente che mantiene il design system |
