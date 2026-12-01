# Performance and readability check — 2026-12-01

Controlled browser sample: 100 paragraphs, 118 input characters, 90 scroll frames. Theme off/on both had median 16.7 ms and p95 16.8 ms, with no observed long task over 50 ms. Neither loaded wallpaper images. Both performed one document query belonging to the benchmark itself; typing regression tests separately verify zero theme UI scans.

Renderer JavaScript heap: 1.37 MB without theme, 5.13 MB with theme (about 3.76 MB additional). This excludes the Node daemon. The existing daemon, after repeated deployments, sampled at 91 MB RSS including Node runtime and 0% of one CPU core over 2.5 seconds; this short idle sample is not a guarantee or a long-term average.

Current readability: body 16 px / 25.6 px line height, code blocks 15 px, inline code about 14.7 px. The performance sample above was taken before this font-size-only adjustment (version 1.2.2); it is not presented as a new benchmark of 1.2.3. Flat surfaces, no decorative shadows/live blur, restrained accents. No claim that a theme prevents eye strain; display brightness, glare, breaks and individual visual needs still matter.

No runtime dependency, extra observer or animation was added by this readability adjustment. Full regression suite: 34/34 passing.
