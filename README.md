# studio-template

A collection of front-end website templates for StepFun Studio. Browse the source in [`sites/`](./sites/) and the gallery catalog in [`catalog.json`](./catalog.json).

## Preview locally

From the repository root, start a static HTTP server:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/sites/<template-id>/` in a browser. See the individual template README, where available, for project-specific build steps or requirements.

## Catalog

[`catalog.json`](./catalog.json) is the source of truth for gallery categories, templates, and display order. A template directory can exist without being listed in the gallery.

- `scenes` defines categories with unique IDs and Chinese and English titles.
- `templates` defines entries with unique IDs, a scene ID, localized titles and optional descriptions, a source directory, and a visual tone.
- Source and media paths (`dir`, `cover`, `coverHover`, and `previewVideo`) are relative to the repository root. `previewUrl`, when present, is a public HTTPS demo URL.

## Gallery assets

New gallery entries and media updates use `sites/<template-id>/preview/cover.png` and `sites/<template-id>/preview/video.mp4`. The cover is a separate PNG. Record the actual template; encode the preview as a silent H.264 MP4 with faststart enabled. Older entries can retain their existing media.

Run the catalog validator from the repository root:

```sh
python3 scripts/validate-catalog.py
```

Install `ffprobe` for video codec, audio, and duration checks.

## Licensing and credits

See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) and the individual template notices for dependency and asset terms. There is no repository-wide license specified; check the applicable terms before reusing or redistributing code or assets.
