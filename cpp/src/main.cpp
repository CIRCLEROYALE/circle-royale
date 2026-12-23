// CIRCLE ROYALE: LAST ONE STANDING — native C++17 + raylib edition.
// Solo BR vs 49 bots on Cinderhaven Isle: loot, weapons, healing,
// shield, grenades, Riftwall storm, horses are HTML/UE-side for now.
#include "raylib.h"
#include "raymath.h"
#include <vector>
#include <string>
#include <cmath>
#include <algorithm>
#include <random>

static std::mt19937 rng(12345);
static float frand(float a, float b) { return std::uniform_real_distribution<float>(a, b)(rng); }
static float clampf(float v, float a, float b) { return std::max(a, std::min(b, v)); }

struct Weapon { const char* name; float dmg, interval, range; int mag; Color col; };
static const Weapon WEAPONS[] = {
    {"Pistol", 18, 0.22f, 120, 12, GRAY}, {"Rifle", 14, 0.11f, 180, 30, DARKGREEN},
    {"Shotgun", 9, 0.85f, 45, 6, BROWN},  {"Sniper", 75, 1.6f, 400, 5, PURPLE},
    {"SMG", 10, 0.07f, 90, 35, ORANGE},
};
struct Ent {
    Vector3 pos{}; float yaw = 0, hp = 100, shield = 0, velY = 0;
    bool alive = true, isPlayer = false; int weapon = 0, ammo = 12, bandages = 0, pots = 0;
    float fireT = 0, thinkT = 0, healT = 0; Vector3 target{};
    Color skin = SKYBLUE; std::string name;
};
struct Loot { Vector3 pos; int kind; int id; bool taken = false; }; // 0 weapon 1 bandage 2 pot 3 ammo
struct Building { Vector3 pos, size; Color col; };

static float groundH(float x, float z) {
    float d = sqrtf(x * x + z * z);
    float h = 6.0f * expf(-d * d / 90000.0f) + 2.5f * sinf(x * 0.02f) * cosf(z * 0.017f);
    return d > 420 ? -4.0f : h;
}

