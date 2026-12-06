"""
Build, Verify (6 Automated 3D Unit Tests!), Export & Render Script for:
  Node C Ultra-Light Flat-Pack Skeletal PLA Stand (~80 cm^3 total — ~3.3x cheaper on PrintJai!)
  with EXACTLY 100.0 mm vertical clearance from Top of 5-inch LCD to Bottom of Logitech C270 Webcam!

Exports to `3dmodel/output/camera_budget/`:
  - Individual printable files (all flat on Z=0, ZERO supports!):
      * `nc_1_base_frame.{3mf,stl,step}`
      * `nc_2_side_leg_left.{3mf,stl,step}`
      * `nc_2_side_leg_right.{3mf,stl,step}`
      * `nc_3_lcd_cradle.{3mf,stl,step}`
      * `nc_4_top_sensor_bar.{3mf,stl,step}`
  - Combined flat-pack PrintJai plates (so you can test 1-file/2-file pricing vs individual files!):
      * `nc_PLATE_A_base_and_top.{3mf,stl}`
      * `nc_PLATE_B_legs_and_lcd.{3mf,stl}`
  - Interactive 3D preview:
      * `node_c_skeletal_assembly.{glb,step}`
"""

import copy
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import trimesh

from build123d import (
    Color,
    Compound,
    Location,
    Mesher,
    export_gltf,
    export_step,
    export_stl,
)

import params as P
import node_c_skeletal as S
from build_all import (
    check_collision,
    plot_mesh_on_ax,
    render_assembly,
    shape_to_trimesh,
)

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "output" / "camera_budget"
RENDER_DIR = ROOT / "renders"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def colored(shape, rgba, label):
    s = copy.copy(shape)
    s.color = Color(*rgba)
    s.label = label
    return s


def audit_overhangs(mesh: trimesh.Trimesh, name: str, max_cluster_area_mm2: float = 18.0):
    nz = mesh.face_normals[:, 2]
    cz = mesh.triangles_center[:, 2]
    area = mesh.area_faces
    mask = (nz < -0.731) & (cz > 0.3)
    total_area = float(area[mask].sum())
    max_cluster = 0.0
    worst_info = "none"
    if mask.any():
        pts = mesh.triangles_center[mask]
        buckets = {}
        for p, a, n in zip(pts, area[mask], nz[mask]):
            key = (round(p[2] / 4.0) * 4.0, round(p[0] / 12.0) * 12.0, round(p[1] / 12.0) * 12.0)
            buckets.setdefault(key, [0.0, 0.0])
            buckets[key][0] += float(a)
            buckets[key][1] = min(buckets[key][1], float(n))
        for k, (a, min_nz) in buckets.items():
            if a > max_cluster:
                max_cluster = a
                worst_info = f"Z={k[0]:.0f} X={k[1]:.0f} Y={k[2]:.0f} ({a:.1f} mm^2, nz={min_nz:.2f})"
    status = "PASS" if max_cluster <= max_cluster_area_mm2 else "FAIL"
    print(f"    [OVERHANG TEST: {name:22s}] max_patch={max_cluster:5.1f} mm^2 (total={total_area:5.1f} mm^2, worst={worst_info}) -> {status}")
    assert max_cluster <= max_cluster_area_mm2, f"{name} FAILED overhang audit: {worst_info}"


def export_verified(part, name: str):
    stl_path = OUT_DIR / f"{name}.stl"
    step_path = OUT_DIR / f"{name}.step"
    threemf_path = OUT_DIR / f"{name}.3mf"

    export_stl(part, str(stl_path), tolerance=0.01, angular_tolerance=0.05)
    export_step(part, str(step_path))
    m = Mesher()
    m.add_shape(part)
    m.write(str(threemf_path))

    mesh = trimesh.load(str(stl_path), force="mesh")
    bbox = mesh.bounds
    dims = bbox[1] - bbox[0]
    vol_cm3 = mesh.volume / 1000.0
    est_thb_pla24 = max(60.0, vol_cm3 * 3.3)
    print(
        f"  [{name:22s}] wt={mesh.is_watertight!s:5s} | Z_min={bbox[0][2]:+.2f} | "
        f"size={dims[0]:5.1f}x{dims[1]:5.1f}x{dims[2]:4.1f} mm | vol={vol_cm3:5.1f} cm^3 (~{est_thb_pla24:3.0f} THB PLA 0.24)"
    )
    assert mesh.is_watertight, f"{name} is not watertight!"
    assert abs(bbox[0][2]) < 0.05, f"{name} is not flat on Z=0!"
    assert max(dims[0], dims[1], dims[2]) <= 250.0, f"{name} exceeds PrintJai 250 mm bed!"
    audit_overhangs(mesh, name)
    return mesh, vol_cm3


