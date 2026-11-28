# FoodWarden Dashboard — Design System & `shadcn/ui` Style Guide

> **Source analyzed:** `C:\Users\prani\Downloads\FoodWarden Dashboard (Copy)(1).html` (1,686 lines; standalone bilingual `en`/`th` prototype)
> **Target stack:** React + Tailwind CSS v4 (`@theme inline`) + `shadcn/ui` (compatible with both `@base-ui/react` `base-nova` style and standard Radix UI primitives) + `class-variance-authority` (`cva`) + `lucide-react` + `sonner`

This document contains every color token, typography rule, radius, spacing rule, responsive breakpoint, SVG geometry formula, interaction behavior, and `shadcn/ui` component mapping required for an AI agent or engineer to recreate the FoodWarden web dashboard faithfully and build new pages or features with identical visual grammar.

---

## 1. Design Philosophy & Core Principles

1. **Warm Organic Bento (Zero Borders, Zero Card Shadows):** Every panel, input, button, chip, and tile is completely **borderless** (`border: 0`) and **flat** (`box-shadow: none`). Visual hierarchy relies on **tonal surface stepping** (`--bg` canvas → `--surface` white card → `--surface-2` recessed block or `--lime-soft` highlight → `--dark` high-contrast action/accent blocks) and generous squircle/pill rounding.
2. **Shadows Reserved Strictly for Floating Layers:** Only transient overlays above the page flow carry elevation or rings: filter popover menus (`.ddm`), chart scrubber tooltip (`.ctip`), active series toggle pill (`.chip.ser[aria-pressed="true"]`), and circular photo star overlays (`.starbtn`).
3. **Light-Only Color Scheme (`color-scheme: light`):** No dark mode. High-legibility dark ink (`#161A12`) sits on pale tinted backgrounds (`#E9F2D2`, `#DCEAF5`, `#F6E3E8`) and pure `#FFFFFF` panels, punctuated by solid dark-ink (`#161A12`) inverse blocks for primary actions, active navigation, floating toolbars, and secret keys.
4. **Non-Tech-Savvy Ergonomics:**
   - Large tap targets (`40px–58px` minimum height; `46px` standard buttons, `54px` primary page CTAs, `52px` search input, `58px` sign-in CTA).
   - Plain-language telemetry labels (`"Cold enough"`, `"Smells fine"`, `"Door shut"`, `"Closed by itself 12 min ago"`) before raw hardware numbers.
   - **FEFO-first (First Expired, First Out):** Expired and soon-to-expire items always sort to the top by default.
   - **Color-invariant safety semantics:** Green (`--fresh`), Amber (`--soon`), and Crimson (`--bad`) keep exact hex values across all user-selectable color themes (`Green`, `Blue`, `Pink`).
5. **Bilingual Thai/English by Design:** Every food item carries `name_th`, `name_en`, `storage_recommendation_th`, and `storage_recommendation_en`. Layouts use `min-width: 0`, truncation, `text-wrap: balance`, and short category names (`CAT_SHORT_TH` / `CAT_SHORT_EN`) so Thai and English strings never break grid proportions.

---

## 2. Design Tokens & Multi-Theme CSS (`shadcn/ui` + Tailwind v4)

### 2.1 Color Palette Matrix

#### Theme-Variant Surface & Brand Tokens

| Role | Prototype Token | Green (Default) | Blue (`data-color="blue"`) | Pink (`data-color="pink"`) | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Page Canvas | `--bg` | `#E9F2D2` | `#DCEAF5` | `#F6E3E8` | `body` & top header background |
| Primary Surface | `--surface` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `.panel`, `.sheet`, `.item`, `.fcard`, `.search`, `.tabs`, `.devbar` |
| Recessed Surface | `--surface-2` | `#F2F7E3` | `#EEF5FB` | `#FBF1F3` | Inputs inside modals/panels, `.stat`, `.kv`, `.subblock`, secondary `.btn` inside `.panel`/`.sheet` |
| Primary Ink | `--ink` | `#161A12` | `#0F1A24` | `#24141A` | Headings, body copy, active dark CTAs |
| Muted Ink | `--muted` | `#59644E` | `#4E6070` | `#6E5560` | Subtitles, metadata, unselected nav icons, timestamps |
| Brand Accent | `--lime` | `#B4D44E` | `#7CBCEB` | `#F29BB7` | Avatars, selected category tiles, active mobile nav pill, Login hero, bar chart bars, Owner pill |
| Brand Accent Ink | `--lime-ink` | `#1F2B08` | `#0B2A44` | `#4A0F26` | Text/icons placed on `--lime` |
| Soft Tint | `--lime-soft` | `#DCEBB0` | `#C6DDF1` | `#F4CCD8` | Photo dropzones, hover fills, selected list rows (`.is-sel`), OK device topology cards |
| Focus / Deep Accent | `--leaf` | `#4E7A12` | `#1F5E8F` | `#A8385F` | `:focus-visible` ring (`3px`), sparkline stroke, fridge handle accents, link accents |
| Inverse Dark | `--dark` | `#161A12` | `#0F1A24` | `#24141A` | Primary `.btn`, active tabs/chips/segmented controls, `.bnav`, `.selbar`, `.toast`, `.token`, `.ctip` |
| On Inverse Dark | `--on-dark` | `#F4F9E6` | `#EEF5FB` | `#FBF1F3` | Text on `--dark` |
| On Inverse Accent | `--on-dark-2` | `#C9E07A` | `#A9CDEE` | `#F2B6C9` | Monospace token string inside `.token` |
| Rule / Hairline | `--rule` | `#D3E0B0` | `#B9CFE2` | `#E6C3CE` | Chart gridlines, schematic dashed connectors, switch off-track, filter separator |
| Shelf Group Tint | `--group` | `#DCE3CB` | `#D3DEE8` | `#EAD8DE` | Favorites `.fgroup` collapsible category shelf background |
| Modal Scrim | `--scrim` | `rgba(22,26,18,.55)` | `rgba(22,26,18,.55)` | `rgba(22,26,18,.55)` | Modal backdrop overlay |

#### Invariant Semantic, Action & Chart Tokens (Unchanged Across All Themes)

| Token / Hex | Value | Foreground | Usage |
| :--- | :--- | :--- | :--- |
| `--fresh` / `--on-fresh` | `#2E6B1F` | `#FFFFFF` | Fresh pill, OK device circle, `.dev-ok` banner, `.switch:checked` |
| `--soon` / `--on-soon` | `#F2A33A` | `#2B1A02` | Eat-soon pill, Demo chip, Late device, `.alert.warn`, `.help` |
| `--soon-soft` | `#FCE6BF` | `#2B1A02` | `.d-exp.soon`, `.dev.st-late`, `.tnode.st-late` |
| `--bad` / `--on-bad` | `#D6432C` | `#FFFFFF` | Expired pill, Offline device, `.alert` critical, `.btn.danger-solid`, `.mini.bad`, chart danger threshold line |
| `--bad-soft` | `#FBDAD3` | `#D6432C` | `.ibtn.del`, `.confirm`, `.field.invalid`, `.d-exp.expired`, `.dev.st-off` |
| Take-Out Solid Action | `#E4581F` (hover `#C84A17`) | `#FFFFFF` | `.btn.take-solid` — clearly separates "remove food from inventory" from crimson irreversible deletion (`#D6432C`) |
| Edit Action | `#FBEFC4` (hover `#F5D96B`) | `#8A5E00` (hover `#4A3300`) | `.ibtn.edit` row pencil button |
| Favorite Star Gold | `#F5D96B` / `#FBEFC4` | `#5A3D00` / `#C98A00` | `.starbtn.on`, `.favic.on`, `.catstar.on` (`#8E9A80` when unstarred) |
| LINE Brand | `#06C755` | `#FFFFFF` | `.me-line` LINE badge icon |
| Chart Series (`SER`) | Temp `#F76707`, VOC `#1C7ED6`, Light `#C99700` | — | Unfocused dimmed stroke `#C3C8BF` |
| Mobile Nav Muted | `#9FAA8F` | — | Inactive `.bnav` icon/label on `--dark` |

#### KPI Bento Tile Tonal Scales (`.minis`)

