# type.style

Interactive 3D Botanical Typography Studio built with Three.js (`r186`), custom GLSL shaders, procedural flora/crystal geometry, and responsive mobile-first studio controls.

**Author:** Shaik Ubaidullah

## Local Development

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Deploy with GitHub CLI (`gh`)

```bash
git add .
git commit -m "feat: initial type.style 3D botanical typography studio"
gh repo create type.style --public --source=. --remote=origin --push
```

## Deploy with Netlify CLI (`netlify`)

```bash
netlify init
netlify deploy --prod --dir=.
```
