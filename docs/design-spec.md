# Design spec

Applies to every new page. Old pages (`css/style.css`) keep the old look until a separate restyle.

Source of truth: the "Page: Bayesian optimization" and "Lab: dilution" boards in the mockup canvas (https://claude.ai/artifact/MBadMBmqUg2e7BAbhShLMz). Calm, trustworthy, authoritative. Few boxes.

Colors (define once as CSS custom properties, use no other colors):
- Mist `#F7F9F9` page background; dove gray `#E4E9EC` dividers
- Mist blue `#D3E3F0` hero and accent band; sage `#D5E6DC` secondary band
- Navy `#243B53` headings and footer; slate `#3D4B59` body text
- Steel blue `#2F5F85` links and primary buttons; pine `#3E6B57` small highlights
- Surrogate/model content uses steel blue with mist blue fills; acquisition content uses pine with sage fills. Never rely on color alone: keep text labels such as "In the app" and "Discussed, not in the app".

Layout and type:
- Avoid cards and bordered boxes. Separate sections with full-width color bands, thin dividers and spacing. Lists are rows with hairlines. Small drawings sit unframed on a baseline line.
- Headings Georgia (serif, regular weight); body IBM Plex Sans with a system-ui fallback. One filled primary button per section; other actions are plain links.
- Text contrast at least 4.5:1 (all pairs above pass; pine on sage is the lowest, about 4.7). Touch targets at least 44px. Visible focus states.
- Charts and canvas drawings read their colors from the same custom properties, in light mode only for now.

The Quality loop screenshots must be compared against this spec and the matching mockup board.