| Tile Slot | Green Default | Blue (`data-color="blue"`) | Pink (`data-color="pink"`) |
| :--- | :--- | :--- | :--- |
| `dark` (Temperature) | bg `#1B2116`, fg `#F2F6E8`, sub `#B3BDA3`, ic-bg `#C8DD78`, ic-fg `#26310F` | bg `#14202B`, fg `#EEF5FB`, sub `#A7B6C4`, ic-bg `#A9CDEE`, ic-fg `#0B2A44` | bg `#2A161E`, fg `#FBF1F3`, sub `#C4AEB7`, ic-bg `#F2B6C9`, ic-fg `#4A0F26` |
| `limey` (Air / VOC) | bg `#3D5C2C`, fg `#FFFFFF`, sub `#CBDDB8`, ic-bg `#C8DD78`, ic-fg `#26310F` | bg `#2C4F6E`, fg `#FFFFFF`, sub `#C3D6E8`, ic-bg `#A9CDEE`, ic-fg `#0B2A44` | bg `#6E3049`, fg `#FFFFFF`, sub `#E9C5D2`, ic-bg `#F2B6C9`, ic-fg `#4A0F26` |
| `soft` (Light inside) | bg `#8DAE5F`, fg `#172409`, sub `#2E4214`, ic-bg `#1B2116`, ic-fg `#C8DD78` | bg `#6F9CC4`, fg `#0B1C2B`, sub `#1D3550`, ic-bg `#14202B`, ic-fg `#A9CDEE` | bg `#C97C9C`, fg `#2A0E19`, sub `#4F1D31`, ic-bg `#2A161E`, ic-fg `#F2B6C9` |
| `mint` (Door status) | bg `#C8DD78`, fg `#26310F`, sub `#48591F`, ic-bg `#3D5C2C`, ic-fg `#E4EFB8` | bg `#A9CDEE`, fg `#0B2A44`, sub `#2C4F6E`, ic-bg `#2C4F6E`, ic-fg `#DCEBF7` | bg `#F2B6C9`, fg `#4A0F26`, sub `#6E3049`, ic-bg `#6E3049`, ic-fg `#FBE3EA` |
| `bad` (Alert Override) | `--bad` (`#D6432C`), fg `#FFFFFF`, ic-bg `#FFFFFF`, ic-fg `#D6432C` | Same (invariant) | Same (invariant) |
| `idle` (No Data Override) | `--surface-2`, ic-bg `--surface`, ic-fg `--muted` | Theme `--surface-2` | Theme `--surface-2` |

### 2.2 Surface Nesting Rules (Critical for Adding Content)

Because FoodWarden uses **no box borders**, depth is maintained strictly through alternating surface levels:

```text
Layer 0: Page Canvas (--bg, e.g. #E9F2D2)
 ├── Layer 1: Primary Card / Panel / Input / Tab Track (--surface: #FFFFFF)
 │    ├── Layer 2: Nested Block / Input / Secondary Button / Stat Box (--surface-2, e.g. #F2F7E3)
 │    │    └── Layer 3: Interactive Row / Card inside Subblock (--surface: #FFFFFF)
 │    │         (Example: .chk and .me-line inside .subblock use #FFFFFF on #F2F7E3)
 │    └── Layer 2 (Active/Selected/Media): Soft Accent (--lime-soft, e.g. #DCEBB0)
 └── Layer 1 (Inverse): Primary CTA / Active Pill / Bottom Dock / Toast / Secret Token (--dark)
```

- **Rule of Thumb:** A secondary button (`.btn` without `.primary`) is `--surface` (`#FFFFFF`) when placed directly on `--bg` (such as page header actions), and automatically shifts to `--surface-2` (`#F2F7E3`) when nested inside a `.panel` or `.sheet` (with hover `--lime-soft`).
- **Tinted Device Cards:** When `.dev` has `.st-late` (`--soon-soft`) or `.st-off` (`--bad-soft`), its nested `.kv` block switches back to `--surface` (`#FFFFFF`) instead of `--surface-2`.

### 2.3 Drop-In `shadcn/ui` Tailwind v4 Theme (`src/styles/foodwarden-theme.css`)

Paste this into your Tailwind v4 entry CSS (`@import "tailwindcss";` + `tw-animate-css`). It maps every FoodWarden token cleanly into standard `shadcn/ui` semantic slots (`bg-background`, `bg-card`, `bg-primary`, `bg-secondary`, `text-muted-foreground`, `ring-ring`, etc.) alongside FoodWarden extension tokens (`--lime`, `--fresh`, `--soon`, `--take`).

```css
@import "tailwindcss";
@import "tw-animate-css";

@theme inline {
  /* Fonts */
  --font-sans: "Lexend", "K2D", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;

  /* Core shadcn/ui tokens */
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);

  /* FoodWarden domain & status tokens */
  --color-lime: var(--lime);
  --color-lime-foreground: var(--lime-ink);
  --color-lime-soft: var(--lime-soft);
  --color-leaf: var(--leaf);
  --color-group: var(--group);
  --color-on-dark-accent: var(--on-dark-2);
  --color-fresh: var(--fresh);
  --color-fresh-foreground: var(--on-fresh);
  --color-soon: var(--soon);
  --color-soon-foreground: var(--on-soon);
  --color-soon-soft: var(--soon-soft);
  --color-bad-soft: var(--bad-soft);
  --color-take: #E4581F;
  --color-take-hover: #C84A17;
  --color-edit-soft: #FBEFC4;
  --color-edit-ink: #8A5E00;
  --color-star-on: #F5D96B;
  --color-star-ink: #5A3D00;
  --color-line-brand: #06C755;

  /* Chart series */
  --color-chart-1: #F76707; /* Temperature */
  --color-chart-2: #1C7ED6; /* Smell / VOC */
  --color-chart-3: #C99700; /* Light / LDR */
  --color-chart-4: var(--lime);
  --color-chart-5: var(--dark);

  /* Radius scale */
  --radius-sm: 14px;
  --radius-md: 18px;
  --radius-lg: 22px;
  --radius-xl: 28px;
  --radius-2xl: 32px;
}

:root {
  color-scheme: light;

  /* FoodWarden raw palette (Green default) */
  --bg: #E9F2D2;
  --surface: #FFFFFF;
  --surface-2: #F2F7E3;
  --ink: #161A12;
  --muted-ink: #59644E;
  --lime: #B4D44E;
  --lime-ink: #1F2B08;
  --lime-soft: #DCEBB0;
  --leaf: #4E7A12;
  --dark: #161A12;
  --on-dark: #F4F9E6;
  --on-dark-2: #C9E07A;
  --rule: #D3E0B0;
  --group: #DCE3CB;
  --scrim: rgba(22, 26, 18, 0.55);

  /* Invariant status tokens */
  --fresh: #2E6B1F;
  --on-fresh: #FFFFFF;
  --soon: #F2A33A;
  --on-soon: #2B1A02;
  --soon-soft: #FCE6BF;
  --bad: #D6432C;
  --on-bad: #FFFFFF;
  --bad-soft: #FBDAD3;

  /* shadcn/ui semantic mapping */
  --background: var(--bg);
  --foreground: var(--ink);
  --card: var(--surface);
  --card-foreground: var(--ink);
  --popover: var(--surface);
  --popover-foreground: var(--ink);
  --primary: var(--dark);
  --primary-foreground: var(--on-dark);
  --secondary: var(--surface-2);
  --secondary-foreground: var(--ink);
  --muted: var(--surface-2);
  --muted-foreground: var(--muted-ink);
  --accent: var(--lime-soft);
  --accent-foreground: var(--lime-ink);
  --destructive: var(--bad);
  --destructive-foreground: var(--on-bad);
  --border: var(--rule);
  --input: var(--surface-2);
  --ring: var(--leaf);
  --radius: 22px;
}

:root[data-color="blue"] {
  --bg: #DCEAF5;
  --surface-2: #EEF5FB;
  --ink: #0F1A24;
  --muted-ink: #4E6070;
  --lime: #7CBCEB;
  --lime-ink: #0B2A44;
  --lime-soft: #C6DDF1;
  --leaf: #1F5E8F;
  --dark: #0F1A24;
  --on-dark: #EEF5FB;
  --on-dark-2: #A9CDEE;
  --rule: #B9CFE2;
  --group: #D3DEE8;
}

:root[data-color="pink"] {
  --bg: #F6E3E8;
  --surface-2: #FBF1F3;
  --ink: #24141A;
  --muted-ink: #6E5560;
  --lime: #F29BB7;
  --lime-ink: #4A0F26;
  --lime-soft: #F4CCD8;
  --leaf: #A8385F;
  --dark: #24141A;
  --on-dark: #FBF1F3;
  --on-dark-2: #F2B6C9;
  --rule: #E6C3CE;
  --group: #EAD8DE;
}

@layer base {
  body {
    background-color: var(--background);
    color: var(--foreground);
    font-family: var(--font-sans);
    font-size: 16px;
    line-height: 1.55;
  }
  :focus-visible {
    outline: 3px solid var(--ring);
    outline-offset: 2px;
    border-radius: 10px;
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition: none !important;
      animation: none !important;
    }
  }
}
```

---

## 3. Typography, Spacing, Radii & Responsive Grid

### 3.1 Typography Scale

- **Primary Sans (`--f-body`):** `"Lexend", "K2D", system-ui, -apple-system, "Segoe UI", sans-serif` (`Lexend` weights `400, 500, 600, 700`; `K2D` weights `400, 500, 600, 700` for Thai script; install via `@fontsource/lexend` and `@fontsource/k2d` or Google Fonts).
- **Monospace (`--f-mono`):** `"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace` (`400, 500`).

