# The Beauty of Programming Languages

[中文](README.md) | **English**

A multi-page static website about the beauty of programming languages. The site itself is written in Chinese.

> Starting from the very first `Hello, World!`, see the ideas and elegance behind different languages.

## Design Philosophy

At first I just wanted to make one line of `Hello, World!` look a bit nicer, and it gradually grew into a whole website.

A few things I cared about while making it:

- **Don't rush the animation.** I don't like motion that ticks along at a constant speed. It should ease in and ease out.
- **No stuttering.** An animation should flow from start to finish, not be stitched together from pieces.
- **Start small.** A line of code, a name, or a beam of light is enough to tell a story.
- **If it doesn't look good, redo it.** Some effects took a lot of work and still got deleted in the end.

Writing code can be a grind, but if you stop now and then to look at the code itself, it turns out to be rather pretty. I hope you notice a bit of that while browsing.

## Visual Style

- **Colors**: ivory background `#faf9f5`, near-black text `#141413`, terracotta accent `#c15f3c`
- **Layout**: oversized headings, generous whitespace, centered composition, and a translucent frosted-glass navigation bar (the home page has none; the menu appears from the Explore page on)
- **Code colors**: terracotta strings `#b56b45`, dark brown-gray body text `#4f4840`, purple keywords `#946ca4`, green preprocessor directives `#7a9a7b`

## Highlights

- **Home page opening**: the camera pulls back from a single `Hello, World!` to a whole screen of code, with depth-of-field blur. It can be skipped or replayed smoothly.
- **Seven showcase cards**: each one introduces a content page with an animation (see the table below).
- **A moving light**: the "Dimensions of Beauty" card computes its light field on a canvas in real time, and the shadows of the code and the five words follow the light.
- **Fits many screens**: tested at 8 device sizes and 200% zoom, and respects the system's "reduce motion" setting.
- **Zero dependencies**: plain HTML, CSS and JavaScript with no build or install step, plus bundled open-source fonts.

| Card | What the animation shows |
| --- | --- |
| Language Gallery (语言长廊) | Years and language names fly in from all sides to form a wall of text |
| Language Map (语言版图) | Branches grow by use case, and each language finds its place |
| Where Names Come From (名从何来) | The moment a language is renamed, such as `Oak` becoming `Java` |
| Between the Numbers (数里行间) | A few languages race according to their age |
| Same Problem, Different Code (同题异写) | A dot rewrites `Hello` into `olleH` while the code does the same job in different languages |
| Dimensions of Beauty (美的维度) | A light circles once, revealing simplicity, expressiveness, abstraction, consistency and constraint, then the whole card lights up like a camera flash |
| Tools of the Trade (执笔之器) | The tools for writing code take the stage one by one |

## Tech Stack

Plain HTML, CSS and vanilla JavaScript. No build step and no dependencies. Just double-click `index.html` (or open it in a browser from WebStorm).

On a Windows demo machine, double-click `demo.bat`. It opens Chrome with a separate temporary profile and ignores the GPU blocklist, leaving your usual browser settings untouched.

### Bundled Fonts

`fonts/` holds open-source fonts (Source Han Sans, Source Han Serif, Inter, Gelasio, Courier Prime and DejaVu Sans Mono). They come after Apple's system fonts in the stack, for computers that don't have them. Licenses are in `fonts/licenses/`. The fonts are subset to the text currently on the site, so **rerun `tools/build_fonts.py` after changing any copy** (see the top of the script for usage), or new characters will fall back to system fonts.

## Pages

