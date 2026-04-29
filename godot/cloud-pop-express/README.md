# Cloud Pop Express - Godot Prototype

This folder contains a Godot version of the same browser-first prototype built for comparison with the Unity version.

Concept:
- Click or tap the moving orb to earn stars.
- Keep your combo alive before the timer expires.
- Catch gold bonus orbs for burst rewards.
- Buy lightweight upgrades that improve tapping, automation, combo time, and orb size.

Project notes:
- Built as a Godot 4.x GDScript project so it stays compatible with Godot's current web export workflow.
- Rendering is configured for `gl_compatibility`, which is the browser-safe path for Godot 4 Web export.
- The game is intentionally code-light and asset-light so you can replace the visuals later without rewriting the loop.

Open and run:
1. Open this folder in Godot 4.5+.
2. Run the project. The main scene is `res://scenes/main.tscn`.

Web export notes:
1. Export as Web with `index.html` as the export filename.
2. Keep the bundle small and test in an iframe-sized browser window.
3. If you later enable threaded web export features, make sure your host setup matches Godot's web header requirements.

Reference docs:
- Godot web export:
  [https://docs.godotengine.org/en/4.5/tutorials/export/exporting_for_web.html](https://docs.godotengine.org/en/4.5/tutorials/export/exporting_for_web.html)
- CrazyGames intro:
  [https://docs.crazygames.com/requirements/intro](https://docs.crazygames.com/requirements/intro)
- CrazyGames quality guidelines:
  [https://docs.crazygames.com/requirements/quality/](https://docs.crazygames.com/requirements/quality/)