| Role | Size (Desktop → Mobile `<=720px`) | Weight | Line Height | Tracking / Style |
| :--- | :--- | :--- | :--- | :--- |
| Login Hero `h1` | `clamp(2rem, 4.5vw, 3.1rem)` (32px–49.6px) | `700` | `1.12` | `text-wrap: balance`, `max-width: 15ch` |
| Page Title `h1` | `2rem` (32px) → `1.65rem` (26.4px) | `700` | `1.2` | `-0.01em`, `text-wrap: balance` |
| Section Title `.inv-title` | `1.6rem` (25.6px) | `700` | `1.2` | `-0.01em` |
| Sheet Heading `.sheet h2` | `1.45rem` (23.2px) | `700` | `1.2` | `padding-right: 52px` (clears `.sheet-x`) |
| Panel Heading `h2` | `1.2rem` (19.2px) | `600` | `1.2` | `text-wrap: balance` |
| Subblock Heading `h3` | `1rem` (16px) | `600` | `1.2` | `text-wrap: balance` |
| KPI Hero Value `.mini-v` | `1.45rem` → `1.3rem` | `700` | `1.15` | `tabular-nums`, single-line ellipsis |
| Body Copy | `1rem` (16px) | `400–500` | `1.55` | `var(--ink)` |
| Food Item Title `.item-name` | `1.08rem` → `1.04rem` | `600` | `1.3` | `.nm-t` truncated + inline `×N` badge |
| Secondary / Subtitle `.sub` | `0.92rem` (14.72px) | `400–500` | `1.55` | `var(--muted)` |
| Status Pill `.pill` | `0.82rem` (13.12px) | `600` | `1.55` | `whitespace-nowrap` |
| Micro Label `.stat .k`, `.cst-s small` | `0.76rem–0.8rem` | `500` | `1.25` | `var(--muted)` |
| Monospace Token / Device ID | `0.88rem` (`.token`) / `0.78rem` (`.tn-id`) | `400–500` | `1.4` | `--f-mono` |
| Numeric Rule (`.num`) | — | — | — | `font-variant-numeric: tabular-nums` on all telemetry, counts, dates, steppers |

### 3.2 Border-Radius & Spacing System

| Radius Value | Tailwind Class | Assigned Components |
| :--- | :--- | :--- |
| `999px` | `rounded-full` | Buttons (`.btn`, `.gbtn`), pills (`.pill`, `.chip-demo`), chips (`.chip`, `.catstar`), search bar (`.search`), `.devbar`, `.tabs` & `.seg` tracks, `.selbar` (desktop), `.toast`, `.switch`, circular avatars/steppers/close/star buttons |
| `32px` | `rounded-[32px]` | Login hero card & `.signin-card` |
| `28px` | `rounded-[28px]` | `.sheet` modal (`rounded-t-[28px] rounded-b-none` on mobile `<=720px`) |
| `24px 24px 0 0` | `rounded-t-[24px]` | Fixed mobile bottom dock `.bnav`, mobile `.selbar` (`rounded-[24px]`) |
| `22px` (`--r`) | `rounded-[22px]` | `.panel`, `.fcard`, `.mini`, `.alert`, `.dev-ok`, `.item` (desktop), `.photo-box`, `.d-photo`, `.fgroup` |
| `20px` | `rounded-[20px]` | `.dev`, `.tile`, `.favcat`, mobile `.item` |
| `18px` | `rounded-[18px]` | `.ddm` popover, `.conn`, `.subblock`, `.d-exp` |
| `16px` | `rounded-[16px]` | `.thumb` (desktop), `.cat-btn`, `.tp`, `.token`, `.confirm`, `.copies li`, `.me-line` |
| `14px` (`--r-sm`) | `rounded-[14px]` | `.field`, `.ibtn` (desktop), `.stat`, `.kv`, `.cst`, `.inc-list li`, `.chk`, `.code`, `.ctip`, mobile `.thumb`, `.tile-img` |
| `12px` | `rounded-[12px]` | `.brand` mark, `.conn-ic`, `.fg-e`, `.ddi`, `.ibtn.sm`, mobile `.ibtn`, `.copies .thumb` |
| `8px` / `6px` | `rounded-lg` / `rounded-md` | `.qty-badge` (`8px`), `.tn-id` (`6px`) |

### 3.3 Containers & Breakpoints

- **Main Container (`.wrap`):** `max-width: 1120px`, `margin: 0 auto`, horizontal padding `max(16px, env(safe-area-inset-left/right))`. Main content stack uses `display: flex; flex-direction: column; gap: 16px`, `padding-block: 12px 80px` (`110px` on `<=720px`, `140px`/`200px` when `.selecting`).
- **Narrow Containers:** `.settings` (`max-width: 780px`, `gap: 14px`), `.sheet` (`max-width: 540px`, `padding: 24px`, `gap: 18px`), `.line-chat` (`max-width: 420px`).
- **Breakpoints:**
  - `<= 940px`: `.login` and `.two` collapse from 2 columns to 1 column.
  - `<= 720px`: `.tabs` hides and `.bnav` appears; `.minis` changes from `4` cols to `2` cols; `.overlay` switches from centered modal to bottom sheet (`align-items: flex-end; padding: 0`); `.filters` turns into horizontal scroll strips (`.fgrp` with `overflow-x: auto`); `.item` drops `.item-exp` and moves status pill inline inside 2-row `.item-txt`; `.sers` becomes 3-col equal grid; `.panel` padding drops from `20px` to `16px`.
  - `<= 460px`: `.sheet .grid2` collapses to 1 column; `.cat-grid` drops from 5 columns to 4 columns; header brand & language buttons tighten slightly.

---

## 4. Iconography & Data Formatting

### 4.1 `lucide-react` Mapping (`24×24`, `strokeWidth={2}`, `strokeLinecap="round"`, `strokeLinejoin="round"`)

| Prototype Key | Visual Meaning | `lucide-react` Component | Size Context |
| :--- | :--- | :--- | :--- |
| `thermo` | Temperature KPI | `Thermometer` | `24px` in `.mini-ic` |
| `air` | Air / VOC KPI | `Wind` | `24px` in `.mini-ic` |
| `sun` | Light / LDR KPI | `Sun` | `24px` in `.mini-ic` |
| `door` | Door status / Door chart | `Refrigerator` (or custom 2-door SVG) | `24px` |
| `camera` | Gateway node `C0` / Photo CTA | `Camera` | `28px` (topology), `22px` (`.conn-ic`), `20px` (`.btn`) |
| `sensor` | Fridge sensor node `F0` | `Radio` / `Wifi` | `28px` |
| `closer` | Door closer node `D0` | Custom door-arm SVG or `DoorClosed` | `28px` |
| `food` | Food nav tab | `Soup` / `Utensils` | `20px` (`.tabs`), `24px` (`.bnav`) |
| `chart` | Charts nav tab | `BarChart3` | `20px` / `24px` |
| `tree` | Devices nav tab / Devbar | `Network` | `20px` / `24px` |
| `gear` | Settings nav tab | `Settings` | `20px` / `24px` |
| `plus`, `x`, `check`, `pencil`, `trash` | Core CRUD actions | `Plus`, `X`, `Check`, `Pencil`, `Trash2` | `20px` (`.btn`), `22px` (`.ibtn`), `18px` (`.ibtn.sm`) |
| `warn` | Alert / Degraded device | `AlertTriangle` | `24px` (`.alert`), `20px` (`.dev-mk`) |
| `image` | Photo dropzone placeholder | `Image` | `24px` |
| `chat`, `spark`, `chev`, `bell` | LINE, Gemini, Chevron, Bell | `MessageSquare`, `Sparkles`, `ChevronRight`, `Bell` | `18px–22px` |
| `star` / `starf` | Favorite toggle | `Star` (outline vs `fill="currentColor"`) | `17px–26px` |
| `selc` | Bulk select toggle | `CheckCircle2` | `20px` |
| Brand Mark (`MARK`) | App logo in header | Custom 28×28 Fridge SVG in `36×36` `rounded-[12px]` `--dark` box with `--lime` foreground | `36×36` (`.brand svg`) |

### 4.2 Food Categories, YOLO Sample Crops & Locale Formatting

- **10 Fixed Food Categories (`CATS`):**

| ID | Emoji | Short (`en`) | Short (`th`) | Full (`th`) |
| :--- | :--- | :--- | :--- | :--- |
| `Dairy` | 🥛 | Dairy | นม | นมและผลิตภัณฑ์นม |
| `Produce` | 🥬 | Veg & fruit | ผักผลไม้ | ผักและผลไม้ |
| `Meat` | 🥩 | Meat | เนื้อ | เนื้อสัตว์ |
| `Seafood` | 🦐 | Seafood | ทะเล | อาหารทะเล |
| `Beverage` | 🧃 | Drinks | เครื่องดื่ม | เครื่องดื่ม |
| `Condiments` | 🧂 | Sauces | ซอส | เครื่องปรุงและซอส |
| `Leftovers` | 🍱 | Leftovers | กับข้าว | อาหารปรุงสุก / ของเหลือ |
| `Bakery` | 🍞 | Bread | ขนมปัง | เบเกอรี่และขนมปัง |
| `Snacks` | 🍪 | Snacks | ขนม | ขนมขบเคี้ยว |
| `Other` | 📦 | Other | อื่นๆ | อื่นๆ |