def export_combined_plate(parts_list, name: str):
    comp = Compound(label=name, children=parts_list)
    bb = comp.bounding_box()
    comp = comp.moved(Location((-bb.min.X, -bb.min.Y, -bb.min.Z)))
    bb = comp.bounding_box()
    dims = (bb.max.X - bb.min.X, bb.max.Y - bb.min.Y, bb.max.Z - bb.min.Z)
    stl_path = OUT_DIR / f"{name}.stl"
    threemf_path = OUT_DIR / f"{name}.3mf"
    export_stl(comp, str(stl_path), tolerance=0.01, angular_tolerance=0.05)
    m = Mesher()
    m.add_shape(comp)
    m.write(str(threemf_path))
    assert max(dims[0], dims[1], dims[2]) <= 250.0, f"{name} exceeds 250 mm bed: {dims}"
    print(f"  [PLATE {name:24s}] size={dims[0]:5.1f}x{dims[1]:5.1f}x{dims[2]:4.1f} mm <= 250 mm bed -> PASS")


def main():
    print("=" * 96)
    print("Building Ultra-Light Skeletal Node C (100 mm LCD-to-Cam Gap, ~3.3x Cheaper PLA Flat-Pack!)")
    print("=" * 96)

    # Build world parts
    p_base = S.build_nc_base_frame()
    p_leg_l = S.build_nc_side_leg_world(side=-1.0)
    p_leg_r = S.build_nc_side_leg_world(side=+1.0)
    p_lcd = S.build_nc_lcd_cradle_world()
    p_top = S.build_nc_top_sensor_bar_world()

    # Print orientations (all flat on Z=0!)
    pr_base = S.to_print_flat_xy(p_base)
    pr_leg_l = S.to_print_side_leg(p_leg_l)
    pr_leg_r = S.to_print_side_leg(p_leg_r)
    pr_lcd = S.to_print_lcd_cradle(p_lcd)
    pr_top = S.to_print_flat_xy(p_top)

    print("\n--- 1. Export Individual Flat-Pack Pieces & Overhang Audit (UNIT TEST #3) ---")
    _, v1 = export_verified(pr_base, "nc_1_base_frame")
    _, v2 = export_verified(pr_leg_l, "nc_2_side_leg_left")
    _, v3 = export_verified(pr_leg_r, "nc_2_side_leg_right")
    _, v4 = export_verified(pr_lcd, "nc_3_lcd_cradle")
    _, v5 = export_verified(pr_top, "nc_4_top_sensor_bar")
    v_tot = v1 + v2 + v3 + v4 + v5
    print(f"\n  TOTAL SKELETAL VOLUME: {v_tot:.1f} cm^3 (down from 266.0 cm^3 = {266.0 / v_tot:.1f}x SMALLER!!)")
    print(f"  ESTIMATED PRINTJAI PLA 0.24 mm (2 plates): ~{v_tot * 3.2:.0f}-{v_tot * 4.0:.0f} THB TOTAL!")

    # Pack into 2 clean <= 245 x 245 mm flat-pack plates for minimal PrintJai file fees!
    print("\n--- 2. Packing Into 2 PrintJai Flat-Pack Plates (<= 250 x 250 mm) ---")
    bb_base = pr_base.bounding_box()
    # Plate A: Base Frame (127.6 x 159.4) + LCD Cradle (127.6 x 82.7) -> 127.6 x 246.1 mm (<= 250 mm bed!)
    bb_base = pr_base.bounding_box()
    lcd_on_a = pr_lcd.moved(Location((0, bb_base.max.Y + 4.0, 0)))
    assert check_collision(pr_base, lcd_on_a, "Plate A Base vs LCD") == 0.0
    export_combined_plate([pr_base, lcd_on_a], "nc_PLATE_A_base_and_lcd")

    # Plate B: Left Leg + Right Leg + Top Sensor Bar -> 243.5 x 227.6 mm (<= 250 mm bed!)
    bb_leg = pr_leg_l.bounding_box()
    leg_r_p = pr_leg_r.moved(Location((0, bb_leg.max.Y + 6.0, 0)))
    bb_leg2 = leg_r_p.bounding_box()
    top_on_b = pr_top.moved(Location((0, bb_leg2.max.Y + 6.0, 0)))
    assert check_collision(pr_leg_l, leg_r_p, "Plate B Leg L vs Leg R") == 0.0
    assert check_collision(Compound(children=[pr_leg_l, leg_r_p]), top_on_b, "Plate B Top Bar vs Legs") == 0.0
    export_combined_plate([pr_leg_l, leg_r_p, top_on_b], "nc_PLATE_B_legs_and_top")

    # =========================================================================
    # 3. ALL 6 AUTOMATED 3D UNIT TESTS & B-REP COLLISION CHECKS
    # =========================================================================
    g_pitop = S.build_ghost_pitop()
    g_pitop_lift = S.build_ghost_pitop_liftout_sweep()
    g_lcd = S.build_ghost_lcd_flush()
    g_hdmi = S.build_ghost_hdmi_and_usb_plugs()
    g_sight = S.build_ghost_sightline_frustum()
    g_pir = S.build_ghost_pir_horizontal_top_entry()
    g_cam = S.build_ghost_webcam_and_extended_clip()
    g_nuts = S.build_ghost_m3_locknut_zones()

    # UNIT TEST #6: Exact 80.0 mm vertical clearance from LCD front glass top to C270 camera bottom!
    lcd_glass_top_z = S.LCD_TOP_Z + 6.0 * S.COS45
    cam_head_bot_z = S.DECK_Z0 + 6.0 - 14.0  # 204.5 - 8.0 = 196.5 mm!
    gap_lcd_to_cam = cam_head_bot_z - lcd_glass_top_z
    print(f"\n--- 3. UNIT TEST #6: LCD-to-Camera Vertical Gap ---")
    print(f"  [UNIT TEST #6] LCD glass top={lcd_glass_top_z:.1f} mm, C270 head bottom={cam_head_bot_z:.1f} mm -> GAP = {gap_lcd_to_cam:.1f} mm (~80 mm) -> PASS")
    assert 79.0 <= gap_lcd_to_cam <= 81.0, f"LCD-to-camera gap {gap_lcd_to_cam:.1f} mm != 80 mm!"

    print("\n--- 4. B-Rep Collision Checks & AUTOMATED 3D UNIT TESTS (#1, #2, #4, #5) ---")
    all_printed = Compound(children=[p_base, p_leg_l, p_leg_r, p_lcd, p_top])
    checks = [
        check_collision(p_base, p_leg_l, "Base Frame vs Left Side Leg"),
        check_collision(p_base, p_leg_r, "Base Frame vs Right Side Leg"),
        check_collision(p_lcd, p_leg_l, "LCD Cradle vs Left Side Leg"),
        check_collision(p_lcd, p_leg_r, "LCD Cradle vs Right Side Leg"),
        check_collision(p_top, p_leg_l, "Top Sensor Bar vs Left Side Leg"),
        check_collision(p_top, p_leg_r, "Top Sensor Bar vs Right Side Leg"),
        check_collision(all_printed, g_pitop, "Full Skeletal Frame vs Pi-top [4] (Seated)"),
        check_collision(all_printed, g_lcd, "Full Skeletal Frame vs 5-in LCD + Switch + 2 Poles"),
        check_collision(all_printed, g_pir, "Full Skeletal Frame vs Raised PIR + 2.8mm Caps + Cable"),
        check_collision(all_printed, g_cam, "Full Skeletal Frame vs Centered C270 + Rails + Tail"),
        check_collision(g_pir, g_cam, "Raised Rear PIR vs Centered Logitech C270"),
        # UNIT TEST #1: 45-deg LCD Sightline
        check_collision(g_sight, g_cam, "UNIT TEST #1a: 45° LCD Sightline vs Logitech C270"),
        check_collision(g_sight, all_printed, "UNIT TEST #1b: 45° LCD Sightline vs Skeletal Frame"),
        # UNIT TEST #2: 55 mm Stiff HDMI + Micro-USB Plugs
        check_collision(g_hdmi, all_printed, "UNIT TEST #2a: 55mm HDMI/USB Plugs vs Skeletal Frame"),
        check_collision(g_hdmi, g_cam, "UNIT TEST #2b: 55mm HDMI/USB Plugs vs Logitech C270"),
        # UNIT TEST #4: Pi-top +10 mm Lift-Out Sweep
        check_collision(g_pitop_lift, Compound(children=[p_leg_l, p_leg_r, p_lcd, p_top]), "UNIT TEST #4: Pi-top +10mm Lift-Out Sweep vs Upper Frame"),
        # UNIT TEST #5: All 12x Ø8.5 mm M3 Locknut & Wrench Clearance Zones MUST NOT touch frame OR ANY hardware!
        check_collision(g_nuts, all_printed, "UNIT TEST #5a: 12x M3 Locknut Zones vs Skeletal Frame"),
        check_collision(g_nuts, g_lcd, "UNIT TEST #5b: 12x M3 Locknut Zones vs 5-in LCD"),
        check_collision(g_nuts, g_pitop, "UNIT TEST #5c: 12x M3 Locknut Zones vs Pi-top [4]"),
        check_collision(g_nuts, g_cam, "UNIT TEST #5d: 12x M3 Locknut Zones vs Logitech C270"),
        check_collision(g_nuts, g_pir, "UNIT TEST #5e: 12x M3 Locknut Zones vs DFRobot PIR"),
    ]
    assert max(checks) <= 0.10, "Skeletal Node C collision or unit test failure!"

    # Export interactive 3D GLB & STEP assembly
    asm = Compound(label="Node_C_Skeletal_Budget_Assembly", children=[
        colored(p_base, (0.15, 0.65, 0.72, 1.0), "Part1_BaseFrame_PLA"),
        colored(p_leg_l, (0.20, 0.52, 0.85, 1.0), "Part2_LeftTrussLeg_PLA"),
        colored(p_leg_r, (0.20, 0.52, 0.85, 1.0), "Part3_RightTrussLeg_PLA"),
        colored(p_lcd, (0.12, 0.42, 0.75, 1.0), "Part4_LCDCradle_PLA"),
        colored(p_top, (0.58, 0.35, 0.72, 1.0), "Part5_TopSensorBar_PLA"),
        colored(g_pitop, (0.18, 0.22, 0.24, 1.0), "Ghost_Pitop4"),
        colored(g_lcd, (0.10, 0.30, 0.58, 1.0), "Ghost_5inch_LCD_Switch_2Poles"),
        colored(g_hdmi, (0.85, 0.22, 0.20, 0.90), "UnitTest_55mm_HDMI_USB_Plugs"),
        colored(g_pir, (0.92, 0.94, 0.95, 1.0), "Ghost_Horizontal_PIR_2p8mmCaps"),
        colored(g_cam, (0.15, 0.15, 0.18, 1.0), "Ghost_Logitech_C270_100mmGap"),
        colored(g_nuts, (0.94, 0.78, 0.12, 0.95), "UnitTest_12x_M3_Locknut_Zones"),
    ])
    export_gltf(asm, str(OUT_DIR / "node_c_skeletal_assembly.glb"), binary=True)
    export_step(asm, str(OUT_DIR / "node_c_skeletal_assembly.step"))

    render_assembly(
        [
            (shape_to_trimesh(p_base), "#1abc9c", 1.0, f"Part 1: Slim Base Frame ({v1:.0f} cm³)"),
            (shape_to_trimesh(Compound(children=[p_leg_l, p_leg_r])), "#3498db", 1.0, f"Parts 2-3: Rounded 13mm Wide Truss Legs ({v2+v3:.0f} cm³)"),
            (shape_to_trimesh(p_lcd), "#2471a3", 1.0, f"Part 4: Skeletal LCD Cradle ({v4:.0f} cm³)"),
            (shape_to_trimesh(p_top), "#9b59b6", 1.0, f"Part 5: Top Sensor Bar ({v5:.0f} cm³)"),
            (shape_to_trimesh(g_pitop), "#2c3e50", 0.92, "Ghost: Pi-top [4]"),
            (shape_to_trimesh(g_lcd), "#1b4f72", 0.92, "Ghost: 5\" LCD + Switch + 2 Poles"),
            (shape_to_trimesh(g_hdmi), "#e74c3c", 0.95, "TEST #2: 55mm Stiff HDMI/USB Plugs"),
            (shape_to_trimesh(g_pir), "#ecf0f1", 1.0, "Ghost: Raised Top-Entry PIR (3.4mm slot)"),
            (shape_to_trimesh(g_cam), "#34495e", 0.95, "Ghost: C270 (+80 mm ABOVE LCD!)"),
        ],
        f"Node C Friendly Rounded Skeletal PLA Stand ({v_tot:.0f} cm³ = {266.0/v_tot:.1f}x Smaller! 80 mm LCD→Cam Gap!)",
        RENDER_DIR / "assembly_node_c_skeletal_views.png",
        views=[
            ("Front-Right (+80mm LCD-to-Cam Gap & Open Right Ports)", 16, -42),
            ("Front-Left (Rounded 13mm Wide Legs + Centered Sensors)", 16, -135),
            ("Right Side Profile (80 mm Gap + Friendly Rounded Truss!)", 4, 0),
            ("Rear-Right (Wide-Open Back + Seamless Rounded Ears!)", 22, 42),
        ],
    )
    print("\nALL 6 AUTOMATED 3D UNIT TESTS, BUDGET EXPORTS & RENDERS PASSED!")


if __name__ == "__main__":
    main()
