# Cloud Pop Express - Unity Prototype

This folder contains the Unity version of the same browser-first game loop built in the Godot folder.

Concept:
- Click or tap the moving orb to gain stars.
- Keep your combo running.
- Catch gold bonus orbs for bursts of currency.
- Buy a few upgrades to improve tempo and retention.

Project notes:
- This is a minimal Unity project meant to be easy to open and extend.
- The gameplay is rendered with `OnGUI` so the project stays lightweight and avoids a lot of editor setup noise.
- A runtime bootstrap method creates the game controller automatically after scene load.

Open and run:
1. Open this folder with Unity 6.
2. Open `Assets/Scenes/Main.unity`.
3. Press Play.

Web build notes:
1. Build for Web.
2. Keep the initial download small for CrazyGames.
3. Add CrazyGames SDK integration before a serious submission pass.

Reference docs:
- Unity Web browser support:
  [https://docs.unity3d.com/kr/6000.0/Manual/webgl-browsercompatibility.html](https://docs.unity3d.com/kr/6000.0/Manual/webgl-browsercompatibility.html)
- Unity Web build and distribution:
  [https://docs.unity3d.com/ja/6000.0/Manual/webgl-building-distribution.html](https://docs.unity3d.com/ja/6000.0/Manual/webgl-building-distribution.html)
- CrazyGames technical requirements:
  [https://docs.crazygames.com/requirements/technical/](https://docs.crazygames.com/requirements/technical/)