- **Locale & Calendar Rules:** When `lang === "th"`, dates use `"th-TH-u-ca-buddhist"` (Buddhist Era years, e.g., `2569`), while `24h` time uses `hour12: false`. Thai text uses `K2D` fallback automatically via `"Lexend", "K2D", ...`.
- **YOLO Sample Crop Aesthetic:** Camera-ingested photos display a 4:3 crop with a `#B4D44E` 4px detection box, a `#B4D44E` top tag (`<name_en> <confidence>` in `IBM Plex Mono` `#04241A`), and bottom-left white monospace node/timestamp (`C0 YYYY-MM-DD HH:mm`).

---

## 5. Page Layouts & Visual Reference

### 5.1 Login Page (`#login`)

![Login page desktop](images/pages/page-01-login-desktop.png)

- **Layout:** Minimal top bar (Brand mark + `"Prototype · sample data"` amber badge; no avatar, no fridge bar, no bottom nav). Below, `.login` is a `1.1fr : 0.9fr` 2-column grid (`gap: 24px`, `padding-block: 24px`; collapses to 1 column at `<= 940px`).
- **Left Value Card:** `--lime` background, `--lime-ink` text, `rounded-[32px]`, `padding: clamp(24px, 5vw, 48px)`. Hero `h1` (`clamp(2rem, 4.5vw, 3.1rem)`, `max-width: 15ch`), lead paragraph (`1.08rem`, `max-width: 44ch`), and 4 feature bullets with `10×10` solid `--lime-ink` circles.
- **Right Auth Card (`.signin-card`):** `--dark` background, `--on-dark` text, `rounded-[32px]`, centered flex column with `h2` (`1.6rem`), full-width `58px`-tall white `.gbtn` pill (`hover:bg-lime`), and `#B9C4A6` helper subtext.

### 5.2 Multi-Fridge Hub (`#fridges`)

![Fridge hub desktop](images/pages/page-02-hub-desktop.png)

- **Layout:** Top header shows Brand + Demo pill + User avatar (`Sign out`). No `.fridge-bar` and no `.bnav`.
- **Page Head:** Left-aligned `h1` + subtitle; right-aligned `.inv-acts` (`Select` white pill button + `+ Add a fridge` dark primary pill button).
- **Card Grid (`.hub-grid`):** `grid-template-columns: repeat(auto-fill, minmax(280px, 1fr))`, `gap: 14px`.
- **Hub Selecting Mode:** Clicking `Select` swaps actions to `Select all` + `✓ Done`, activates `.is-sel` on owned cards, dims non-owner cards (`.locked` `opacity: 0.5`), and reveals the bottom dark `.selbar` (`Edit` + `Delete`).

### 5.3 Food Dashboard (`#dashboard`)

| Desktop Default (`Home kitchen`) | Desktop Alert State (`Dorm room 412`) |
| :---: | :---: |
| ![Food dashboard desktop](images/pages/page-03-food-desktop.png) | ![Food dashboard alerts](images/pages/page-04-food-alerts-desktop.png) |

| Favorites Shelf View | Bulk Select Mode | Mobile Viewport (`390×844`) |
| :---: | :---: | :---: |
| ![Food favorites view](images/pages/page-05-food-favorites-desktop.png) | ![Food bulk selecting mode](images/pages/page-06-food-selecting-desktop.png) | ![Food dashboard mobile](images/pages/page-07-food-mobile.png) |

- **Vertical Flow (`gap: 16px`):**
  1. `.page-head`: Fridge `<h1>` + expiry summary `.pill` badges (`expired`, `soon`, or single `fresh` pill when clear).
  2. Conditional `.alert` banner(s) when `tel.voc > 250` or `tel.temp > 8`.
  3. `.minis`: 4-tile telemetry sparkline bento grid (`dark`, `limey`, `soft`, `mint` — switching to `--bad` crimson on threshold breach). Clicking each tile deep-links to `#analytics` (focused on that sensor) or `#devices` (`D0` expanded).
  4. `.devbar`: Full-width white pill device health bar linking to `#devices`.
  5. `.inv` section (`gap: 12px`): Heading + `Select` / `+ Add food` buttons → `.search` pill input → `.filters` (`Show` & `Sort` groups) → `.inv-list` stacked FEFO cards (or `.favwrap` shelf grid when `★ Favorites` is active).

### 5.4 Charts / Analytics (`#analytics`)

![Charts analytics page](images/pages/page-08-charts-desktop.png)

- **Layout:** `.page-head` with right-aligned `.seg` time-range pill switcher (`1 hour | Today | Week | Month`). Below, `#ch-main` full-width `.panel` containing the interactive multi-series sensor combo chart with scrubber tooltip and per-series `.cstats` strips, followed by a `.two` (`1fr 1fr`, `gap: 14px`) bottom row with `#ch-door` 7-day bar chart on the left and `Door problems` `.inc-list` on the right.

### 5.5 Devices (`#devices`)

| All Healthy (`Home kitchen`) | Degraded (`Dorm room 412`) |
| :---: | :---: |
| ![Devices healthy desktop](images/pages/page-09-devices-desktop.png) | ![Devices degraded desktop](images/pages/page-10-devices-degraded-desktop.png) |

- **Layout:** `.page-head` → `.dev-ok` green banner (or `.alert.warn` amber banner) → `.panel.fp-wrap` interactive SVG fridge diagram + status dot legend → `.devs` stack of expandable `.dev` accordion rows (`C0` Camera, `F0` Fridge sensor, `D0` Door closer). On navigation to `#devices`, the first unhealthy device auto-expands.

### 5.6 Settings (`#manage`) & Theme / Locale Variations

| Settings (Owner View) | Blue Theme + Thai (`data-color="blue"`, `lang="th"`) | Pink Theme (`data-color="pink"`) |
| :---: | :---: | :---: |
| ![Settings owner page](images/pages/page-11-settings-owner-desktop.png) | ![Blue theme Thai](images/pages/page-12-theme-blue-thai.png) | ![Pink theme English](images/pages/page-13-theme-pink.png) |

- **Settings Layout (`.settings`, `max-width: 780px`):**
  - **Owner sees 6 panels:** (1) Fridge name, (2) Family & friends (avatar rows + invite form), (3) Connections accordion (LINE group, Camera key `.token`, Gemini key), (4) Display (3-up Language & Color Theme pickers), (5) Notifications (My LINE pairing, Morning summary time + switch, Instant alerts checkboxes), (6) Delete this fridge (`.danger-zone`).
  - **Member sees only:** Display + Notifications + muted explanatory footer (`"Only the owner can change the fridge name, members and connections."`).

---

## 6. Component Library (`shadcn/ui` Specs & Visual Specimens)

### 6.1 Navigation Shell: Header, Fridge Bar & Mobile Dock

| Desktop Header + Fridge Sub-Nav | Mobile Fixed Bottom Dock (`<=720px`) |
| :---: | :---: |
| ![Header and fridge bar](images/components/comp-01-header-and-nav.png) | ![Mobile bottom nav](images/components/comp-02-mobile-bottom-nav.png) |

- **Anatomy & Rules:**
  - `.top` sits flush on `--bg` (`z-index: 20`, no border-bottom). Row 1 (`.top-in`, `min-height: 64px`, `padding-block: 10px`) houses `.brand` (`36×36` `--dark` rounded-12 mark + `1.2rem` `700` `"FoodWarden"`), `.chip-demo` (`#F2A33A` pill — drops full-width to `order: 10` on `<=720px`), `.spacer`, and `.user` (`38×38` `--lime` avatar circle + `"Sign out"`, text hidden `<=720px`).
  - Row 2 (`.fridge-bar`, shown on fridge-scoped routes) holds `‹ All fridges` back link, `#fridge-select` pill `<Select>` (`bg-card rounded-full min-h-[44px] font-semibold`), and desktop `TabsList` (`.tabs`: `bg-card rounded-full p-1 gap-1`, active tab in `bg-primary text-primary-foreground rounded-full px-4 py-[9px]`).
  - **Mobile Bottom Dock (`.bnav`, `<=720px`):** Fixed bottom `bg-[var(--dark)] rounded-t-[24px] pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))]`, 4 equal `flex-1` vertical items (`min-h-[62px]`, `text-[0.8rem]`). Inactive items use `#9FAA8F`; active item highlights only the icon pill (`w-[46px] h-[30px] px-[11px] py-[3px] rounded-full bg-[var(--lime)] text-[var(--lime-ink)]`) with label in `--on-dark`.
- **`shadcn/ui` Implementation (`Tabs` + `Select`):**
  - Style `TabsList` as `h-auto rounded-full bg-card p-1 gap-1 border-0` and `TabsTrigger` as `rounded-full px-4 py-2 text-base font-semibold text-muted-foreground data-[active]:bg-primary data-[active]:text-primary-foreground data-[active]:shadow-none`.
  - Style `SelectTrigger` as `min-h-[44px] rounded-full border-0 bg-card px-[18px] pr-4 font-semibold text-foreground shadow-none`.

---

### 6.2 Buttons & Action Primitives

![Buttons and actions specimen](images/components/comp-03-buttons-and-actions.png)

- **Key Surface-Aware Rule:** Default neutral `.btn` is `#FFFFFF` when placed on `--bg`, and `--surface-2` (`#F2F7E3`) when placed inside `.panel` or `.sheet` (`hover: --lime-soft`).
- **Semantic Split Between Take-Out vs. Delete:**
  - `.btn.take-solid` (`#E4581F`) = removing/consuming food from inventory (reversible via Undo toast).
  - `.btn.danger-solid` (`#D6432C`) = irreversible destructive operations (deleting a fridge, regenerating a camera key).