| Page | File | Content |
| --- | --- | --- |
| Home (首页) | `index.html` | The `Hello, World!` pull-back opening and the theme introduction. No top menu; "进一步了解" (Learn more) leads to Explore |
| Explore (探索) | `guide.html` | A row of icons linking to the other pages, followed by a carousel of seven large cards, one per content page. The top menu starts here (Explore itself is not in it) |
| Language Gallery (语言长廊) | `languages.html` | A timeline of C, Python, Java, JavaScript, Go, Rust and more: their origins, authors and design philosophies |
| Same Problem, Different Code (同题异写) | `compare.html` | Three small problems (sum of even squares, string reversal, Fibonacci) solved side by side in several languages, with bar charts comparing lines, characters and tokens |
| Dimensions of Beauty (美的维度) | `beauty.html` | Simplicity, expressiveness, abstraction, consistency, and the freedom that constraints bring, each with a code sample |
| About (关于) | `about.html` | Project introduction, technical notes, design inspiration, references and closing words (not in the top menu; reached from the "关于" link in the footer of every page except Home) |
| Language Map (语言版图) | `family.html` | Languages grouped by main use. Hover to see what each is for, click to jump to that group's story |
| Where Names Come From (名从何来) | `names.html` | The stories behind sixteen language names, in three chapters by naming style |
| Between the Numbers (数里行间) | `numbers.html` | Languages seen through time: age comparisons, an age bar chart, time to reach 1.0, and release cadence |
| Tools of the Trade (执笔之器) | `editors.html` | How coding tools came to understand us better, step by step (six scroll-driven chapters) |

## Project Structure

```
languagebeauty/
├── index.html        Home (opening animation and introduction, no top menu)
├── guide.html        Explore (icon entries; the menu bar starts here)
├── languages.html    Language Gallery (timeline and code for sixteen languages)
├── compare.html      Same Problem, Different Code (solutions and comparison charts)
├── beauty.html       Dimensions of Beauty (five dimensions with code samples)
├── about.html        About (introduction, references and closing words)
├── family.html       Language Map (radial diagram grouped by use)
├── names.html        Where Names Come From
├── numbers.html      Between the Numbers
├── editors.html      Tools of the Trade
├── _template.html    Template for new pages (copy it to start one)
├── demo.bat          Launch script for the Windows demo machine
├── fonts/            Bundled open-source fonts and licenses
├── tools/            build_fonts.py: font subsetting
├── css/
│   ├── base.css      Responsive framework: design tokens, layout blocks, nav bar, footer (shared)
│   ├── home.css      Home page
│   ├── guide.css     Explore page, including the carousel
│   ├── languages.css Language Gallery (also the base code-card and copy-button styles, reused by two other pages)
│   ├── compare.css   Same Problem, Different Code
│   ├── beauty.css    Dimensions of Beauty
│   ├── about.css     About
│   ├── names.css     Where Names Come From
│   ├── family.css    Language Map
│   ├── numbers.css   Between the Numbers
│   └── editors.css   Tools of the Trade
├── js/
│   ├── names.js      Morphs some old names into current ones
│   ├── numbers.js    Calculates language ages from the current year
│   ├── family.js     Language Map interactions
│   ├── editors.js    Scroll animations for Tools of the Trade
│   ├── home.js       Home page opening animation
│   ├── languages.js  Smooth timeline scrolling
│   ├── guide.js      Explore carousel: dots and play / pause / replay, autoplay (8.5 s per card, 11 s for the sixth, stops on the last), Bézier transitions, keyboard control; icon-row arrows
│   ├── compare.js    Builds the comparison charts from the code cards on the page
│   ├── reveal.js     Scroll reveal, shared by several pages (script-driven frame by frame in Safari)
│   ├── nav.js        Top menu, collapsing into a button on narrow screens (not used on Home)
│   ├── copy-code.js  Copy button on code cards, with a checkmark animation
│   └── keep-position.js  Keeps the reading position when the window is resized or toggles full screen
├── README.md
└── README.en.md
```

Naming convention: each page `xxx.html` pairs with `css/xxx.css` and `js/xxx.js` (created only when needed).

## Home Page Opening (about 4 seconds)

