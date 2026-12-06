"""
Generates an exact 1:1 millimeter-scale A4 PDF fit-check template (210 x 297 mm)
so the user can print on regular paper at "100% / Actual Size" and physically
test-fit the JGY-370 motor, limit switch, TCRT5000 IR PCB, magnet, and lever arm
length/sweep before ordering 3D prints!
"""

from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
import numpy as np

import params as P

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "output"
RENDER_DIR = ROOT / "renders"


def draw_crosshair(ax, x, y, r=3.0, color="#c0392b", lw=0.7):
    ax.plot([x - r, x + r], [y, y], color=color, lw=lw)
    ax.plot([x, x], [y - r, y + r], color=color, lw=lw)


def build_a4_template():
    # Exact ISO A4 dimensions in mm: 210 x 297 mm
    A4_W, A4_H = 210.0, 297.0
    fig = plt.figure(figsize=(A4_W / 25.4, A4_H / 25.4), dpi=300, facecolor="white")
    # Axes covers 100% of the physical page -> 1 data unit == 1.000 mm!
    ax = fig.add_axes([0.0, 0.0, 1.0, 1.0])
    ax.set_xlim(0, A4_W)
    ax.set_ylim(0, A4_H)
    ax.set_aspect("equal")
    ax.axis("off")

    # Subtle safe-margin border (10 mm inset)
    ax.add_patch(patches.Rectangle((10, 10), A4_W - 20, A4_H - 20, fill=False, edgecolor="#d0d3d4", lw=0.6, linestyle="--"))

    # Title & Printing Instructions
    ax.text(105, 282, "FoodWarden Node D0 — 1:1 Scale Paper Fit-Check Sheet (A4)",
            ha="center", va="center", fontsize=12, fontweight="bold", color="#1b2631")
    ax.text(105, 276, "PRINT AT '100% / ACTUAL SIZE' (Turn OFF 'Fit to Page'!)  |  Verify the 100 mm bar below with a ruler first!",
            ha="center", va="center", fontsize=8, fontweight="bold", color="#c0392b")

    # -------------------------------------------------------------------------
    # 0. Exact 100.0 mm Calibration Ruler Bar (X = 55 to 155, Y = 264..270)
    # -------------------------------------------------------------------------
    rx0, ry0 = 55.0, 264.0
    ax.add_patch(patches.Rectangle((rx0, ry0), 100.0, 5.0, facecolor="#f2f4f4", edgecolor="black", lw=0.9))
    for mm in range(0, 101, 5):
        tick_h = 5.0 if mm % 10 == 0 else 2.5
        ax.plot([rx0 + mm, rx0 + mm], [ry0, ry0 + tick_h], color="black", lw=0.7 if mm % 10 == 0 else 0.4)
        if mm % 20 == 0:
            ax.text(rx0 + mm, ry0 - 1.5, f"{mm}", ha="center", va="top", fontsize=6.5)
    ax.text(rx0 + 50, ry0 + 6.2, "SCALE CHECK: Must measure EXACTLY 100.0 mm (10.0 cm)",
            ha="center", va="bottom", fontsize=7.5, fontweight="bold")

    # =========================================================================
    # 1. Part 1A: Baseplate + Motor + Limit Switch Top-Down Footprint (82 x 78 mm)
    # Place shaft center at (ox, oy) = (64, 188)
    # =========================================================================
    ox, oy = 66.0, 184.0
    ax.text(ox - 3, oy + 69, "1A. Motor Baseplate + Barrel + Switch (82 x 78 mm)",
            ha="center", va="bottom", fontsize=8.3, fontweight="bold", color="#1f618d")
    ax.text(ox - 3, oy + 65.5, "Place JGY-370 motor & switch directly on paper, or cut out for hinge cover",
            ha="center", va="bottom", fontsize=6.4, color="#566573")

    # Baseplate outline
    ax.add_patch(patches.FancyBboxPatch(
        (ox + P.BASE_X_LEFT, oy + P.BASE_Y_FRONT),
        P.BASE_X_RIGHT - P.BASE_X_LEFT, P.BASE_Y_BACK - P.BASE_Y_FRONT,
        boxstyle=f"round,pad=0,rounding_size={P.BASE_CORNER_R}",
        facecolor="#ebf5fb", edgecolor="#1f618d", lw=1.2
    ))
    # Gearbox pocket (46.5 x 32.5 mm)
    pw, pl = P.GEARBOX_W + P.CLEARANCE_POCKET, P.GEARBOX_L + P.CLEARANCE_POCKET
    ax.add_patch(patches.Rectangle(
        (ox - pw / 2, oy + P.GEARBOX_Y_CENTER - pl / 2), pw, pl,
        fill=False, edgecolor="#2c3e50", lw=1.0, linestyle="-"
    ))
    ax.text(ox, oy + P.GEARBOX_Y_CENTER, "Gearbox\n46.5 x 32.5", ha="center", va="center", fontsize=6.5, color="#2c3e50")
    # Off-center barrel outline (24.2 x 31.0 at X = -2.2 mm)
    ax.add_patch(patches.Rectangle(
        (ox + P.BARREL_OFFSET_X - P.BARREL_DIA / 2, oy + P.GEARBOX_Y_BACK), P.BARREL_DIA, P.BARREL_L,
        fill=False, edgecolor="#7f8c8d", lw=0.9, linestyle="--"
    ))
    ax.text(ox + P.BARREL_OFFSET_X, oy + P.GEARBOX_Y_BACK + 15, "Barrel\n24.2 dia\n(offset)",
            ha="center", va="center", fontsize=6, color="#566573")
    # Barrel relief cutout outline [-16.25, +12.5]
    ax.add_patch(patches.Rectangle(
        (ox - pw / 2, oy + P.GEARBOX_Y_BACK), 12.5 + pw / 2, P.BASE_Y_BACK - P.GEARBOX_Y_BACK,
        fill=False, edgecolor="#2980b9", lw=0.6, linestyle=":"
    ))
    # 6 mm D-shaft circle
    ax.add_patch(patches.Circle((ox, oy), P.SHAFT_DIA / 2, fill=False, edgecolor="#c0392b", lw=1.0))
    draw_crosshair(ax, ox, oy, r=5.0)
    # Limit switch body + unpressed red roller
    sw_x0 = ox + P.SW_EAR_X_INNER + P.SW_EAR_THICK
    ax.add_patch(patches.Rectangle(
        (sw_x0, oy + P.SW_BODY_Y_FRONT), P.SW_BODY_W, P.SW_BODY_H,
        facecolor="#d5d8dc", edgecolor="black", lw=0.9
    ))
    roller_y = oy + P.SW_BODY_Y_FRONT - P.SW_ROLLER_PROTRUSION + P.SW_ROLLER_DIA / 2
    ax.add_patch(patches.Circle((sw_x0 + P.SW_BODY_W / 2, roller_y), P.SW_ROLLER_DIA / 2,
                                facecolor="#e74c3c", edgecolor="black", lw=0.7))
    ax.text(sw_x0 + 3, oy + P.SW_BODY_Y_FRONT + P.SW_BODY_H + 2, "Switch", ha="center", va="bottom", fontsize=5.5)

    # =========================================================================
    # 2. Part 1B: Gearbox Top Cap Pattern (54.5 x 46.0 mm)
    # Place shaft center at (cx, cy) = (158, 198)
    # =========================================================================
    cx, cy = 158.0, 198.0
    ax.text(cx, cy + 43, "1B. Gearbox Top Cap (18 x 33 mm M3)",
            ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#117864")
    ax.text(cx, cy + 39.5, "Hold over top of gearbox to check 4x M3 & shaft",
            ha="center", va="bottom", fontsize=6.5, color="#566573")

    ax.add_patch(patches.FancyBboxPatch(
        (cx - P.GEARBOX_W / 2, cy + P.GEARBOX_Y_FRONT), P.GEARBOX_W, P.GEARBOX_L,
        boxstyle="round,pad=0,rounding_size=2.5", facecolor="#e8f8f5", edgecolor="#117864", lw=1.1
    ))
    wing_span = 2.0 * (P.TOWER_HOLE_X + P.TOWER_W / 2.0)
    ax.add_patch(patches.FancyBboxPatch(
        (cx - wing_span / 2, cy + P.TOWER_Y_CENTER - P.TOWER_L / 2), wing_span, P.TOWER_L,
        boxstyle="round,pad=0,rounding_size=2.5", facecolor="#e8f8f5", edgecolor="#117864", lw=1.1
    ))
    # 16 mm shaft cutout
    ax.add_patch(patches.Circle((cx, cy), P.CAP_SHAFT_CUTOUT_DIA / 2, facecolor="white", edgecolor="#117864", lw=1.0))
    ax.add_patch(patches.Circle((cx, cy), P.SHAFT_DIA / 2, fill=False, edgecolor="#c0392b", lw=0.8, linestyle="--"))
    draw_crosshair(ax, cx, cy, r=9.5)
    # 4x M3 gearbox holes (asymmetric Y = -9.0, +24.0 mm) + 2x tower holes
    for sx in (-1, 1):
        for hy_rel in (P.M3_Y_FRONT, P.M3_Y_BACK):
            hx = cx + sx * P.M3_PATTERN_X / 2.0
            hy = cy + hy_rel
            # Draw the 3.45 x 4.45 mm micro-slotted hole + 7.5 mm dashed boss ring
            m3_r = (3.0 + P.CLEARANCE_HOLE_M3) / 2.0
            ax.add_patch(patches.Circle((hx, hy), P.M3_BOSS_DIA / 2.0, fill=False, edgecolor="#95a5a6", lw=0.6, linestyle=":"))
            ax.add_patch(patches.FancyBboxPatch(
                (hx - m3_r, hy - m3_r - 0.5), 2 * m3_r, 2 * m3_r + 1.0,
                boxstyle=f"round,pad=0,rounding_size={m3_r}", facecolor="white", edgecolor="black", lw=0.9
            ))
            draw_crosshair(ax, hx, hy, r=3.5, color="#117864")
        tx = cx + sx * P.TOWER_HOLE_X
        ty = cy + P.TOWER_Y_CENTER
        ax.add_patch(patches.Circle((tx, ty), (3.0 + P.CLEARANCE_HOLE_M3) / 2, facecolor="white", edgecolor="black", lw=0.9))
        draw_crosshair(ax, tx, ty, r=3.0, color="#117864")

    # =========================================================================
    # 3. Part 3: Magnetic IR Sensor Stand — Base Magnet Circle & Front PCB Hole Pattern
    # =========================================================================
    # 3a. Base + Magnet pocket (30 x 26 mm) at (bx, by) = (55, 118)
    bx, by = 55.0, 118.0
    ax.text(bx, by + 30, "3A. IR Stand Base & Ø15.4 Magnet Pocket",
            ha="center", va="bottom", fontsize=8, fontweight="bold", color="#6c3483")
    ax.add_patch(patches.FancyBboxPatch(
        (bx - P.IR_BASE_W / 2, by), P.IR_BASE_W, P.IR_BASE_D,
        boxstyle="round,pad=0,rounding_size=3.0", facecolor="#f5eef8", edgecolor="#6c3483", lw=1.1
    ))
    mag_y = by + P.IR_WALL_T + (P.IR_BASE_D - P.IR_WALL_T) / 2.0
    ax.add_patch(patches.Circle((bx, mag_y), (P.MAGNET_DIA + P.CLEARANCE_MAGNET) / 2, facecolor="white", edgecolor="#6c3483", lw=1.0))
    ax.add_patch(patches.Circle((bx, mag_y), P.MAGNET_DIA / 2, fill=False, edgecolor="#c0392b", lw=0.7, linestyle="--"))
    draw_crosshair(ax, bx, mag_y, r=9.0, color="#6c3483")
    ax.text(bx, by - 2.5, "Drop your Ø15 mm magnet inside circle", ha="center", va="top", fontsize=6.2, color="#566573")

    # 3b. Front PCB Wall Pattern (30 x 20.75 mm) at (wx, wy) = (145, 118)
    wx, wy = 145.0, 118.0
    ax.text(wx, wy + 25, "3B. IR Front Wall (12.2 mm c2c @ Z=14 mm)",
            ha="center", va="bottom", fontsize=8, fontweight="bold", color="#6c3483")
    ax.add_patch(patches.Rectangle(
        (wx - P.IR_BASE_W / 2, wy), P.IR_BASE_W, P.IR_WALL_H,
        facecolor="#f5eef8", edgecolor="#6c3483", lw=1.1
    ))
    # Ghost PCB outline (41.8 x 10.5 mm)
    sensor_x = -2.0
    pcb_x0 = wx + sensor_x - P.IR_SENSOR_FROM_END
    ax.add_patch(patches.Rectangle(
        (pcb_x0, wy + P.IR_OPTICAL_Z - P.IR_PCB_W / 2), P.IR_PCB_L, P.IR_PCB_W,
        fill=False, edgecolor="#7f8c8d", lw=0.8, linestyle="--"
    ))
    h1x = wx + sensor_x - P.IR_HOLE_C2C / 2.0
    h2x = wx + sensor_x + P.IR_HOLE_C2C / 2.0
    hz = wy + P.IR_OPTICAL_Z
    m3_r = (3.0 + P.CLEARANCE_HOLE_M3) / 2.0
    ax.add_patch(patches.Circle((h1x, hz), m3_r, facecolor="white", edgecolor="black", lw=0.9))
    draw_crosshair(ax, h1x, hz, r=3.5, color="#c0392b")
    # Horizontal slot (5.0 x 3.45 mm)
    ax.add_patch(patches.FancyBboxPatch(
        (h2x - 2.5, hz - m3_r), 5.0, 2 * m3_r,
        boxstyle=f"round,pad=0,rounding_size={m3_r}", facecolor="white", edgecolor="black", lw=0.9
    ))
    draw_crosshair(ax, h2x, hz, r=3.5, color="#c0392b")
    ax.text(wx, wy - 2.5, "Lay TCRT5000 PCB directly on dashed outline", ha="center", va="top", fontsize=6.2, color="#566573")

    # =========================================================================
    # 4. Part 2: Full-Size 1:1 Lever Arm (191.5 x 22.0 mm) across bottom of A4!
    # Shaft at (ax0, ay0) = (31, 56), tip at (191, 56) -> X = [9, 200.5] fits 210 mm A4!
    # =========================================================================
    ax0, ay0 = 31.0, 56.0
    ax.text(105, ay0 + 18, "2. Full-Size 160 mm Lever Arm (191.5 x 22 mm) — Cut out to test sweep & cabinet clearance!",
            ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#d35400")

    # Pinch-clamp ears (-22 to 0, width 13 mm)
    ax.add_patch(patches.Rectangle((ax0 - 22.0, ay0 - 6.5), 22.0, 13.0, facecolor="#fef5e7", edgecolor="#d35400", lw=1.1))
    # Tapered beam polygon
    beam_pts = [
        (ax0, ay0 + 8.5),
        (ax0 + P.ARM_LENGTH_C2C, ay0 + 6.5),
        (ax0 + P.ARM_LENGTH_C2C, ay0 - 6.5),
        (ax0, ay0 - 8.5),
    ]
    ax.add_patch(patches.Polygon(beam_pts, closed=True, facecolor="#fef5e7", edgecolor="#d35400", lw=1.1))
    # D-hub & M5 tip boss circles
    ax.add_patch(patches.Circle((ax0, ay0), 11.0, facecolor="#fef5e7", edgecolor="#d35400", lw=1.1))
    ax.add_patch(patches.Circle((ax0 + P.ARM_LENGTH_C2C, ay0), 9.5, facecolor="#fef5e7", edgecolor="#d35400", lw=1.1))
    # 2.0 mm flex slit
    ax.add_patch(patches.Rectangle((ax0 - 22.2, ay0 - 1.0), 22.2, 2.0, facecolor="white", edgecolor="#d35400", lw=0.8))
    # D-bore (6.3 mm) + M5 hole (5.45 mm) + 24 mm roller wheel dashed circle!
    ax.add_patch(patches.Circle((ax0, ay0), P.DHUB_BORE_DIA / 2, facecolor="white", edgecolor="black", lw=0.9))
    draw_crosshair(ax, ax0, ay0, r=7.0)
    ax.add_patch(patches.Circle((ax0 + P.ARM_LENGTH_C2C, ay0), (5.0 + P.CLEARANCE_HOLE_M5) / 2, facecolor="white", edgecolor="black", lw=0.9))
    ax.add_patch(patches.Circle((ax0 + P.ARM_LENGTH_C2C, ay0), P.WHEEL_OD / 2, fill=False, edgecolor="#7f8c8d", lw=0.8, linestyle="--"))
    draw_crosshair(ax, ax0 + P.ARM_LENGTH_C2C, ay0, r=7.0)
    # 160.0 mm dimension line
    ax.annotate("", xy=(ax0 + P.ARM_LENGTH_C2C, ay0 - 15), xytext=(ax0, ay0 - 15),
                arrowprops=dict(arrowstyle="<->", color="#1b2631", lw=0.9))
    ax.text(ax0 + P.ARM_LENGTH_C2C / 2, ay0 - 17, "160.0 mm center-to-center  (dashed circle = Ø24 mm roller wheel)",
            ha="center", va="top", fontsize=7.2, color="#1b2631")

    # Footer note
    ax.text(105, 16, "Tip: Poke the 6 mm motor shaft through the D-hub crosshair on cutout #2 to verify physical door reach & cabinet clearance!",
            ha="center", va="center", fontsize=7.2, style="italic", color="#566573")

    pdf_path = OUT_DIR / "d0_fit_check_1to1_A4.pdf"
    png_path = RENDER_DIR / "d0_fit_check_1to1_A4_preview.png"
    fig.savefig(pdf_path, format="pdf")
    fig.savefig(png_path, format="png", dpi=150)
    plt.close(fig)
    print(f"Saved exact 1:1 A4 template -> {pdf_path}")
    print(f"Saved preview PNG             -> {png_path}")


if __name__ == "__main__":
    build_a4_template()