- **`shadcn/ui` `buttonVariants` (`cva`) Recipe:**

```ts
import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border-0 font-semibold whitespace-nowrap transition-[background-color,filter] outline-none select-none cursor-pointer focus-visible:outline-[3px] focus-visible:outline-ring focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        // Use on --bg canvas (white pill); inside panels/sheets pass surface="nested" or variant="secondary"
        default: "bg-card text-foreground hover:bg-secondary",
        secondary: "bg-secondary text-foreground hover:bg-accent",
        primary:
          "bg-primary text-primary-foreground hover:brightness-125 [&_svg]:text-[var(--lime)]",
        take: "bg-[#E4581F] text-white hover:bg-[#C84A17] [&_svg]:text-white",
        destructive: "bg-destructive text-white hover:brightness-110",
        dangerGhost:
          "bg-secondary text-destructive hover:bg-[var(--bad-soft)]",
        lime: "bg-[var(--lime)] text-[var(--lime-ink)] hover:brightness-95",
        google:
          "bg-white text-[#161A12] hover:bg-[var(--lime)] hover:text-[var(--lime-ink)]",
        link: "rounded-none bg-transparent px-0 text-destructive underline underline-offset-3 hover:opacity-80",
        iconEdit:
          "rounded-[14px] bg-[#FBEFC4] text-[#8A5E00] hover:bg-[#F5D96B] hover:text-[#4A3300]",
        iconDelete:
          "rounded-[14px] bg-[var(--bad-soft)] text-destructive hover:bg-destructive hover:text-white",
      },
      size: {
        default: "min-h-[46px] px-[18px] py-[10px] text-base",
        big: "min-h-[54px] px-[22px] py-[13px] text-[1.05rem]",
        sm: "min-h-[40px] px-[14px] py-[6px] text-[0.9rem]",
        google: "min-h-[58px] px-5 py-[14px] text-[1.08rem]",
        icon: "size-[46px] rounded-[14px] [&_svg]:size-[22px]",
        "icon-sm": "size-[38px] rounded-[12px] [&_svg]:size-[18px]",
        close:
          "size-[46px] rounded-full bg-secondary text-foreground hover:bg-accent [&_svg]:size-6",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
```

- **Star & Category Toggle Pills:**
  - `.starbtn` (row/tile thumbnail corner): `size-8 rounded-full bg-white/94 text-[#8E9A80] shadow-[0_1px_3px_rgba(22,26,18,.25)]` → `.on`: `bg-[#F5D96B] text-[#5A3D00]`.
  - `.favic` (detail sheet header): `size-[52px] rounded-full bg-secondary text-[#8E9A80]` → `.on`: `bg-[#F5D96B] text-[#5A3D00]`.
  - `.catstar` / `.catstar.sm`: `min-h-10` (or `min-h-[34px] text-[0.8rem]`) pill, `bg-card text-muted-foreground` → `.on`: `bg-[#F5D96B] text-[#5A3D00]`.

---

### 6.3 Status Pills, Dots, Alerts & Devbar

![Badges, dots, alerts and devbar specimen](images/components/comp-04-badges-alerts-devbar.png)

- **`shadcn/ui` `Badge` (`badgeVariants`) & `Alert` (`alertVariants`):**
  - Pills (`rounded-full px-[11px] py-1 text-[0.82rem] font-semibold gap-[5px]`):
    - `fresh` / `ok`: `bg-[var(--fresh)] text-white`
    - `soon` / `late`: `bg-[var(--soon)] text-[var(--on-soon)]`
    - `expired` / `bad` / `off`: `bg-[var(--bad)] text-white`
    - `accent`: `bg-[var(--lime)] text-[var(--lime-ink)]`
    - `neutral` / `unknown`: `bg-secondary text-muted-foreground`
  - Status Dots (`.dot`): `size-[10px] rounded-full shrink-0` (`on`/`ok` `--fresh`, `warn`/`late` `--soon`, `bad`/`off` `--bad`, default `--muted-ink`).
  - Alerts (`Alert` with `border-0 rounded-[22px] px-[18px] py-4 flex items-start gap-3`):
    - Critical (`.alert`): `bg-[var(--bad)] text-white`
    - Warning (`.alert.warn`): `bg-[var(--soon)] text-[var(--on-soon)]`
    - All-OK (`.dev-ok`): `bg-[var(--fresh)] text-white font-semibold`
    - Autofill Notice (`.autofill`): `rounded-[14px] bg-[var(--lime-soft)] text-[var(--lime-ink)] px-[14px] py-3 text-[0.92rem] font-medium`
  - `.devbar`: Full-width link pill (`rounded-full bg-card px-5 py-3 hover:bg-[var(--lime-soft)] font-medium`), status dot + tree icon + truncated text + right-aligned `"See devices ›"`.

---

### 6.4 KPI Telemetry Sparkline Bento Tiles (`.minis`)

![KPI sparkline tiles](images/components/comp-05-kpi-sparkline-tiles.png)

- **Grid & Anatomy:** `grid-cols-4` on desktop (`grid-cols-2` on `<=720px`), `gap-3`. Each `.mini` tile is an anchor/div with `rounded-[22px] p-[14px]` (`12px` on mobile), `display: grid; grid-template-columns: auto minmax(0,1fr); column-gap: 10px`:
  - `.mini-ic`: `grid-row: 1 / 3`, `size-[44px]` (`38px` mobile), `rounded-full`, `bg-[var(--t-ic-bg)] text-[var(--t-ic-fg)]`.
  - `.mini-v`: `1.45rem` (`1.3rem` mobile) `font-bold tabular-nums leading-[1.15]` + `<small>` unit (`0.8rem font-medium text-[var(--t-sub)]`).
  - `.mini-k`: `0.84rem text-[var(--t-sub)] truncate` with leading `<b>` status word in `var(--t-fg)`.
  - `.spark`: Full-width `col-span-full mt-[10px] h-7` SVG (`viewBox="0 0 120 26" preserveAspectRatio="none"`), last 48 points (`24h` series), `stroke-width: 2`, `vector-effect: non-scaling-stroke`, dashed threshold `.lim` (`stroke-dasharray: 3 4; opacity: 0.55`).
  - Door tile replaces sparkline with `.mini-foot` (`h-7 flex items-center text-[0.8rem]`).
- **Tonal Progression:** Tiles deliberately step from darkest (`dark`) → deep (`limey`) → medium (`soft`) → brightest (`mint`) left-to-right; if `temp > 8` or `voc > 250`, that tile flips to `.bad` (`#D6432C` crimson).

---

### 6.5 Hub Fridge Cards (`.fcard`)

![Hub fridge cards specimen](images/components/comp-06-hub-fridge-cards.png)

- **`shadcn/ui` Mapping (`Card` button):** `rounded-[22px] border-0 bg-card p-5 text-left flex flex-col gap-4 transition-transform hover:-translate-y-0.5`.
- **Anatomy:** Top row with `h2` name + device status `.status-line`, right-aligned role `.pill` (`accent` for Owner, `neutral` for Member), optional `.selbox` (`size-9 rounded-full bg-secondary`, turns `bg-primary text-[var(--lime)]` when `.is-sel`). Bottom `.fcard-stats` is a 3-column grid (`gap-2`) of `rounded-[14px] bg-secondary p-[10px]` stat boxes (`Temp`, `Foods`, `Eat soon`, with `1.35rem font-semibold tabular-nums`; `.v.bad` red when `temp > 8`, `.v.warn` amber when `soon > 0`).
- **States:** `.is-sel` switches card bg to `--lime-soft`; `.locked` dims non-owned fridges to `opacity-50` during hub bulk edit.

---

### 6.6 Search, Filter Popover & Sort Controls

![Search and filter bar with open popover](images/components/comp-07-search-filter-bar.png)

- **Search Bar (`Input`):** `rounded-full border-0 bg-card min-h-[52px] px-5 py-3 text-base placeholder:text-muted-foreground`.
- **Filter Chips & Dropdowns (`.filters`):**
  - `.chip`: `min-h-[42px] rounded-full bg-card px-[14px] py-[7px] text-[0.92rem] font-medium` → `aria-pressed="true"` switches to `bg-primary text-primary-foreground` (star inside `.fav-chip` turns `#F5D96B` when active, `#C98A00` when inactive).
  - `.pickbtn` (`.dd` trigger): `min-h-[42px] rounded-full bg-card pl-[18px] pr-[46px] font-semibold` with custom chevron; when filter selections exist (`.on`), flips to `bg-primary text-primary-foreground` with white chevron and appends `· N` count.
  - **`Popover` + `Checkbox` Menu (`.ddm`):** `w-[260px] rounded-[18px] bg-popover p-2 shadow-[0_0_0_2px_var(--dark),0_12px_28px_rgba(22,26,18,.18)]` (full-width on `<=720px`). Items `.ddi` are `min-h-[46px] rounded-[12px] px-[10px] py-2 gap-[10px] hover:bg-secondary` with `22×22` checkboxes (`accent-color: #161A12`), followed by a `border-t-2 border-secondary` footer with `Clear` and `Done` (`sm`) buttons.