| Time | What happens |
| --- | --- |
| 0 – 0.5 s | `Hello, World!` appears at the center with no fade and rests for a moment |
| 0.5 – 4 s | The camera pulls back: a gentle start, acceleration, then a long deceleration to a stop (custom curve `cubic-bezier(0.6, 0, 0.1, 1)`, scaled in logarithmic space so the change looks more even) |
| 0.65 – 1.9 s | Surrounding code fades in line by line from the center outward, flashing through 4 random languages out of 15 (Python, Java, C, C++, C#, JavaScript, PHP, Go, Rust, Swift, Ruby, SQL, Objective-C, Kotlin, TypeScript), in a different order every time. The rhythm follows `cubic-bezier(0.45, 0, 0.55, 1)`: slow, fast, then slow (lights up at about 0.65 s, switches at about 1.16 s, 1.39 s and 1.9 s, intervals of about 0.51 / 0.24 / 0.51 s). The code freezes after the last switch at 1.9 s |
| Throughout | `Hello, World!` sits on its own layer, fixed at the center at full brightness, while the surrounding code stays at about 50% for contrast |
| Throughout (depth of field) | The closer to `Hello, World!`, the sharper; the farther, the blurrier (4 stacked Gaussian blur layers, like a lens vignette). The sharp area grows as the camera pulls back and stops with it |
| About 2.1 – 3.5 s | As the camera starts its final deceleration, the title emerges over about 1.4 s, driven by the zoom progress (eyebrow → heading → subheading → "进一步了解" (Learn more) button), while the replay button and the progressive blur behind the title fade in. The code is already frozen, and camera, title and code come to rest together |
| After settling | The code behind the title is progressively blurred and faded into a soft background. About 0.6 s later, the background languages begin rotating slowly in this round's random order (every 3.2 s, eventually covering all 15) |

Extras: click the screen or press `Esc` to skip. After the animation, a small round replay button appears at the top right. With "reduce motion" enabled, the final frame is shown directly (with no replay button).

Neither skipping nor replaying cuts abruptly. Skipping glides from the current position to the final frame; replaying first pushes the camera smoothly back to the start, then begins again once `Hello, World!` is in place. The tuning parameters are near the top of `js/home.js`.

## Responsive Framework (shared by all pages)

The core idea: **fluid first, breakpoints as a fallback**. Pages should grow into the right shape across aspect ratios and resolutions, without a separate design for each device.

| Principle | Approach |
| --- | --- |
| Sizing | Font sizes and spacing scale smoothly with `clamp()` (`--step-*`, `--space-*`), with no breakpoints needed from phones to 4K |
| Layout | `.grid` (auto-fit grid) and `.cluster` (flex-wrap) wrap automatically, with no fixed column counts |
| Width | `.container` caps the maximum width, and the side margin `--gutter` follows the screen width |
| Height | Full-screen sections use `svh` instead of `vh` (mobile address bars make `vh` taller than the visible area) |
| Notches | `viewport-fit=cover` + `env(safe-area-inset-*)` keep content clear of notches and home indicators |
| Images and code | Images use `max-width: 100%`; overly wide code blocks and tables scroll horizontally inside themselves |
| Touch | Targets are at least 44px under `(pointer: coarse)`; hover effects live only inside `(hover: hover)` |
| Short landscape | Under `(orientation: landscape) and (max-height: 520px)`, spacing tightens and secondary copy is hidden |
| Motion | Animations are turned off when the system asks to reduce motion |
| Reading position | On resize (including full-screen toggling), `js/keep-position.js` remembers the current section and returns to it |

### Creating a New Page

1. Copy `_template.html` and rename it, for example to `languages.html`
2. Include only `css/base.css`, plus `css/<page>.css` and `js/<page>.js` if needed. Long pages also include `js/keep-position.js`; for scroll reveal, include `js/reveal.js` and use `data-intro` to mark the section shown first on entry
3. Build the page from blocks: `.section` → `.container` → `.stack` / `.grid` / `.cluster` / `.card`
4. Put page-specific styles in `css/<page>.css`, and **always use the variables from `base.css` for colors, font sizes and spacing** instead of hard-coded numbers

### Common Tokens

| Category | Variables | Notes |
| --- | --- | --- |
| Font size | `--step--1` – `--step-4` | From 13px small text to 88px page headings, fluid with screen width |
| Spacing | `--space-xs` – `--space-xl` | Use `--space-xl` for vertical padding between sections |
| Width | `--container-narrow` / `--container` / `--container-wide` | Reading / default / banner |
| Color | `--bg` `--ink` `--ink-soft` `--accent` | Ivory background, near-black text, gray text, terracotta |

### Breakpoint Convention

Avoid breakpoints where possible. Add one only when fluid layout can't solve the problem, and stick to these values: `600px` (phone / tablet), `900px` (tablet / laptop), `1200px` (laptop / desktop). One exception: the top menu collapses at `48rem` (768px) and below.
