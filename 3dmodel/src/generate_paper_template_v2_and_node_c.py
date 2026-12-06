"""
Generates an exact 1:1 millimeter-scale 2-Page A4 PDF fit-check template (210 x 297 mm)
directly from the live CAD parameters in `part2_lever_arm_v2.py`, `node_c_params.py`, and `node_c_3piece.py`!

Print at "100% / Actual Size" (turn OFF Fit-to-Page!) and test-fit:
  Page 1:
    - Node D Arm v2.2 (full 240 x 30 mm, 215 mm c2c, CP-T 6mm steel flange 16 mm PCD M3 holes, M5 tip hole)
    - Node C Piece 1 Base Tray (123.4 x 160.7 mm, Pi-top [4] pocket, right anti-slide curbs, 4x rear M3 holes)
  Page 2:
    - Node C Piece 2 5-inch LCD Backplate (caliper-verified top brass poles, backlight switch cutout, HDMI & header cutouts)
    - Node C Piece 3 Top Sensor Deck (Logitech C270 guiding rails, open rear bay, 32.5 x 3.4 mm PIR capacitor slot, 4x M3 holes)
    - 1:1 PIR PCB+Capacitor (2.8 vs 3.4 mm) & C270 Perch (8.0 mm) quick-check gauges
"""

from pathlib import Path
import math

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.backends.backend_pdf import PdfPages

import node_c_params as C
import node_c_3piece as N3
import part2_lever_arm_v2 as A2

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "output"
RENDER_DIR = ROOT / "renders"

A4_W, A4_H = 210.0, 297.0


def draw_crosshair(ax, x, y, r=3.0, color="#c0392b", lw=0.7):
    ax.plot([x - r, x + r], [y, y], color=color, lw=lw)
    ax.plot([x, x], [y - r, y + r], color=color, lw=lw)


def setup_a4_page(title: str, subtitle: str):
    fig = plt.figure(figsize=(A4_W / 25.4, A4_H / 25.4), dpi=300, facecolor="white")
    ax = fig.add_axes([0.0, 0.0, 1.0, 1.0])
    ax.set_xlim(0, A4_W)
    ax.set_ylim(0, A4_H)
    ax.set_aspect("equal")
    ax.axis("off")

    # Subtle 10 mm safe-margin border
    ax.add_patch(patches.Rectangle((10, 10), A4_W - 20, A4_H - 20, fill=False, edgecolor="#d0d3d4", lw=0.6, linestyle="--"))

    # Title & Warning
    ax.text(105, 283.5, title, ha="center", va="center", fontsize=11.5, fontweight="bold", color="#1b2631")
    ax.text(105, 278.0, subtitle, ha="center", va="center", fontsize=7.6, fontweight="bold", color="#c0392b")

    # Exact 100.0 mm Calibration Ruler Bar (X = 55..155, Y = 266..271)
    rx0, ry0 = 55.0, 266.0
    ax.add_patch(patches.Rectangle((rx0, ry0), 100.0, 4.8, facecolor="#f2f4f4", edgecolor="black", lw=0.9))
    for mm in range(0, 101, 5):
        tick_h = 4.8 if mm % 10 == 0 else 2.4
        ax.plot([rx0 + mm, rx0 + mm], [ry0, ry0 + tick_h], color="black", lw=0.7 if mm % 10 == 0 else 0.4)
        if mm % 20 == 0:
            ax.text(rx0 + mm, ry0 - 1.3, f"{mm}", ha="center", va="top", fontsize=6.2)
    ax.text(rx0 + 50, ry0 + 5.6, "SCALE CHECK: Must measure EXACTLY 100.0 mm (10.0 cm) with a ruler!",
            ha="center", va="bottom", fontsize=7.0, fontweight="bold")
    return fig, ax