---

### 6.7 Food Inventory Cards (Desktop & Mobile)

| Desktop Food Card Variants | Mobile Compact Layout (`390px`) |
| :---: | :---: |
| ![Food item cards desktop](images/components/comp-08-food-item-cards.png) | ![Food item cards mobile](images/components/comp-08b-food-item-mobile.png) |

- **Desktop `.item` (`>720px`):** `rounded-[22px] bg-card p-[8px_10px_8px_8px] flex items-center gap-2 relative`.
  - `.starbtn` (`32×32`) overlaps top-left corner (`left: 4px; top: 4px`).
  - `.thumb`: `62×62 rounded-[16px] bg-[var(--lime-soft)]` with YOLO photo or `1.9rem` emoji, plus bottom-right `.qty-badge` (`bg-primary text-primary-foreground text-[0.75rem] font-bold rounded-[8px] px-1.5 leading-[1.6]`).
  - `.item-open`: Clickable grid (`auto minmax(0,1fr) auto`) with title (`1.08rem font-semibold`, `.nm-t` truncated + `.x` muted count `×3`), category line (`0.88rem text-muted-foreground`), and right-aligned `.item-exp` stack (status `.pill` + `.rel` expiry text).
  - `.item-btns`: `46×46` `.ibtn.edit` + `.ibtn.del`.
- **Mobile `.item` (`<=720px`):** `rounded-[20px] p-[10px]`, hides `.item-exp`, makes `.thumb` `64×64 rounded-[14px]`, shrinks `.ibtn` to `38×38 rounded-[12px]`, and converts `.item-txt` into a 2-column × 2-row grid (`item-name` spanning row 1; category label col 1 row 2; compact `.item-st` status pill showing relative expiry col 2 row 2).
- **Special States:** `.item.is-sel` (`bg-[var(--lime-soft)]` + `36×36` dark `.selbox` check), `.item.out` (`bg-secondary`, `opacity-60` title/thumb, gold `.ibtn.star` toggle).

---

### 6.8 Favorites Category Shelf & Tiles

![Favorites shelf group](images/components/comp-09-favorites-shelf-group.png)

- **Grid & Group Container:** `.favwrap` uses `grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-3`. Each `.fgroup` is `rounded-[22px] bg-[var(--group)] px-3 py-1.5 overflow-hidden`.
- **Collapsible Header (`.fg-h`):** Trigger `.fg-tog` (`min-h-[44px] font-bold`) with `38×38` white `.fg-e` emoji box (`rounded-[12px]`), category name, dark count pill `.fg-c` (`rounded-full bg-primary text-primary-foreground text-[0.78rem] px-2`), rotating chevron, plus right-aligned `.catstar.sm` ("Whole type" favorite pill).
- **Horizontal Snap Shelf (`.shelf`):** `flex gap-[10px] overflow-x-auto snap-x snap-proximity scrollbar-none`. Each `.tile` is `w-[140px] shrink-0 rounded-[20px] bg-card` with `1:1` `.tile-img` (`rounded-[14px]`), `.starbtn` (`left: 12px; top: 12px`), 2-line clamped `.tile-n` (`min-h-[2.6em]`), and status `.pill` (`relExp`). Dimmed `.tile.gone` (`opacity-50` image/name) displays out-of-stock favorites (`Out`).
- **Note for `shadcn/ui` Recreation:** In the prototype HTML, very long status strings inside the `140px` tile (`"Expired yesterday"`) clip slightly at the right edge because `.pill` uses `white-space: nowrap` without `block truncate`. In `shadcn/ui`, add `max-w-full truncate` on the tile badge so long strings truncate cleanly with `…`.

---

### 6.9 Bulk Selection Floating Bar & Undo Toast

![Bulk selbar and undo toast](images/components/comp-10-bulk-selbar-and-toast.png)

| Toast In Live Context |
| :---: |
| ![Toast over dashboard](images/modals/modal-08-toast-undo.png) |

- **Floating Selection Bar (`.selbar`):** `fixed left-1/2 -translate-x-1/2 bottom-[calc(16px+env(safe-area-inset-bottom))]` (`bottom-[92px+safe-area]` on mobile `<=720px` above `.bnav`), `z-40 w-[min(640px,calc(100%-32px))] rounded-full` (`rounded-[24px]` on mobile) `bg-primary text-primary-foreground p-[8px_8px_8px_22px] flex items-center gap-2`. Holds `.cnt` count + `.btn.lime` (`Edit`) + `.btn.take-solid` (`Take out`, or `.btn` red `Delete` on Hub).
- **`Sonner` / Toast (`.toast`):** Centered bottom dark pill (`z-60 rounded-full bg-primary text-primary-foreground px-3 pl-5 py-2.5 flex items-center gap-3`) with bold action title + truncated `.tname` subtitle and `--lime` pill `Undo` action (`min-h-[38px] font-bold`). Auto-dismisses in `2.6s` (`6.0s` when Undo is present). When `.selbar` is active (`body.selecting`), toast rises to `bottom: calc(92px + safe-area)` (`164px` on mobile).

---

### 6.10 Multi-Series Sensor Chart, Scrubber & Door Flags

![Multi-series sensor chart system](images/components/comp-11-combo-chart-system.png)

*(See also `page-08-charts-desktop.png` above for the active pointer-move crosshair `.xhair` and dark floating `.ctip` tooltip.)*

- **Segmented Range Switcher (`.seg`):** `inline-flex rounded-full bg-card p-1 gap-0.5` (full-width `flex` on `<=720px`); active range button uses `bg-primary text-primary-foreground rounded-full min-h-[42px] px-4 font-semibold`.
- **Series Highlight Track (`.sers`):** `inline-flex rounded-full bg-secondary p-1 gap-1` (3-col equal grid on `<=720px`). Pressing a series pill adds/removes it from `focus` set (dimming unfocused polylines to `#C3C8BF`, `stroke-width: 1.8`, and `.cst` summary rows to `opacity: 0.55`).
- **Piecewise Normalized Threshold Geometry (Exact Math from Prototype):**
  All 3 sensors share one normalized vertical canvas (`Tp = 34`, `B = 30`, `ih = H - Tp - B`, `bot = Tp + ih`), pinning every sensor's danger threshold (`lim`: Temp `8 °C`, VOC `250`, Light `200`) to a single horizontal dashed red line at **`70%` height (`yl = bot - 0.7 * ih`)**:
  - If `v <= lim`: `y = bot - (v / lim) * 0.7 * ih`
  - If `v > lim`: `y = bot - 0.7 * ih - ((v - lim) / (max - lim)) * 0.3 * ih` (where `max` is Temp `12`, VOC `350`, Light `1600`).
  - Top 30% zone (`Tp` to `yl`) carries a translucent red danger band (`.band`: `fill: var(--bad); opacity: 0.08`).
- **Door Event Tags (`.dtag`):** Plotted along the top (`y = 4`, `h = 20`, `rx = 10`) with vertical dashed guide lines down to `bot`: `SUCCESS` in `--dark`, problems (`OBSTRUCTION_ERROR`, `ABORTED`, `TIMEOUT_ERROR`, etc.) in `--bad`. Nearby overlapping tags gracefully collapse to `r = 4` dots. Clicking any tag smooth-scrolls to `#ch-door` and plays `.flash`.
- **Pointer Scrubber (`.xhair` + `.ctip`):** `touch-action: pan-y`; hover/drag snaps to nearest point index, renders vertical `--ink` hairline + colored circle markers with `--surface` 2.5px stroke, and positions floating `.ctip` dark card (`rounded-[14px] bg-primary text-primary-foreground px-3 py-2 shadow-[0_6px_18px_rgba(0,0,0,.18)]`) flipping left if near right edge. Values above `lim` highlight in `#FF8A75`.
- **Per-Series Metric Strips (`.cstats` / `.cst`):** Recessed `rounded-[14px] bg-secondary px-3 py-2.5` rows displaying `Average`, `Highest` (red if `> lim`), and `Time too high` (or `Times opened` / `Total time open` for Light).

---

### 6.11 Door Openings Bar Chart & Incidents List

![Door bar chart and incidents](images/components/comp-12-door-bar-chart-and-incidents.png)

- **Bar Chart Card (`#ch-door`):** `.chart-title` header with `42×42` circular `--lime` icon badge (`--lime-ink` icon) → 3 `.stats` tiles (`rounded-[14px] bg-secondary px-[14px] py-[10px]`) → 7-day SVG `barChart` (`rx="4"`, `bw = slot * 0.56`, prior days in `--lime`, today highlighted in `--dark`, exact integer labels `13px font-semibold` centered `7px` above each bar).
- **Incidents Feed (`.inc-list`):** Vertical stack (`gap: 8px`) of `rounded-[14px] bg-secondary px-3 py-2.5` cards, each showing severity `.pill` (`bad` crimson or `soon` amber) + timestamp on top row, followed by localized diagnostic description (`0.9rem`).

---

### 6.12 Fridge Hardware Schematic SVG & Device Accordion

