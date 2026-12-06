"""
Exports clean, presentation-ready FINAL IRL-Colored Assemblies (.glb + .step) for BOTH:
  1. Node D (Door Actuator): `3dmodel/output/final/node_d_door_final.{glb,step}`
       - Pastel Light Blue PETG Baseplate (1A) & Top Cap (1B)
       - Gray PETG Arm v2.2 (215 mm)
       - Brushed Steel CP-T 6mm Flange Coupling + Gunmetal JGY-370 Motor + Black Limit Switch + Stainless M5 Bolt & Wheel
  2. Node C (Camera & Gateway Stand): `3dmodel/output/final/node_c_camera_final.{glb,step}`
       - Dark Green PETG Base Frame & 45° LCD Cradle (PLATE_A)
       - Crisp White PLA Rounded Side Legs & Top Sensor Bar (PLATE_B)
       - Realistic Pi-top [4] (Charcoal body + Teal bottom rim), 5-inch LCD (Blue PCB + Black Glass + Gold Brass Standoffs),
         Matte Black Logitech C270, DFRobot PIR (Black PCB + White Fresnel Dome), and Stainless Steel M3 Fasteners!

Both GLB (glTF 2.0 PBR materials) and STEP (AP214/AP242 per-solid RGB) preserve all part colors natively.
"""

import copy
import math
from pathlib import Path

import matplotlib
matplotlib.use("Agg")

from build123d import (
    Align,
    Box,
    BuildPart,
    BuildSketch,
    Color,
    Compound,
    Cylinder,
    Location,
    Locations,
    Plane,
    Rectangle,
    RectangleRounded,
    Sphere,
    export_gltf,
    export_step,
    extrude,
)

import params as P
import node_c_params as C
import node_c_skeletal as S
from part1a_motor_baseplate import build_part1a
from part1b_gearbox_top_cap import build_part1b
from part2_lever_arm_v2 import (
    ARM_V2_LENGTH_C2C,
    FLANGE_HOLE_R,
    build_ghost_flange_coupling,
    build_part2_v2,
)
from hardware_ghosts import (
    build_ghost_drop_bolt_and_wheel,
    build_ghost_limit_switch,
    build_ghost_motor,
)
from build_all import render_assembly, shape_to_trimesh

ROOT = Path(__file__).resolve().parent.parent
OUT_FINAL = ROOT / "output" / "final"
RENDER_DIR = ROOT / "renders"
OUT_FINAL.mkdir(parents=True, exist_ok=True)


def colored(shape, rgba, label: str):
    s = copy.copy(shape)
    s.color = Color(*rgba)
    s.label = label
    return s


