# Liquid glass

The owner asked for liquid glass on 22 December 2026. This replaces the 84% bar and the opaque menus and panels of house-style.md section 3.

- **Glass is the control layer:** the sidebar, the rail, a phone's top bar (two pieces: the project, and search with the account) and tab bar, Deputy's button, menus, cards that open from a mark, the task and Deputy panels, sheets and search. Pages, tables, documents and drawings stay solid. No glass on glass: the place you are in is a lit patch of the same pane.
- **Six layers:** a blur; what is behind evened out (contrast 50%, then brighter in light and darker in dark) and its colour strengthened, so anything may pass beneath and words still read; the bend at the edge, with a trace of colour, where the browser can (Chromium); a tint; the lit edge and a rim that faces the light; a soft shadow.
- **Tints, light and dark:** sidebar and rail 48% and 52%, tab bar 46% and 50%, a phone's top bar 60% and 62%, panels, menus and search 70% and 66%.
- **Words on glass** use a step stronger grey, red, blue, amber and orange (`.lgx` in glass.css). Tab names are ink. `contrast.mjs` measures every word over the page and over solid ink, white, orange and violet: all are 4.5 to 1 or better.
- **The light in the sidebar** is warm from Deputy at its foot and cool at its head. It stays behind the bar and fades before the page's words.
- **The orange action** keeps the brand's orange with a lit edge. It has no gloss.
- **iPhone, iPad, Mac:** the system's own glass, never this imitation. **Safari and Firefox:** the same without the bend. **Less transparency or more contrast asked for, or no blur:** the plain ground. **Less motion:** the rim doesn't follow the pointer.

`node docs/ui/glass/pictures.mjs` takes the pictures into `out/` of the folder it runs in; `node docs/ui/glass/contrast.mjs` measures.