![Device schematic and accordion](images/components/comp-13-device-schematic-and-accordion.png)

- **Schematic Diagram (`fridgePic` SVG, `viewBox="0 0 340 280"`, `max-w-[440px]`):**
  - Stylized 2-door fridge body in `--lime-soft` (`rx="16"`), door seam in `--bg`, handles and feet in `--leaf`.
  - Clickable nodes (`.fp-dev`): `C0` Camera module on top (`--dark` housing + status-colored lens), `F0` Fridge sensor inside lower compartment (rounded rectangle + 2 radio arcs colored by state), `D0` Door closer side actuator arm on right edge.
  - Dashed `--rule` callout lines (`stroke-dasharray: 3 4`) connect to bold node name + semantic status text (`✓ OK` `--fresh`, `! Slow` `--soon`, `✕ No reply` `--bad`, `? Not seen` `#9AA58C`).
- **Device Accordion (`.devs` / `.dev`):**
  - `rounded-[20px] bg-card` (shifts to `--soon-soft` on `.st-late` and `--bad-soft` on `.st-off`).
  - Header `.dev-row` (`min-h-[64px]`): `36×36` circular `.dev-mk` status badge (`--fresh` check, `--soon` warn, `--bad` X, `--surface-2` unknown) + device title/status + relative seen time + rotating chevron.
  - Expanded `.dev-body`: Optional `.help` / `.help.bad` rounded-14 troubleshooting callout + role sentence + `.kv` 2-col key-value box (switches from `--surface-2` to `--surface` when parent `.dev` is `.st-late` or `.st-off`) with monospace `.tn-id` pill (`rounded-[6px] px-[7px] py-px text-[0.78rem] font-mono`), plus `.events` vertical dot timeline on Door closer (`D0`).

---

### 6.13 Settings Controls: Connections, Tokens, Theme Pickers & Toggles

![Settings controls specimen](images/components/comp-14-settings-controls.png)

- **Connections Accordion (`.conns` / `.conn`):** Nested `rounded-[18px] bg-secondary` cards inside a white `.panel`. Header `.conn-row` (`min-h-[66px] hover:bg-[var(--lime-soft)]`) features a `42×42` `rounded-[12px]` `--dark` icon tile (`.conn-ic`) with `--lime` icon, title + status `.dot`, and `"Manage ›"` / `"Close ⌄"` in `--leaf`.
- **Secret Token Box (`.token`):** `rounded-[16px] bg-primary text-primary-foreground px-[14px] py-3 flex items-center gap-2`. Code text uses `font-mono text-[0.88rem] text-[var(--on-dark-2)] overflow-anywhere`. Buttons inside `.token` use `bg-white/12 text-[var(--on-dark)] hover:bg-[var(--lime)] hover:text-[var(--lime-ink)]`.
- **Inline Danger Confirmation (`.confirm`):** `rounded-[16px] bg-[var(--bad-soft)] p-[14px] flex flex-col gap-3 font-medium` with `.btn.danger-solid` + neutral `.btn` (`#FFFFFF` on `--bad-soft`).
- **Language & Theme Pickers (`.theme-pick`):** 3-column grid (`gap: 8px`) of `.tp` buttons (`min-h-[56px] rounded-[16px] bg-card` inside `.subblock`; active `aria-pressed="true"` in `bg-primary text-primary-foreground`) with `26×26` circular color swatches (`.tp-sw`).
- **LINE & Notification Controls (`#notif`):**
  - `.me-line` (`bg-card rounded-[16px] p-3`) with `#06C755` LINE green `42×42` rounded-12 icon tile and red ghost `Disconnect`.
  - `.switch` (`52×30` pill toggle, `--rule` off → `--fresh` on, `24×24` white thumb sliding `3px ↔ 25px`) paired beside `<select class="pick mrow-time">` inside `.mrow`.
  - `.chk` (`min-h-[52px] rounded-[14px] bg-card px-3 py-2.5 flex items-center gap-3 mt-2.5` inside `.subblock`) with `22×22` checkboxes (`accent-color: #161A12`).

---

### 6.14 Modals (Responsive Sheets) & Form Controls

![Form controls specimen](images/components/comp-15-form-inputs-grid-stepper.png)

| Check-In Step 1 (Photo / Loading) | Check-In Step 2 (Details Form) | Food Detail (Desktop Centered) |
| :---: | :---: | :---: |
| ![Check-in Step 1](images/modals/modal-01-checkin-step1.png) | ![Check-in Step 2](images/modals/modal-02-checkin-step2.png) | ![Food detail modal](images/modals/modal-03-food-detail.png) |

| Food Detail (Mobile Bottom Drawer) | Edit Food (Multi-Piece Dates) | Confirm Take Out | Bulk Edit & Create Fridge |
| :---: | :---: | :---: | :---: |
| ![Food detail mobile sheet](images/modals/modal-03b-food-detail-mobile-sheet.png) | ![Edit food modal](images/modals/modal-04-food-edit.png) | ![Confirm take out](images/modals/modal-05-confirm-take.png) | ![Bulk edit modal](images/modals/modal-06-bulk-edit.png) |

*(Also see [Create Fridge modal](images/modals/modal-07-create-fridge.png) for single-field dialog anatomy.)*

- **`shadcn/ui` `Dialog` / `AlertDialog` Responsive Pattern:**
  - Desktop (`>720px`): Centered `max-w-[540px] w-full max-h-full overflow-auto rounded-[28px] bg-card p-6 flex flex-col gap-[18px] shadow-none ring-0 border-0` over `bg-[var(--scrim)]`.
  - Mobile (`<=720px`): Bottom drawer anchored to bottom edge (`items-end p-0` overlay; `rounded-t-[28px] rounded-b-none max-h-[92%] pb-[calc(24px+env(safe-area-inset-bottom))]`).
  - Close button `.sheet-x`: `absolute top-[14px] right-[14px] size-[46px] rounded-full bg-secondary`.
- **Form Primitives:**
  - `.field` (`Input`): `border-0 rounded-[14px] bg-secondary px-4 py-3 min-h-[50px] text-[1.02rem]` (`.invalid` switches to `bg-[var(--bad-soft)] shadow-[inset_0_0_0_2px_var(--bad)]`). Error text `.err`: `text-destructive text-[0.95rem] font-semibold`.
  - `.photo-box`: `rounded-[22px] bg-[var(--lime-soft)] min-h-[160px]` (`260px` in Step 1, `230px` when `.has`), with dark pill buttons (`.btn.sm` overridden to `bg-primary text-primary-foreground` with `--lime` icons) and full-bleed `.veil` (`bg-[rgba(22,26,18,.62)] text-white`) + `46×46` spinner (`.spin`, border `5px solid rgba(255,255,255,.3)`, `border-top-color: #B4D44E`).
  - `.cat-grid`: `grid-cols-5 gap-2` (`grid-cols-4` at `<=460px`) of `.cat-btn` (`min-h-[70px] rounded-[16px] bg-secondary py-2.5 px-0.5 text-[0.78rem] font-medium` with `1.6rem` emoji; `aria-pressed="true"` turns `bg-[var(--lime)] text-[var(--lime-ink)]`).
  - `.quick`: Flex-wrapped expiry preset `.chip` buttons (`3 days`, `1 week`, `2 weeks`, `1 month`).
  - `.stepper`: `flex items-center gap-[14px]` with `52×52` circular `--surface-2` buttons (`hover:bg-[var(--lime)]`) and `1.6rem font-bold tabular-nums` `<output>`.
- **Food Detail & Batch List:**
  - `.d-photo`: `aspect-[4/3] rounded-[22px] bg-[var(--lime-soft)]` (`#E4EAD6` when `.has`) with `object-contain` image and `.d-cap` dark top-left pill badge.
  - `.d-exp`: `rounded-[18px] px-4 py-[14px]` (`bg-[var(--lime-soft)]` fresh, `bg-[var(--soon-soft)]` soon, `bg-[var(--bad-soft)]` expired).
  - `.copies` list: `rounded-[16px] bg-secondary p-2 flex items-center gap-3` rows with `46×46 rounded-[12px]` thumb, status pill + date, check-in source + confidence, and `38×38` `.ibtn.del.sm` single-copy trash button.

---

## 7. Guide for Extending FoodWarden (Adding New Pages & Components)

### 7.1 Page Blueprint Checklist

When adding a new view (for example, a Meal Suggestions page or Energy/Savings page):

1. **Wrap in `.wrap` (`max-w-[1120px] mx-auto px-4 pt-3 pb-20 md:pb-28 flex flex-col gap-4`):** Let `.wrap`'s `16px` vertical gap space all top-level blocks instead of ad-hoc margins.
2. **Start with `.page-head`:** Put `<h1>` + optional `.status-line` pills/subtitle on the left and at most 1–2 pill action buttons (`.btn.big` + `.btn.primary.big`) or a `.seg` control on the right.
3. **Never Add Box Borders or Drop Shadows to Content Cards:** Use `rounded-[22px] bg-card p-5 border-0 shadow-none` (`.panel`) directly on `--bg`. Put nested groups inside `rounded-[18px] bg-secondary p-4` (`.subblock`).
4. **Match Action Semantics Strictly:**
   - Primary creation / save / confirm → `variant="primary"` (`--dark` fill + `--lime` icon).
   - Neutral cancel / secondary on page canvas → `variant="default"` (`#FFFFFF`), or `variant="secondary"` (`--surface-2`) inside `.panel`/`.sheet`.
   - Removing an inventory item → `variant="take"` (`#E4581F`).
   - Permanent deletion / key revocation → `variant="destructive"` (`#D6432C`).
