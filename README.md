# Portfolio

Iain O’Donnell’s portfolio site. Static HTML, CSS and JavaScript, served by GitHub Pages. No build step.

## Structure
- `index.html`, `css/site.css`, `js/site.js`: the site.
- `content/site.json`: name, tagline, home intro, CV, contact details and the order of projects.
- `content/projects/<slug>.json`: one file per case study (3–6 stages each).
- `projects/<slug>/`: that case study's images (mobile 390 px wide, desktop 1440 px wide, WebP).
- `img/`: site images (portrait).

## Adding a case study
1. Copy `content/projects/z-energy.json` to `content/projects/<new-slug>.json` and replace the content.
2. Put its images in `projects/<new-slug>/` using the same naming pattern.
3. Add the slug to `projects` in `content/site.json`.

The ring, navigation, case study number, full-screen views and Text version update themselves.

## Contact links
Fill in `linkedin` and `email` in `content/site.json`. Until then the buttons show as placeholders.

## Updating the site (cache)

`index.html` loads `css/site.css?v=…` and `js/site.js?v=…`. Change the `v=` number (any new value, e.g. the date and time) whenever the CSS or JS changes, so visitors' browsers fetch the new files instead of a cached copy. Content files in `content/` are always re-checked.