int main() {
    InitWindow(1280, 720, "CIRCLE ROYALE: LAST ONE STANDING (C++)");
    SetTargetFPS(60); DisableCursor();
    std::vector<Building> buildings;
    const Color pal[] = {{184,90,62,255},{242,212,146,255},{159,212,200,255},{242,184,160,255},{168,196,232,255}};
    for (int i = 0; i < 70; i++) {
        float a = frand(0, 6.28f), r = frand(40, 360);
        Vector3 p = {cosf(a) * r, 0, sinf(a) * r};
        if (fabsf(p.x) < 30 && fabsf(p.z) < 30) continue;
        Vector3 s = {frand(10, 22), frand(8, 30), frand(10, 22)};
        p.y = groundH(p.x, p.z) + s.y / 2;
        buildings.push_back({p, s, pal[i % 5]});
    }
    std::vector<Loot> loot;
    for (int i = 0; i < 220; i++) {
        float a = frand(0, 6.28f), r = frand(10, 390);
        Vector3 p = {cosf(a) * r, 0, sinf(a) * r}; p.y = groundH(p.x, p.z) + 1;
        int kind = i % 4; loot.push_back({p, kind, (int)frand(0, 4.99f), false});
    }
    std::vector<Ent> ents;
    Ent player; player.isPlayer = true; player.name = "Marke";
    player.pos = {0, groundH(0, 0) + 2, 0}; player.skin = GOLD; ents.push_back(player);
    const char* names[] = {"Rift","Haven","Ember","Frost","Violet","Crown","Dune","Harbor","Scout","Titan"};
    for (int i = 0; i < 49; i++) {
        Ent b; float a = frand(0, 6.28f), r = frand(60, 380);
        b.pos = {cosf(a) * r, 0, sinf(a) * r}; b.pos.y = groundH(b.pos.x, b.pos.z) + 2;
        b.name = std::string(names[i % 10]) + std::to_string(i);
        b.weapon = (int)frand(0, 4.99f); b.ammo = WEAPONS[b.weapon].mag;
        b.skin = pal[i % 5]; b.target = b.pos; ents.push_back(b);
    }
    Camera3D cam{}; cam.fovy = 70; cam.projection = CAMERA_PERSPECTIVE; cam.up = {0, 1, 0};
    float stormR = 430, stormT = 0, time = 0; Vector3 stormC = {0, 0, 0};
    bool over = false; std::string banner;
    auto damage = [&](Ent& e, float d) {
        if (!e.alive) return;
        float absorbed = std::min(e.shield, d); e.shield -= absorbed; e.hp -= (d - absorbed);
        if (e.hp <= 0) { e.hp = 0; e.alive = false; }
    };
    while (!WindowShouldClose()) {
        float dt = std::min(GetFrameTime(), 0.05f); time += dt; stormT += dt;
        if (stormT > 45 && stormR > 40) { stormR = std::max(40.0f, stormR - dt * 2.2f); }
        Ent& p = ents[0];
        // --- player input ---
        Vector2 md = GetMouseDelta(); p.yaw -= md.x * 0.003f;
        float pitch = clampf(cam.target.y - cam.position.y, -8, 8);
        (void)pitch;
        Vector3 fwd = {sinf(p.yaw), 0, cosf(p.yaw)}, right = {cosf(p.yaw), 0, -sinf(p.yaw)};
        Vector3 move{};
        if (IsKeyDown(KEY_W)) move = Vector3Add(move, fwd);
        if (IsKeyDown(KEY_S)) move = Vector3Subtract(move, fwd);
        if (IsKeyDown(KEY_D)) move = Vector3Add(move, right);
        if (IsKeyDown(KEY_A)) move = Vector3Subtract(move, right);
        float speed = IsKeyDown(KEY_LEFT_SHIFT) ? 15.0f : 9.0f;
        if (Vector3Length(move) > 0) p.pos = Vector3Add(p.pos, Vector3Scale(Vector3Normalize(move), speed * dt));
        if (IsKeyPressed(KEY_SPACE) && p.velY == 0) p.velY = 9;
        p.velY -= 24 * dt; p.pos.y += p.velY * dt;
        float gy = groundH(p.pos.x, p.pos.z) + 2;
        if (p.pos.y < gy) { p.pos.y = gy; p.velY = 0; }
        for (auto& b : buildings) { // solid buildings
            if (fabsf(p.pos.x - b.pos.x) < b.size.x / 2 + 1 && fabsf(p.pos.z - b.pos.z) < b.size.z / 2 + 1 &&
                p.pos.y < b.pos.y + b.size.y / 2) {
                float dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z;
                if (fabsf(dx) > fabsf(dz)) p.pos.x = b.pos.x + (dx > 0 ? 1 : -1) * (b.size.x / 2 + 1);
                else p.pos.z = b.pos.z + (dz > 0 ? 1 : -1) * (b.size.z / 2 + 1);
            }
        }
        p.fireT -= dt;
        if (IsMouseButtonDown(MOUSE_BUTTON_LEFT) && p.fireT <= 0 && p.ammo > 0 && p.alive) {
            p.fireT = WEAPONS[p.weapon].interval; p.ammo--;
            Ent* best = nullptr; float bestScore = 1e9;
            for (size_t i = 1; i < ents.size(); i++) {
                if (!ents[i].alive) continue;
                Vector3 to = Vector3Subtract(ents[i].pos, p.pos);
                float d = Vector3Length(to);
                if (d > WEAPONS[p.weapon].range) continue;
                float dot = Vector3DotProduct(Vector3Normalize(to), fwd);
                if (dot > 0.985f && d < bestScore) { bestScore = d; best = &ents[i]; }
            }
            if (best) damage(*best, WEAPONS[p.weapon].dmg * frand(0.85f, 1.15f));
        }
        if (IsKeyPressed(KEY_R)) p.ammo = WEAPONS[p.weapon].mag;
        if (IsKeyPressed(KEY_E)) {
            for (auto& l : loot) if (!l.taken && Vector3Distance(p.pos, l.pos) < 4) {
                l.taken = true;
                if (l.kind == 0) { p.weapon = l.id; p.ammo = WEAPONS[l.id].mag; banner = WEAPONS[l.id].name; }
                else if (l.kind == 1) p.bandages++;
                else if (l.kind == 2) p.pots++;
                else p.ammo += 30;
                break;
            }
            if (p.hp < 100 && p.bandages > 0) { p.bandages--; p.hp = std::min(100.0f, p.hp + 25); }
            else if (p.shield < 100 && p.pots > 0) { p.pots--; p.shield = std::min(100.0f, p.shield + 50); }
        }
        // --- bots ---
        int alive = 0;
        for (size_t i = 0; i < ents.size(); i++) {
            Ent& e = ents[i]; if (!e.alive) continue; alive++;
            float sd = sqrtf((e.pos.x - stormC.x) * (e.pos.x - stormC.x) + (e.pos.z - stormC.z) * (e.pos.z - stormC.z));
            if (sd > stormR) damage(e, dt * (stormR < 150 ? 5 : 1.5f));
            if (e.isPlayer) continue;
            e.thinkT -= dt; e.fireT -= dt;
            Ent* foe = nullptr; float fd = 1e9;
            for (size_t j = 0; j < ents.size(); j++) {
                if (j == i || !ents[j].alive) continue;
                float d = Vector3Distance(e.pos, ents[j].pos);
                if (d < fd) { fd = d; foe = &ents[j]; }
            }
            if (e.thinkT <= 0) {
                e.thinkT = frand(1, 3);
                float a = frand(0, 6.28f), r = frand(0, stormR * 0.8f);
                e.target = {stormC.x + cosf(a) * r, 0, stormC.z + sinf(a) * r};
                if (e.hp < 45 && e.bandages > 0) { e.bandages--; e.hp = std::min(100.0f, e.hp + 25); }
            }
            Vector3 goal = (foe && fd < 55) ? foe->pos : e.target;
            Vector3 to = Vector3Subtract(goal, e.pos); to.y = 0;
            float d = Vector3Length(to);
            if (d > (foe && fd < 55 ? 18 : 3)) {
                Vector3 dir = Vector3Scale(to, 1.0f / d);
                e.pos = Vector3Add(e.pos, Vector3Scale(dir, 8.5f * dt));
                e.yaw = atan2f(dir.x, dir.z);
            }
            e.pos.y = groundH(e.pos.x, e.pos.z) + 2;
            if (foe && fd < WEAPONS[e.weapon].range * 0.7f && e.fireT <= 0) {
                e.fireT = WEAPONS[e.weapon].interval * frand(1.2f, 2.4f);
                if (frand(0, 1) < 0.38f) damage(*foe, WEAPONS[e.weapon].dmg * frand(0.7f, 1.0f));
            }
            for (auto& l : loot) if (!l.taken && Vector3Distance(e.pos, l.pos) < 3) {
                l.taken = true; if (l.kind == 1) e.bandages++; else if (l.kind == 2) e.pots++;
            }
        }
        if (!over && (!p.alive || alive <= 1)) {
            over = true;
            banner = p.alive ? "VICTORY ROYALE — LAST ONE STANDING" : "ELIMINATED — #" + std::to_string(alive + 1);
        }
        // --- camera + draw ---
        Vector3 camPos = {p.pos.x - fwd.x * 11 + right.x * 2.5f, p.pos.y + 5, p.pos.z - fwd.z * 11 + right.z * 2.5f};
        cam.position = camPos;
        cam.target = {p.pos.x + fwd.x * 14, p.pos.y + 1.5f, p.pos.z + fwd.z * 14};
        BeginDrawing(); ClearBackground({95, 178, 232, 255});
        BeginMode3D(cam);
        DrawPlane({0, -2, 0}, {1400, 1400}, {13, 90, 125, 255}); // ocean
        for (int gx = -40; gx <= 40; gx++) for (int gz = -40; gz <= 40; gz++) {
            float x = gx * 11.0f, z = gz * 11.0f, h = groundH(x, z);
            if (h < -1) continue;
            Color c = h > 5 ? Color{140, 135, 130, 255} : Color{86, 160, 76, 255};
            DrawCube({x, h - 1, z}, 11, 2, 11, c);
        }
        for (auto& b : buildings) { DrawCube(b.pos, b.size.x, b.size.y, b.size.z, b.col);
            DrawCubeWires(b.pos, b.size.x, b.size.y, b.size.z, DARKGRAY); }
        for (auto& l : loot) if (!l.taken && Vector3Distance(p.pos, l.pos) < 160) {
            Color c = l.kind == 0 ? GOLD : l.kind == 1 ? WHITE : l.kind == 2 ? SKYBLUE : ORANGE;
            DrawCube(l.pos, 1.2f, 1.2f, 1.2f, c);
        }
        DrawCylinderWires({stormC.x, 60, stormC.z}, stormR, stormR, 120, 48, PURPLE); // Riftwall
        for (auto& e : ents) {
            if (!e.alive) continue;
            // character: legs, torso, arms, head (proportioned, attached)
            float bob = sinf(time * 9 + e.pos.x) * 0.08f;
            DrawCube({e.pos.x, e.pos.y - 1.15f, e.pos.z}, 0.85f, 1.1f, 0.55f, DARKBLUE);       // legs
            DrawCube({e.pos.x, e.pos.y - 0.1f + bob, e.pos.z}, 1.05f, 1.15f, 0.62f, e.skin); // torso
            DrawSphere({e.pos.x, e.pos.y + 0.85f + bob, e.pos.z}, 0.42f, Color{232, 190, 160, 255}); // head on neck
            DrawCube({e.pos.x + sinf(e.yaw) * 0.8f, e.pos.y - 0.05f, e.pos.z + cosf(e.yaw) * 0.8f},
                     0.28f, 0.28f, 1.5f, WEAPONS[e.weapon].col); // gun forward
        }
        EndMode3D();
        DrawRectangle(18, 648, 320, 22, Fade(BLACK, 0.55f));
        DrawRectangle(20, 650, (int)(316 * p.hp / 100), 18, GREEN);
        if (p.shield > 0) DrawRectangle(20, 624, (int)(316 * p.shield / 100), 14, SKYBLUE);
        DrawText(TextFormat("%s  Ammo %d  Bandages %d  Pots %d", WEAPONS[p.weapon].name, p.ammo, p.bandages, p.pots), 20, 678, 20, WHITE);
        DrawText(TextFormat("Alive %d   Riftwall %dm", alive, (int)stormR), 1010, 18, 24, WHITE);
        DrawCircle(640, 360, 3, WHITE);
        if (!banner.empty()) DrawText(banner.c_str(), 640 - MeasureText(banner.c_str(), 34) / 2, 90, 34, GOLD);
        if (over) DrawText("ESC to quit", 580, 140, 24, WHITE);
        EndDrawing();
    }
    CloseWindow(); return 0;
}