5. **Preserve Navigation Parity:** Any new top-level fridge route should register in both desktop pill `.tabs` (`<=4–5` items max) and mobile `.bnav` (always keep icon + short 1-word Thai/English label).
6. **Honor `data-color` Theme Cascade:** Use semantic tokens (`bg-background`, `bg-card`, `bg-secondary`, `bg-[var(--lime-soft)]`, `text-[var(--leaf)]`, `bg-primary`) instead of hardcoding `#E9F2D2` or `#B4D44E`. Reserve hardcoded hexes **only** for invariant semantics (`#2E6B1F`, `#F2A33A`, `#D6432C`, `#E4581F`, `#F5D96B`, `#06C755`, and chart series `#F76707` / `#1C7ED6` / `#C99700`).

### 7.2 Legacy / Unused Artifacts in Source HTML (Do Not Copy)

Inspecting the full HTML source revealed a few older CSS rules and JS helpers left over in the prototype file that are **not rendered in the active UI** — other agents should **ignore** them unless explicitly asked to revive those features:

- `lineChart()` function (lines 1052–1066) and `.chart-legend` / `.chart .area` / `.chart .line.voc` CSS: replaced by `comboSection()` (`#ch-main`) + `barChart()` (`#ch-door`).
- `.tree` / `.tree-kids` / `.tnode` CSS (lines 255–275): legacy node-tree diagram replaced by the interactive `.fp` fridge schematic SVG + `.devs` accordion.
- `.line-chat` / `.line-bub` / `.line-preview` / `.bubble` CSS (lines 371–381, 574–575): unused LINE digest message preview CSS (not called by `notifBlock()` or `viewManage()`).
- `.hdr-sw` media rule (line 720) & `.take` class (lines 251–252): unused selector remnants.

---

## 8. Psychology-Backed Refinements & Deterministic Simulation Testing (DST)

Building on Wouter de Bres's *Product Design Psychology* and Outdata's *Deterministic Simulation Testing Is For Everyone* (`outdata.net/blog/261120`), the production React dashboard enforces the following rules:

### 8.1 Product Design Psychology Checklist

1. **Clear Signifiers on Borderless Bento Surfaces (Ch. 13 *Stop Hiding What's Clickable*):**
   - Removing card borders and drop shadows lowers visual clutter but risks making interactive elements look static. Every clickable action keeps unmistakable contrast fills (`--dark` for primary CTAs, `#E4581F` for reversible Take-out, `#D6432C` for destructive deletion, `--surface-2` / `#FBEFC4` on secondary & edit controls), pointer hover lift/tint, and `3px solid var(--leaf)` `:focus-visible` outlines.
2. **5-Second Plain-Language Comprehension (Ch. 11 & Ch. 24):**
   - Each KPI bento tile puts the plain-language safety verdict first (`"Cold enough"` / `"เย็นพอดี"`, `"Smells fine"` / `"อากาศปกติ"`, `"Shut"` / `"ปิดสนิท"`) ahead of raw numbers (`°C`, `VOC`, `LDR`), while `PageHead` immediately displays `expired` / `soon` / `fresh` summary pills.
3. **Visible Schema-Familiar Navigation (Ch. 14 *Intuitive Design Is a Lie*):**
   - Primary navigation stays visibly exposed in desktop pill `.tabs` and mobile bottom dock `.bnav` (never hidden in a hamburger menu).
4. **Defaults, FEFO & Progressive Disclosure (Ch. 12, Ch. 15, Ch. 28):**
   - Inventory defaults to FEFO (`expired -> fresh`), `AddFood` pre-fills a 1-week default with 1-tap quick-expiry chips, and technical owner settings (Gateway Bearer Token, Gemini API Key) live inside collapsible `.conn` accordions rather than cluttering daily screens.
5. **Endowed Setup Progress (Ch. 19 *Fake Progress Is Real Motivation*):**
   - The owner setup checklist starts pre-credited at Step 1 of 4 (`Fridge created ✓`, 25%) so households immediately feel underway rather than facing an empty 0% checklist.
6. **Peak-End Undo & First Failure Recovery (Ch. 18 & Ch. 30):**
   - Single-item Take-Out confirms in orange (`#E4581F`) and shows a 6-second bottom toast with an `Undo` action (`POST /api/fridges/:id/inventory`).
   - Every error, disconnect, filtered-empty, empty-fridge, or degraded-device state exposes a concrete recovery button (`Retry`, `Refresh`, `Reset filters`, `Add food`, or hardware troubleshooting tip) — zero dead-end screens.

### 8.2 Deterministic Simulation Testing (DST) Architecture

```text
+-----------------------+     seed + chaotic faults      +-------------------------------+
| Simulated Environment | -----------------------------> | Deterministic Dashboard Machine |
| (virtual clock, WS,   |   (out-of-order WS, extreme    | (pure reducer, FEFO, charts,  |
|  HTTP 500, user acts) |    telemetry, clock jumps)     |  recovery & setup selectors)  |
+-----------------------+                                +---------------+---------------+
                                                                         |
                                                                         v
                                                         +-------------------------------+
                                                         |      Invariant Oracle         |
                                                         | (FEFO accounting, monotonic   |
                                                         |  heartbeat, finite piecewise  |
                                                         |  chart Y, First Failure test) |
                                                         +-------------------------------+
```

- **Pure Core:** `server/src/state/dashboard-machine.ts` contains zero `Date.now()`, `Math.random()`, `fetch`, or `WebSocket` calls; both React UI components and DST tests execute the exact same code.
- **Run Full DST Corpus (50 seeds × 250 steps):**
  ```text
  cd server && bun run test:dst
  ```
- **Replay a Specific Seed Deterministically:**
  ```text
  cd server && DST_SEED=42 bun run test:dst
  ```

---

## 9. Calm Organic Bento v2, Rollback Flag & Full-Cycle DST (Update)

### 9.1 Calm Color Restraint & WCAG AA/AAA Audit
- Replaced saturated dark/red KPI tile walls with crisp neutral white cards (`#FFFFFF` + subtle `1px solid var(--rule)`) paired with tinted circular icon badges, reserving color strictly for status indicators (60-30-10 restraint).
- Softened all alert containers (`StatusAlert`, degraded KPI tiles, device alert accordions, door incidents) to calm tinted pastel surfaces (`--bad-surface: #FDF2F0`, `--soon-surface: #FEF8EB`, `--fresh-surface: #EFF7EA`) paired with dark WCAG AA/AAA text (`--bad-ink: #8E2316`, `--soon-ink: #704500`, `--fresh-ink: #1D4E15`).
- Verified every text/background pair across Green, Blue, Pink, and Classic v1 themes programmatically via `server/test/dst/design-tokens.test.ts` (all text ≥ 4.5:1; alert surfaces luminance ≥ 0.80).

### 9.2 Production v1 / v2 Feature Flag & Rollback Architecture
- `v2` (Calm Organic Bento) is the production default (`server/wrangler.jsonc`: `"UI_VERSION": "v2"`, `"UI_VERSION_LOCK": "false"`).
- Clients resolve `<html data-ui="v1|v2">` deterministically via `resolveUiVersion()` in `server/src/ui-version.ts`:
  1. Server lock (`GET /api/ui/config` with `locked: true`) forces immediate emergency rollback or pin for all users.
  2. URL override (`?ui=v1`, `?ui=v2`, or `?ui=reset` to clear local preference).
  3. Local preference persisted under `foodwarden_ui_version` and configurable in **Settings → Display & theme → Interface version**.
- Classic `v1` styles live strictly inside `server/src/v1-classic.css` under `:root[data-ui="v1"]`.

### 9.3 Expanded Full-Cycle Deterministic Simulation Testing (DST)
- **Full-Stack Simulation (`server/test/dst/fullstack-sim.ts` & `fullstack.dst.test.ts`):** Simulates multi-actor (Owner, Member, Gateway, Cron, Operator) operations over virtual time, flaky WS delivery, idempotency retries, RBAC revocation, cooldown anti-spam, and R2 photo orphan GC.
- **365-Day Time-Compressed Soak (`server/test/dst/year-soak.dst.test.ts`):** Advances a full year (including 2028 leap-day boundaries) verifying Asia/Bangkok expiry transitions and store-and-forward ingestion.
- **Worker Domain Fuzz (`server/test/dst/worker-domain.dst.test.ts`):** Exercises production Cloudflare Worker validators (`telemetry`, `door-events`, `status`, `inventory`, `gemini`) with valid, boundary, and adversarial inputs.
- **Replayable CLI (`server/test/dst/run-dst.ts`):** Run standalone via `cd server && bun run test:dst:cli -- --seed=42 --suite=all --steps=300`.


