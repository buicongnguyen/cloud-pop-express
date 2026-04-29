# Cloud Pop Express

This repo now includes a static web version that works on GitHub Pages and a GitHub Actions workflow that deploys it automatically.

## Playable GitHub Pages build

The publishable site lives in [docs/index.html](/C:/Users/n/source/repos/engine/docs/index.html:1) with its styles in [docs/styles.css](/C:/Users/n/source/repos/engine/docs/styles.css:1) and gameplay logic in [docs/app.js](/C:/Users/n/source/repos/engine/docs/app.js:1).

To publish on GitHub Pages with Actions:

1. Push this repo to GitHub.
2. Open the repository settings.
3. Go to `Pages`.
4. Set the source to `GitHub Actions`.
5. Push to `main` and let `.github/workflows/deploy-pages.yml` publish the `docs/` folder.
6. Wait for the Pages URL to appear.

## Existing engine prototypes

The earlier engine-specific prototype folders are still here:

- [godot/cloud-pop-express](</C:/Users/n/source/repos/engine/godot/cloud-pop-express/README.md:1>)
- [unity/CloudPopExpress](</C:/Users/n/source/repos/engine/unity/CloudPopExpress/README.md:1>)

Those are useful as references, but the `docs/` version is the one that is ready for `github.io` hosting without an export step.
