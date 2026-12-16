# Hillbrow Rush · Unreal Engine

This is a content-only UE 5.8 shell for Windows. It opens on an empty engine map. No playable level, vehicle, imported assets or mission logic have been added yet. The [Kotze Street brief](PROTOTYPE.md) is the starting point for the first playable build.

## Open on the gaming laptop

1. Install [Epic Games Launcher](https://www.unrealengine.com/download). In **Unreal Engine → Library**, install the latest stable **5.8.x** release. Keep the engine's templates enabled. Visual Studio, a standalone Python installation and third-party plugins are unnecessary for this shell.
2. Clone the whole repository so the shared assets are available alongside this project. If you already have it, update your checkout of `main` instead.

   ```powershell
   git clone https://github.com/LuTheZy/hillbrow-rush.git
   Set-Location hillbrow-rush
   Invoke-Item .\HillbrowRushUE5\HillbrowRushUE5.uproject
   ```

3. If Windows doesn't recognise the file, launch UE 5.8 and browse to `HillbrowRushUE5.uproject`. Let the initial shader compilation finish.
4. Choose **File → New Level → Basic**. Save as `/Game/Kotze/Maps/L_Kotze`. Select that level for **Editor Startup Map** and **Game Default Map** under **Project Settings → Maps & Modes**. Leave the engine's Entry map untouched.
5. Start with Medium scalability on the RTX 3050 laptop. Confirm the editor is using the NVIDIA adapter in the Output Log before recording performance.

Keep Unreal assets and maps under `Content/Kotze/`. Commit the generated `.umap`, its dependent `.uasset` files and project config changes. Check large binaries against the repository host's limits before committing. The browser game still launches from [index.html](../index.html).

[Epic installation guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/install-unreal-engine)