def build_page1():
    fig, ax = setup_a4_page(
        "FoodWarden 1:1 Fit-Check Sheet — Page 1/2: Arm v2.2 & Node C Base Tray",
        "PRINT AT '100% / ACTUAL SIZE' (Turn OFF 'Fit to Page'!)  |  Verify the 100 mm bar first!"
    )

    # =========================================================================
    # 1. FULL 1:1 Node D Arm v2.2 (Vertical on Left Strip: X_hub = 32, Y_hub = 240)
    #    Total length = 240.0 mm (Y = 15..255 mm!), Width = 30.0 mm (X = 17..47 mm!)
    # =========================================================================
    hx, hy = 32.0, 240.0  # Motor shaft / steel flange hub center
    tip_y = hy - A2.ARM_V2_LENGTH_C2C  # 240.0 - 215.0 = 25.0 mm!

    ax.text(32.0, 258.0, "1. Arm v2.2 (215 mm c2c)", ha="center", va="bottom", fontsize=8.0, fontweight="bold", color="#ba4a00")
    ax.text(32.0, 255.2, "Lay CP-T 6mm steel flange on hub!", ha="center", va="bottom", fontsize=6.0, color="#566573")

    # Arm outer profile: hub R=15 at top, tapered beam (16.5 -> 13.5 mm wide), tip boss R=10 at bottom
    hub_r = A2.ARM_V2_HUB_R  # 15.0 mm
    tip_r = A2.ARM_V2_TIP_R  # 10.0 mm
    arm_poly = [
        (hx - 8.25, hy - 12.0),
        (hx - 6.75, tip_y + 8.0),
        (hx + 6.75, tip_y + 8.0),
        (hx + 8.25, hy - 12.0),
    ]
    ax.add_patch(patches.Polygon(arm_poly, closed=True, facecolor="#fdebd0", edgecolor="#ba4a00", lw=1.1))
    ax.add_patch(patches.Circle((hx, hy), hub_r, facecolor="#fdebd0", edgecolor="#ba4a00", lw=1.2))
    ax.add_patch(patches.Circle((hx, tip_y), tip_r, facecolor="#fdebd0", edgecolor="#ba4a00", lw=1.2))

    # Hub details: Ø22.2 mm flange recess + Ø21.8 mm steel flange dashed + Ø10.3 mm center bore + 4x M3 on 16 mm PCD
    ax.add_patch(patches.Circle((hx, hy), (A2.FLANGE_OD + 0.4) / 2.0, facecolor="white", edgecolor="#ba4a00", lw=0.9))
    ax.add_patch(patches.Circle((hx, hy), A2.FLANGE_OD / 2.0, fill=False, edgecolor="#1b2631", lw=0.7, linestyle="--"))
    ax.add_patch(patches.Circle((hx, hy), (A2.FLANGE_HUB_OD + 0.4) / 2.0, facecolor="#f2f4f4", edgecolor="#566573", lw=0.8))
    draw_crosshair(ax, hx, hy, r=13.0, color="#c0392b", lw=0.6)

    for ang_deg in (45, 135, 225, 315):
        ang = math.radians(ang_deg)
        mx = hx + A2.FLANGE_HOLE_R * math.cos(ang)
        my = hy + A2.FLANGE_HOLE_R * math.sin(ang)
        ax.add_patch(patches.Circle((mx, my), C.HOLE_M3 / 2.0, facecolor="white", edgecolor="black", lw=0.9))
        draw_crosshair(ax, mx, my, r=2.6, color="#ba4a00", lw=0.6)

    # Tip M5 drop bolt hole (Ø5.25 mm)
    ax.add_patch(patches.Circle((hx, tip_y), A2.ARM_V2_M5_HOLE / 2.0, facecolor="white", edgecolor="black", lw=1.0))
    draw_crosshair(ax, hx, tip_y, r=6.5, color="#c0392b", lw=0.6)

    # Dimension line showing 215.0 mm c2c
    ax.annotate("", xy=(51.5, tip_y), xytext=(51.5, hy),
                arrowprops=dict(arrowstyle="<->", color="#7f8c8d", lw=0.8))
    ax.text(53.2, (hy + tip_y) / 2.0, "215.0 mm c2c\n(240 mm total)", rotation=90,
            ha="left", va="center", fontsize=6.5, color="#566573")

    # =========================================================================
    # 2. FULL 1:1 Node C Piece 1: Base Tray Footprint (123.4 x 160.7 mm)
    #    Place X_center = 132.0 mm, Y_front_outer (-3.2 mm) -> page Y = 86.0 mm
    #    Page X spans 70.3..193.7 mm; Page Y spans 86.0..246.7 mm!
    # =========================================================================
    bx = 132.0
    by_zero = 86.0 - N3.BASE_Y_FRONT  # World Y=0 (front inner face of Pi-top pocket) -> page Y = 89.2 mm!

    ax.text(bx, 253.0, "2. Node C Piece 1: Base Tray (123.4 x 160.7 mm)",
            ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#117864")
    ax.text(bx, 249.5, "Place Pi-top [4] directly in pocket — check walls & right-side ports!",
            ha="center", va="bottom", fontsize=6.4, color="#566573")

    # Main tray outer body (106.5 x 159.2 mm) + widened rear shelf (123.4 x 23 mm)
    tray_w = 2.0 * N3.BASE_X_HALF
    tray_d = N3.BASE_SHELF_Y1 - N3.BASE_Y_FRONT
    ax.add_patch(patches.FancyBboxPatch(
        (bx - tray_w / 2.0, by_zero + N3.BASE_Y_FRONT), tray_w, tray_d,
        boxstyle="round,pad=0,rounding_size=4.0", facecolor="#e8f8f5", edgecolor="#117864", lw=1.2
    ))
    ax.add_patch(patches.FancyBboxPatch(
        (bx - N3.TOWER_W / 2.0, by_zero + N3.BASE_SHELF_Y0 - 1.5),
        N3.TOWER_W, (N3.BASE_SHELF_Y1 - N3.BASE_SHELF_Y0) + 3.0,
        boxstyle="round,pad=0,rounding_size=3.0", facecolor="#e8f8f5", edgecolor="#117864", lw=1.2
    ))

    # Pocket inner wall outline (100.1 x 132.8 mm)
    ax.add_patch(patches.Rectangle(
        (bx - C.POCKET_W / 2.0, by_zero), C.POCKET_W, C.POCKET_D,
        facecolor="white", edgecolor="#117864", lw=1.0
    ))
    # Actual Pi-top [4] footprint dashed (99.3 x 132.0 mm, centered inside pocket!)
    ax.add_patch(patches.Rectangle(
        (bx - C.PITOP_W / 2.0, by_zero + C.CLEAR_FIT / 2.0), C.PITOP_W, C.PITOP_D,
        fill=False, edgecolor="#2c3e50", lw=0.8, linestyle="--"
    ))
    # Front button seam reference line (B4 = 59.6 mm from front edge!)
    seam_y = by_zero + C.CLEAR_FIT / 2.0 + C.PITOP_FRONT_SEAM_Y
    ax.plot([bx - C.PITOP_W / 2.0, bx + C.PITOP_W / 2.0], [seam_y, seam_y], color="#7f8c8d", lw=0.7, linestyle=":")
    ax.text(bx, seam_y + 1.5, "Button / OLED Seam (59.6 mm from front)", ha="center", va="bottom", fontsize=5.8, color="#566573")
    ax.text(bx, by_zero + 30.0, f"Pi-top [4] Pocket\n{C.POCKET_W:.1f} x {C.POCKET_D:.1f} mm\n(Pi-top = 99.3 x 132.0, +1.0/side)",
            ha="center", va="center", fontsize=6.8, color="#2c3e50")
    ax.text(bx, by_zero + 100.0, "OPEN RIGHT SIDE (+X)\nUSB-C / HDMI / USB-A / BT",
            ha="center", va="center", fontsize=6.2, color="#117864")

    # Right-side 4.5 mm teal-rim anti-slide curbs (highlighted!)
    curb_x = bx + C.POCKET_W / 2.0
    for cy in (12.0, C.POCKET_D - 12.0):
        ax.add_patch(patches.Rectangle(
            (curb_x, by_zero + cy - 12.0), N3.BASE_WALL_T, 24.0,
            facecolor="#1abc9c", edgecolor="#0e6251", lw=0.9
        ))
    ax.text(curb_x + 4.5, by_zero + 12.0, "4.5mm\ncurb", ha="left", va="center", fontsize=5.4, color="#0e6251")
    ax.text(curb_x + 4.5, by_zero + C.POCKET_D - 12.0, "4.5mm\ncurb", ha="left", va="center", fontsize=5.4, color="#0e6251")

    # Rear spine line + 4x Bottom M3 bolt holes (X = -42, -14, +14, +42 at Y = 143.5 mm!)
    ax.add_patch(patches.Rectangle(
        (bx - N3.TOWER_W / 2.0, by_zero + N3.SPINE_Y0), N3.TOWER_W, N3.SPINE_Y1 - N3.SPINE_Y0,
        facecolor="#d6eaf8", edgecolor="#2874a6", lw=0.7, linestyle=":"
    ))
    for mbx in N3.BOT_BOLT_XS:
        ax.add_patch(patches.Circle((bx + mbx, by_zero + N3.BOT_BOLT_Y), C.HOLE_M3 / 2.0, facecolor="white", edgecolor="black", lw=0.9))
        draw_crosshair(ax, bx + mbx, by_zero + N3.BOT_BOLT_Y, r=3.2, color="#117864", lw=0.6)

    # =========================================================================
    # 3. Quick Fit-Check Checklist Box (Bottom-Right: X = 68..194, Y = 18..76)
    # =========================================================================
    ax.add_patch(patches.FancyBboxPatch(
        (68.0, 18.0), 126.0, 56.0, boxstyle="round,pad=0,rounding_size=3.0",
        facecolor="#f8f9f9", edgecolor="#abb2b9", lw=0.9
    ))
    ax.text(72.0, 69.5, "Page 1 Fit-Check Checklist (Before Ordering PrintJai):",
            ha="left", va="top", fontsize=7.6, fontweight="bold", color="#1b2631")
    checks = [
        "[ ] 1. Ruler check: Top scale bar measures EXACTLY 100.0 mm.",
        "[ ] 2. Arm v2.2 Hub: Lay CP-T 6mm steel flange on top circle —",
        "       all 4 M3 holes align dead-center on the 4 crosshairs!",
        "[ ] 3. Arm v2.2 Length: Hold paper on fridge motor shaft —",
        "       verify 215 mm tip cleanly clears hinge & catches door!",
        "[ ] 4. Pi-top [4] Base Tray: Set Pi-top inside dashed box —",
        "       easy +1.0 mm/side slip gap & right ports clear 4.5 mm curbs!",
    ]
    for i, line in enumerate(checks):
        ax.text(72.0, 62.5 - i * 6.0, line, ha="left", va="top", fontsize=6.4, color="#2c3e50")

    return fig


def build_page2():
    fig, ax = setup_a4_page(
        "FoodWarden 1:1 Fit-Check Sheet — Page 2/2: 5-Inch LCD Plate & Top Sensor Deck",
        "PRINT AT '100% / ACTUAL SIZE' (Turn OFF 'Fit to Page'!)  |  Verify the 100 mm bar first!"
    )

    # =========================================================================
    # 1. FULL 1:1 5-Inch LCD Backplate (123.4 x 79.9 mm)
    #    Centered at (lx, ly) = (105.0, 206.0)
    # =========================================================================
    lx, ly = 105.0, 206.0
    ax.text(lx, 254.0, "3. Node C Piece 2: 5-Inch LCD Backplate Face (123.4 x 79.9 mm)",
            ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#1f618d")
    ax.text(lx, 250.2, "LAY 5-INCH LCD SCREEN FACE-UP (HDMI & uUSB AT TOP!) DIRECTLY ON THIS OUTLINE",
            ha="center", va="bottom", fontsize=6.8, fontweight="bold", color="#c0392b")

    # PETG Backplate outer rectangle (X = -61.7..+61.7, u = -39.05..+40.85)
    u_bot = -C.LCD_H / 2.0
    u_top_plate = C.LCD_H / 2.0 + N3.PLATE_TOP_EXT
    ax.add_patch(patches.Rectangle(
        (lx - N3.TOWER_W / 2.0, ly + u_bot), N3.TOWER_W, u_top_plate - u_bot,
        facecolor="#ebf5fb", edgecolor="#1f618d", lw=1.2
    ))

    # Cutouts drawn in WHITE so you can immediately see clear openings!
    # 1a. Center 45-deg header cutout (symmetric -44..+44)
    center_cut = [(lx + x, ly + u) for x, u in [
        (-44.0, 0.0), (-20.0, -24.0), (+20.0, -24.0), (+44.0, 0.0), (+22.0, +22.0), (-22.0, +22.0)
    ]]
    ax.add_patch(patches.Polygon(center_cut, closed=True, facecolor="white", edgecolor="#1f618d", lw=0.9))
    ax.text(lx, ly - 1.0, "Open Center Cutout\n(26-pin Black Header\n+ Ribbon + IC)", ha="center", va="center", fontsize=6.0, color="#566573")

    # 1b. Top-edge HDMI / Micro-USB / 220-Inductor relief notch (13.0 mm deep -> clears 10.3 mm HDMI shell!)
    hdmi_cut = [(lx + x, ly + u) for x, u in [
        (-30.0, u_top_plate + 0.3), (+42.0, u_top_plate + 0.3),
        (+22.0, C.LCD_H / 2.0 - 13.0), (-24.0, C.LCD_H / 2.0 - 13.0)
    ]]
    ax.add_patch(patches.Polygon(hdmi_cut, closed=True, facecolor="white", edgecolor="#1f618d", lw=0.9))
    ax.text(lx + 1.0, ly + C.LCD_H / 2.0 - 6.0, "HDMI / uUSB / 220 Notch\n(13.0 mm deep)", ha="center", va="center", fontsize=5.6, color="#1f618d")

    # 1c. Open-Right Backlight Switch Cutout (X = +50.5..+61.7, u = -31.5..-17.5)
    ax.add_patch(patches.Rectangle(
        (lx + 50.5, ly - 31.5), (N3.TOWER_W / 2.0 - 50.5) + 0.3, 14.0,
        facecolor="white", edgecolor="#1f618d", lw=1.0
    ))
    # Actual backlight switch dashed box inside cutout (3.4 x 8.3 mm)
    sw_x = C.LCD_W / 2.0 - 3.3 - 3.4
    sw_u = -C.LCD_H / 2.0 + 10.4
    ax.add_patch(patches.Rectangle(
        (lx + sw_x, ly + sw_u), 3.4, 8.3,
        facecolor="#fadbd8", edgecolor="#c0392b", lw=0.8, linestyle="--"
    ))
    ax.text(lx + 64.0, ly - 24.5, "Backlight Switch\nOpen-Right Notch\n(3.4 x 8.3 mm)",
            ha="left", va="center", fontsize=5.8, fontweight="bold", color="#c0392b")

    # 1d. Actual 5-inch LCD PCB dashed outline (121.4 x 78.1 mm)
    ax.add_patch(patches.Rectangle(
        (lx - C.LCD_W / 2.0, ly - C.LCD_H / 2.0), C.LCD_W, C.LCD_H,
        fill=False, edgecolor="#1b2631", lw=0.8, linestyle="--"
    ))

    # 1e. 2x Caliper-Verified TOP Brass-Pole Locking Holes (Ø3.6 mm)
    for label, hx_stud in (("Left Brass\n(S1=21.7)", C.LCD_LEFT_STUD_X), ("Right Brass\n(3.3)", C.LCD_RIGHT_STUD_X)):
        ax.add_patch(patches.Circle((lx + hx_stud, ly + C.LCD_TOP_STUD_U), 1.8, facecolor="white", edgecolor="black", lw=1.0))
        ax.add_patch(patches.Circle((lx + hx_stud, ly + C.LCD_TOP_STUD_U), C.LCD_STANDOFF_DIA / 2.0, fill=False, edgecolor="#d4ac0d", lw=0.7, linestyle="--"))
        draw_crosshair(ax, lx + hx_stud, ly + C.LCD_TOP_STUD_U, r=4.2, color="#c0392b", lw=0.7)
    ax.text(lx + C.LCD_LEFT_STUD_X - 5.0, ly + C.LCD_TOP_STUD_U - 5.5, "Left Pole\n(S1=21.7, S2=2.2)",
            ha="center", va="top", fontsize=5.4, color="#c0392b")
    ax.text(lx + C.LCD_RIGHT_STUD_X + 7.5, ly + C.LCD_TOP_STUD_U, "Right Pole\n(3.3, S2=2.2)",
            ha="left", va="center", fontsize=5.4, color="#c0392b")

    # =========================================================================
    # 2. FULL 1:1 Piece 3: Top Sensor Deck Top-Down Footprint (123.4 x 57.0 mm)
    #    Centered at dx = 105.0; DECK_Y_FRONT (110.0) -> page Y = 92.0 mm (top at 149.0 mm!)
    # =========================================================================
    dx = 105.0
    dy0 = 92.0 - N3.DECK_Y_FRONT  # World Y=110 -> page Y = 92.0 mm!
    deck_d = N3.TOP_FLANGE_Y1 - N3.DECK_Y_FRONT  # 57.0 mm

    ax.text(dx, 154.5, "4. Node C Piece 3: Top Sensor Deck (123.4 x 57.0 mm) — Top-Down View",
            ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#6c3483")
    ax.text(dx, 151.0, "Test Logitech C270 clip between rails, and stand PIR PCB vertically into rear 32.5 x 3.4 mm slot!",
            ha="center", va="bottom", fontsize=6.3, color="#566573")

    # Outer deck outline
    ax.add_patch(patches.FancyBboxPatch(
        (dx - N3.TOWER_W / 2.0, dy0 + N3.DECK_Y_FRONT), N3.TOWER_W, deck_d,
        boxstyle="round,pad=0,rounding_size=3.0", facecolor="#f5eef8", edgecolor="#6c3483", lw=1.2
    ))
    # Center Open Rear Bay (68 x 24 mm)
    ax.add_patch(patches.FancyBboxPatch(
        (dx - 34.0, dy0 + N3.PERCH_Y_BACK), 68.0, N3.SPINE_Y0 - N3.PERCH_Y_BACK,
        boxstyle="round,pad=0,rounding_size=3.0", facecolor="white", edgecolor="#6c3483", lw=1.0
    ))
    ax.text(dx, dy0 + (N3.PERCH_Y_BACK + N3.SPINE_Y0) / 2.0, "OPEN REAR BAY (68 x 24 mm)\nC270 Tail + HDMI Cables",
            ha="center", va="center", fontsize=6.0, color="#566573")

    # Webcam Guiding Rails (37.3 mm inner channel for 36.3 mm C270 clip!)
    rail_half = N3.CAM_RAIL_GAP / 2.0
    for side in (-1.0, +1.0):
        rx = dx + side * rail_half if side > 0 else dx - rail_half - N3.CAM_RAIL_W
        ax.add_patch(patches.Rectangle(
            (rx, dy0 + N3.DECK_Y_FRONT), N3.CAM_RAIL_W, N3.PERCH_Y_BACK - N3.DECK_Y_FRONT,
            facecolor="#8e44ad", edgecolor="#4a235a", lw=0.8
        ))
    # Dashed C270 clip footprint (36.3 x 17 mm)
    ax.add_patch(patches.Rectangle(
        (dx - C.CAM_CLIP_W / 2.0, dy0 + N3.DECK_Y_FRONT), C.CAM_CLIP_W, N3.PERCH_Y_BACK - N3.DECK_Y_FRONT,
        fill=False, edgecolor="#1b2631", lw=0.8, linestyle="--"
    ))
    ax.text(dx, dy0 + N3.DECK_Y_FRONT + 8.5, "C270 Clip (36.3 mm)\n37.3 mm rail gap", ha="center", va="center", fontsize=5.8, color="#1b2631")

    # Raised Rear PIR Twin C-Channel Pillars & 32.5 x 3.4 mm PCB+Capacitor Slot!
    pillar_w = N3.PIR_POD_W / 2.0 - 11.5
    for side in (-1.0, +1.0):
        px0 = dx + 11.5 if side > 0 else dx - N3.PIR_POD_W / 2.0
        ax.add_patch(patches.Rectangle(
            (px0, dy0 + N3.PIR_Y0), pillar_w, N3.PIR_POD_D,
            facecolor="#bb8fce", edgecolor="#4a235a", lw=0.9
        ))
    # Exact 32.5 x 3.4 mm PCB+Capacitor Slot drawn clearly in WHITE!
    ax.add_patch(patches.Rectangle(
        (dx - N3.PIR_SLOT_W / 2.0, dy0 + N3.PIR_Y0 + 2.2), N3.PIR_SLOT_W, N3.PIR_SLOT_D,
        facecolor="white", edgecolor="#c0392b", lw=1.0
    ))
    # Dashed 31.9 x 2.8 mm PIR PCB+Cap footprint inside slot
    ax.add_patch(patches.Rectangle(
        (dx - C.PIR_PCB_H / 2.0, dy0 + N3.PIR_Y0 + 2.2 + 0.3), C.PIR_PCB_H, 2.8,
        fill=False, edgecolor="black", lw=0.6, linestyle="--"
    ))
    ax.text(dx, dy0 + N3.PIR_Y0 + N3.PIR_POD_D + 1.2, "PIR Slot: 32.5 x 3.4 mm\n(clears 2.8 mm PCB+caps!)",
            ha="center", va="bottom", fontsize=5.4, fontweight="bold", color="#c0392b")

    # 4x Top M3 Bolt Holes (X = -50, -30, +30, +50 at Y = 161.5 mm)
    for mbx in N3.TOP_BOLT_XS:
        ax.add_patch(patches.Circle((dx + mbx, dy0 + N3.TOP_BOLT_Y), 3.1, fill=False, edgecolor="#6c3483", lw=0.6, linestyle=":"))
        ax.add_patch(patches.Circle((dx + mbx, dy0 + N3.TOP_BOLT_Y), C.HOLE_M3 / 2.0, facecolor="white", edgecolor="black", lw=0.9))
        draw_crosshair(ax, dx + mbx, dy0 + N3.TOP_BOLT_Y, r=3.2, color="#6c3483", lw=0.6)

    # =========================================================================
    # 3. Bottom Quick-Check Gauges (Y = 18..76 mm):
    #    3A. 1:1 Horizontal PIR Front Elevation (38.3 x 41.5 mm)
    #    3B. 1:1 Cross-Section Gauge for C270 8.0 mm Perch & PIR 3.4 mm Slot
    # =========================================================================
    # 3A: PIR Front Elevation centered at (52, 24)
    gx, gy = 52.0, 22.0
    ax.text(gx, gy + 45.5, "5A. PIR Front Fit (31.9 x 24.2 mm)", ha="center", va="bottom", fontsize=7.4, fontweight="bold", color="#6c3483")
    ax.text(gx, gy + 42.5, "Lay PIR flat here (cable DOWN!)", ha="center", va="bottom", fontsize=5.8, color="#566573")
    for side in (-1.0, +1.0):
        px0 = gx + 11.5 if side > 0 else gx - N3.PIR_POD_W / 2.0
        ax.add_patch(patches.Rectangle((px0, gy), pillar_w, N3.PIR_RISER_H + N3.PIR_POD_H, facecolor="#f5eef8", edgecolor="#6c3483", lw=1.0))
    # PIR PCB outline sitting on top of 16 mm riser pillars
    ax.add_patch(patches.Rectangle(
        (gx - C.PIR_PCB_H / 2.0, gy + N3.PIR_RISER_H), C.PIR_PCB_H, C.PIR_PCB_W,
        facecolor="#ebf5fb", edgecolor="#1b2631", lw=0.8, linestyle="--"
    ))
    ax.add_patch(patches.Rectangle(
        (gx - C.PIR_DOME_BASE / 2.0, gy + N3.PIR_RISER_H + (C.PIR_PCB_W - C.PIR_DOME_BASE) / 2.0),
        C.PIR_DOME_BASE, C.PIR_DOME_BASE, facecolor="white", edgecolor="#7f8c8d", lw=0.8
    ))
    ax.text(gx, gy + 8.0, "23 x 16 mm\nCable Tunnel", ha="center", va="center", fontsize=5.6, color="#c0392b")

    # 3B: Side-Profile Perch Thickness (8.0 mm) + Page 2 Checklist (X = 95..194, Y = 18..76)
    ax.add_patch(patches.FancyBboxPatch(
        (94.0, 18.0), 100.0, 56.0, boxstyle="round,pad=0,rounding_size=3.0",
        facecolor="#f8f9f9", edgecolor="#abb2b9", lw=0.9
    ))
    ax.text(98.0, 69.5, "Page 2 Fit-Check Checklist:", ha="left", va="top", fontsize=7.6, fontweight="bold", color="#1b2631")
    checks2 = [
        "[ ] 1. 5\" LCD Face-UP on Box 3: Top 2 brass poles drop",
        "       directly onto the 2 red crosshairs!",
        "[ ] 2. 5\" LCD Backlight Switch sits cleanly inside the",
        "       open-right white notch (red dashed box)!",
        "[ ] 3. 5\" LCD 26-pin header & HDMI/uUSB sit cleanly",
        "       inside the white cutouts!",
        "[ ] 4. C270 clip fits inside the 37.3 mm guiding rails!",
        "[ ] 5. PIR slides into the 32.5 x 3.4 mm slot (caps clear)!",
    ]
    for i, line in enumerate(checks2):
        ax.text(98.0, 62.5 - i * 5.2, line, ha="left", va="top", fontsize=6.1, color="#2c3e50")

    return fig


def main():
    pdf_path = OUT_DIR / "fit_check_arm_v2_and_node_c_A4_1to1.pdf"
    p1_png = RENDER_DIR / "fit_check_page1_preview.png"
    p2_png = RENDER_DIR / "fit_check_page2_preview.png"

    fig1 = build_page1()
    fig2 = build_page2()

    with PdfPages(str(pdf_path)) as pdf:
        pdf.savefig(fig1, dpi=300)
        pdf.savefig(fig2, dpi=300)

    fig1.savefig(str(p1_png), dpi=150)
    fig2.savefig(str(p2_png), dpi=150)
    plt.close(fig1)
    plt.close(fig2)

    print(f"Saved 2-page 1:1 A4 PDF: {pdf_path}")
    print(f"Saved preview PNGs: {p1_png.name}, {p2_png.name}")


if __name__ == "__main__":
    main()