# =============================================================================
# Realistic Multi-Color IRL Hardware Models for Node C
# =============================================================================
def build_irl_pitop_parts():
    """Pi-top [4] split into signature Teal Bottom Rim (4 mm) + Dark Charcoal Body."""
    with BuildPart() as rim:
        with Locations((0, C.POCKET_D / 2.0, S.BASE_FLOOR_T + 1.0)):
            Box(C.PITOP_W, C.PITOP_D, C.PITOP_TEAL_RIM_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    with BuildPart() as body:
        with Locations((0, C.POCKET_D / 2.0, S.BASE_FLOOR_T + 1.0 + C.PITOP_TEAL_RIM_H)):
            Box(C.PITOP_W - 1.2, C.PITOP_D - 1.2, C.PITOP_BODY_H - C.PITOP_TEAL_RIM_H,
                align=(Align.CENTER, Align.CENTER, Align.MIN))
    return rim.part, body.part


def build_irl_lcd_parts():
    """5-inch LCD split into Blue PCB, Dark Glass Screen, Black Rear Header/Switch, and Gold Brass Standoffs."""
    lcd_plane = Plane(origin=(0, S.LCD_CENTER_Y, S.LCD_CENTER_Z), x_dir=(1, 0, 0), z_dir=(0, -S.SIN45, S.COS45))
    with BuildPart() as pcb:
        with BuildSketch(lcd_plane):
            Rectangle(C.LCD_W, C.LCD_H)
        extrude(amount=1.6)
    with BuildPart() as glass:
        with BuildSketch(lcd_plane.offset(1.6)):
            Rectangle(C.LCD_W - 4.0, C.LCD_H - 4.0)
        extrude(amount=4.4)
    with BuildPart() as black_bits:
        with BuildSketch(lcd_plane):
            with Locations((8.0, -8.0)):
                Rectangle(34.0, 6.0)
        extrude(amount=-C.LCD_REAR_HEADER_H)
        with BuildSketch(lcd_plane):
            with Locations((C.LCD_W / 2.0 - 3.3 - 3.4 / 2.0, -C.LCD_H / 2.0 + 10.4 + 8.3 / 2.0)):
                Rectangle(3.4, 8.3)
        extrude(amount=-6.3)
    with BuildPart() as brass:
        with BuildSketch(lcd_plane):
            for hx in (C.LCD_LEFT_STUD_X, C.LCD_RIGHT_STUD_X):
                with Locations((hx, C.LCD_TOP_STUD_U)):
                    RectangleRounded(C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA, C.LCD_STANDOFF_DIA / 2.0 - 0.01)
        extrude(amount=-C.LCD_STANDOFF_LEN)
    return pcb.part, glass.part, black_bits.part, brass.part


def build_irl_pir_parts():
    """DFRobot SEN0018 PIR split into Matte Black PCB, Milk-White Fresnel Dome, and Off-White JST Plug."""
    pir_cz = S.DECK_Z1 + S.PIR_RISER_H + C.PIR_PCB_W / 2.0
    pcb_cy = S.PIR_Y0 + 2.2 + S.PIR_SLOT_D / 2.0
    with BuildPart() as pcb:
        with Locations((S.PIR_CX, pcb_cy, pir_cz)):
            Box(C.PIR_PCB_H, 1.8, C.PIR_PCB_W)
    with BuildPart() as dome:
        # Square lens collar + spherical white Fresnel dome facing forward (-Y)
        with Locations((S.PIR_CX, pcb_cy - 0.9 - 2.0, pir_cz)):
            Box(C.PIR_DOME_BASE, 4.0, C.PIR_DOME_BASE)
        with Locations((S.PIR_CX, pcb_cy - 0.9 - 3.5, pir_cz)):
            Sphere(radius=C.PIR_DOME_BASE / 2.0 - 0.8)
    with BuildPart() as jst:
        with Locations((S.PIR_CX + 3.0, pcb_cy + 3.5, S.DECK_Z1 + S.PIR_RISER_H + 1.5)):
            Box(9.0, 5.5, 6.5)
    return pcb.part, dome.part, jst.part


def build_irl_stainless_fasteners_node_c():
    """Realistic 12x Stainless M3 Locknuts + Screw Heads on the 6 side-leg joints."""
    with BuildPart() as hw:
        for side in (-1.0, +1.0):
            # Nut on inner face of mounting ear + pan screw head on outer face of side leg
            nx = -S.EAR_X_IN + 0.05 if side < 0 else S.EAR_X_IN - 3.85
            sx = -S.LEG_X_OUT - 2.2 if side < 0 else S.LEG_X_OUT
            pts = [(by, S.BASE_BOLT_Z) for by in S.BASE_BOLT_YS]
            pts += [S._lcd_uv_to_yz(bu, S.LCD_BOLT_V) for bu in S.LCD_BOLT_US]
            pts += [(ty, S.TOP_BOLT_Z) for ty in S.TOP_BOLT_YS]
            for (py, pz) in pts:
                with Locations((nx, py, pz)):
                    Cylinder(radius=2.9, height=3.8, rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN))
                with Locations((sx, py, pz)):
                    Cylinder(radius=2.8, height=2.2, rotation=(0, 90, 0), align=(Align.CENTER, Align.CENTER, Align.MIN))
    return hw.part


def build_irl_stainless_fasteners_node_d():
    """4x Stainless M3 Locknuts sitting cleanly on top of the CP-T 6mm Steel Flange."""
    with BuildPart() as hw:
        for ang_deg in (45, 135, 225, 315):
            ang = math.radians(ang_deg)
            mx = FLANGE_HOLE_R * math.cos(ang)
            my = FLANGE_HOLE_R * math.sin(ang)
            with Locations((mx, my, P.ARM_BOTTOM_Z + 10.0)):
                Cylinder(radius=2.9, height=3.8, align=(Align.CENTER, Align.CENTER, Align.MIN))
    return hw.part


