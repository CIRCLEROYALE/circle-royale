# CIRCLE ROYALE — C++ Edition
Native C++17 + raylib battle royale. No Unreal, no browser.
## Build (Windows)
Install CMake + Visual Studio (C++ workload), then:
  cmake -B build -S .
  cmake --build build --config Release
Run build/Release/CircleRoyale.exe
## Build (Linux/macOS)
  cmake -B build -S . && cmake --build build && ./build/CircleRoyale
## Play
WASD move, mouse aim, LMB shoot, Shift sprint, Space jump,
E loot/heal, 1/2/3 weapons, Esc quit. Last one standing wins.
Publish: push this folder to GitHub; Releases can host the .exe.