def main():
    print("=" * 84)
    print("Building Presentation-Ready FINAL IRL-Colored Assemblies (GLB + STEP)")
    print("=" * 84)

    # =========================================================================
    # 1. FINAL Node D (Door Actuator) — IRL Colors
    # =========================================================================
    LIGHT_BLUE_PETG = (0.53, 0.76, 0.90, 1.0)
    GRAY_PETG       = (0.48, 0.50, 0.52, 1.0)
    STEEL_SILVER    = (0.76, 0.78, 0.80, 1.0)
    MOTOR_GUNMETAL  = (0.56, 0.58, 0.62, 1.0)
    MATTE_BLACK     = (0.14, 0.15, 0.17, 1.0)

    p1a = build_part1a()
    p1b_asm = build_part1b().moved(Location((0, 0, P.M3_BOSS_TOP_Z)))
    arm_v2_asm = build_part2_v2().moved(Location((0, 0, P.ARM_BOTTOM_Z)))
    g_motor = build_ghost_motor()
    g_flange = build_ghost_flange_coupling()
    g_switch = build_ghost_limit_switch()
    g_d_nuts = build_irl_stainless_fasteners_node_d()

    orig_len = P.ARM_LENGTH_C2C
    P.ARM_LENGTH_C2C = ARM_V2_LENGTH_C2C
    g_bolt_v2 = build_ghost_drop_bolt_and_wheel(arm_angle_deg=0.0)
    P.ARM_LENGTH_C2C = orig_len

    node_d_final = Compound(label="FoodWarden_Node_D_Door_FINAL", children=[
        colored(p1a, LIGHT_BLUE_PETG, "Part1A_Baseplate_LightBlue_PETG"),
        colored(p1b_asm, LIGHT_BLUE_PETG, "Part1B_TopCap_LightBlue_PETG"),
        colored(arm_v2_asm, GRAY_PETG, "Part2_LeverArm_v2_Gray_PETG"),
        colored(g_flange, STEEL_SILVER, "CPT_6mm_SteelFlangeCoupling"),
        colored(g_d_nuts, STEEL_SILVER, "Stainless_M3_Locknuts"),
        colored(g_motor, MOTOR_GUNMETAL, "JGY370_WormGearMotor"),
        colored(g_switch, MATTE_BLACK, "MicroLimitSwitch"),
        colored(g_bolt_v2, STEEL_SILVER, "M5x100_DropBolt_And_Wheel"),
    ])
    export_gltf(node_d_final, str(OUT_FINAL / "node_d_door_final.glb"), binary=True)
    export_step(node_d_final, str(OUT_FINAL / "node_d_door_final.step"))
    print(f"  Exported: {OUT_FINAL / 'node_d_door_final.glb'} & .step")

    render_assembly(
        [
            (shape_to_trimesh(p1a), "#87c2e6", 1.0, "Part 1A: Baseplate (Light Blue PETG)"),
            (shape_to_trimesh(p1b_asm), "#87c2e6", 1.0, "Part 1B: Top Cap (Light Blue PETG)"),
            (shape_to_trimesh(arm_v2_asm), "#7a7f85", 1.0, "Part 2: Arm v2.2 215mm (Gray PETG)"),
            (shape_to_trimesh(g_flange), "#c2c7cc", 1.0, "CP-T 6mm Steel Flange + M3 Locknuts"),
            (shape_to_trimesh(g_motor), "#8e949e", 1.0, "JGY-370 Worm-Gear Motor"),
            (shape_to_trimesh(g_switch), "#24262b", 1.0, "Micro Limit Switch"),
            (shape_to_trimesh(g_bolt_v2), "#ccd1d6", 1.0, "M5x100 Drop Bolt + Wheel"),
        ],
        "FoodWarden Node D (Door Actuator) — FINAL IRL Colors",
        RENDER_DIR / "final_node_d_irl.png",
        views=[
            ("Front-Right Isometric", 26, -40),
            ("Top-Back Hub & Steel Flange", 34, 140),
            ("Side Profile", 8, 0),
            ("Top-Down Sweep View", 82, -90),
        ],
    )

    # =========================================================================
    # 2. FINAL Node C (Camera & Gateway Stand) — IRL Colors
    # =========================================================================
    DARK_GREEN_PETG = (0.11, 0.36, 0.27, 1.0)
    WHITE_PLA       = (0.94, 0.94, 0.93, 1.0)
    PITOP_CHARCOAL  = (0.18, 0.20, 0.22, 1.0)
    PITOP_TEAL      = (0.00, 0.66, 0.62, 1.0)
    LCD_BLUE_PCB    = (0.06, 0.28, 0.56, 1.0)
    LCD_DARK_GLASS  = (0.08, 0.09, 0.11, 1.0)
    BRASS_GOLD      = (0.82, 0.67, 0.26, 1.0)
    PIR_WHITE_DOME  = (0.96, 0.97, 0.98, 0.94)
    JST_CREAM       = (0.90, 0.89, 0.85, 1.0)

    p_base = S.build_nc_base_frame()
    p_leg_l = S.build_nc_side_leg_world(side=-1.0)
    p_leg_r = S.build_nc_side_leg_world(side=+1.0)
    p_lcd = S.build_nc_lcd_cradle_world()
    p_top = S.build_nc_top_sensor_bar_world()

    pitop_rim, pitop_body = build_irl_pitop_parts()
    lcd_pcb, lcd_glass, lcd_black, lcd_brass = build_irl_lcd_parts()
    pir_pcb, pir_dome, pir_jst = build_irl_pir_parts()
    cam_body = S.build_ghost_webcam_and_extended_clip()
    c_fasteners = build_irl_stainless_fasteners_node_c()

    node_c_final = Compound(label="FoodWarden_Node_C_Camera_FINAL", children=[
        colored(p_base, DARK_GREEN_PETG, "Part1_BaseFrame_DarkGreen_PETG"),
        colored(p_lcd, DARK_GREEN_PETG, "Part4_LCDCradle_DarkGreen_PETG"),
        colored(p_leg_l, WHITE_PLA, "Part2_LeftLeg_White_PLA"),
        colored(p_leg_r, WHITE_PLA, "Part3_RightLeg_White_PLA"),
        colored(p_top, WHITE_PLA, "Part5_TopSensorBar_White_PLA"),
        colored(pitop_rim, PITOP_TEAL, "Pitop4_TealRim"),
        colored(pitop_body, PITOP_CHARCOAL, "Pitop4_Body"),
        colored(lcd_pcb, LCD_BLUE_PCB, "LCD_5in_BluePCB"),
        colored(lcd_glass, LCD_DARK_GLASS, "LCD_5in_DisplayGlass"),
        colored(lcd_black, MATTE_BLACK, "LCD_5in_HeaderAndSwitch"),
        colored(lcd_brass, BRASS_GOLD, "LCD_5in_TopBrassStandoffs"),
        colored(cam_body, MATTE_BLACK, "Logitech_C270_Webcam"),
        colored(pir_pcb, MATTE_BLACK, "DFRobot_PIR_BlackPCB"),
        colored(pir_dome, PIR_WHITE_DOME, "DFRobot_PIR_WhiteDome"),
        colored(pir_jst, JST_CREAM, "DFRobot_PIR_JSTPlug"),
        colored(c_fasteners, STEEL_SILVER, "Stainless_12x_M3_Fasteners"),
    ])
    export_gltf(node_c_final, str(OUT_FINAL / "node_c_camera_final.glb"), binary=True)
    export_step(node_c_final, str(OUT_FINAL / "node_c_camera_final.step"))
    print(f"  Exported: {OUT_FINAL / 'node_c_camera_final.glb'} & .step")

    render_assembly(
        [
            (shape_to_trimesh(Compound(children=[p_base, p_lcd])), "#1c5c45", 1.0, "Plate A: Base & LCD Cradle (Dark Green PETG)"),
            (shape_to_trimesh(Compound(children=[p_leg_l, p_leg_r, p_top])), "#f0f0ee", 1.0, "Plate B: Legs & Top Bar (White PLA)"),
            (shape_to_trimesh(pitop_rim), "#00a89e", 1.0, "Pi-top [4] Teal Rim"),
            (shape_to_trimesh(pitop_body), "#2e3338", 1.0, "Pi-top [4] Body"),
            (shape_to_trimesh(lcd_pcb), "#0f478f", 1.0, "5\" LCD Blue PCB + Gold Brass Standoffs"),
            (shape_to_trimesh(lcd_glass), "#14171c", 1.0, "5\" LCD Screen Glass"),
            (shape_to_trimesh(lcd_brass), "#d1ab42", 1.0, "Brass Standoffs"),
            (shape_to_trimesh(cam_body), "#24262b", 1.0, "Logitech C270 Webcam"),
            (shape_to_trimesh(pir_dome), "#f7f9fa", 0.96, "DFRobot PIR White Fresnel Dome"),
            (shape_to_trimesh(c_fasteners), "#c2c7cc", 1.0, "12x Stainless M3 Fasteners"),
        ],
        "FoodWarden Node C (Camera & Gateway Stand) — FINAL IRL Colors",
        RENDER_DIR / "final_node_c_irl.png",
        views=[
            ("Front-Right Hero View", 18, -42),
            ("Front-Left Hero View", 18, -135),
            ("Right Side Profile", 4, 0),
            ("Rear-Right Isometric", 22, 42),
        ],
    )
    print("\nFINAL IRL-COLORED ASSEMBLIES COMPLETE!")


if __name__ == "__main__":
    main()
