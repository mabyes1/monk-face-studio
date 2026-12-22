"""Generate just the vertex attributes used by the portrait morph, in GLB order."""

from fitting import np
from gnm.shape import gnm_numpy as gn
from scipy.sparse import coo_matrix
from scipy.spatial import Delaunay
from scipy.interpolate import CubicSpline

g = gn.GNM.from_remote(version=gn.GNMMajorVersion.V4, variant=gn.GNMVariant.HEAD)
origin = np.array([0.0, 291.0, 47.0])


def normalized(x):
    return x / np.maximum(1.0e-8, np.linalg.norm(x, axis=-1, keepdims=True))


def normals(p, tri):
    a, c, d = p[tri].transpose(1, 0, 2)
    face = np.cross(c - a, d - a)
    m = coo_matrix(
        (np.ones(tri.size), (tri.ravel(), np.repeat(np.arange(len(tri)), 3))),
        shape=(len(p), len(tri)),
    ).tocsr()
    return normalized(m @ face)


def split(tri, arr):
    edges = np.sort(
        np.stack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]], 1), axis=-1
    )
    edge, mp = np.unique(edges.reshape(-1, 2), axis=0, return_inverse=True)
    i, j, k = tri.T
    a, c, d = mp.reshape(-1, 3).T + len(arr[0])
    f = np.vstack(
        [np.stack(t, 1) for t in [(i, a, d), (a, j, c), (d, c, k), (a, c, d)]]
    )
    return f, [np.vstack([v, v[edge].mean(1)]) for v in arr]


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def fit_arch(skin, mouth):
    # Calibrate each rigid dental arch once, in neutral pose. Lip positions are
    # from the welded GNM seam, before any interactive expression is applied.
    pick = g.triangle_udim_tiles == 1001
    triangle = g.triangles[pick]
    _, idx = np.unique(
        np.column_stack((triangle.ravel(), g.triangle_uvs[pick].reshape(-1, 2))),
        axis=0,
        return_index=True,
    )
    vi = triangle.ravel()[idx]
    ids = np.unique(g.triangles[g.triangle_udim_tiles >= 1006])
    s = skin[: len(vi)] * 1000
    m = mouth * 1000
    center = np.abs(s[:, 0]) < 6
    central_teeth = (
        (np.abs(m[:, 0]) < 6) & g.vertex_group_mask("teeth")[ids] & (m[:, 2] > 49)
    )
    upper = g.vertex_group_mask("upper_teeth_and_gums")[ids]
    lower = g.vertex_group_mask("lower_teeth_and_gums")[ids]
    upper_lip = s[center & g.vertex_group_mask("upper_lip")[vi]]
    lower_lip = s[center & g.vertex_group_mask("lower_lip")[vi]]
    up = m[central_teeth & upper]
    lo = m[central_teeth & lower]
    if any(not len(a) for a in (up, lo, upper_lip, lower_lip)):
        return mouth
    shift = np.zeros_like(mouth)
    # Keep some individual variation, constrain the overlap and front offset.
    u = upper_lip[:, 1].min() - up[:, 1].min()
    l = lo[:, 1].max() - lower_lip[:, 1].max()
    shift[upper, 1] = np.clip(0.92 * (u - 2.55), -4.6, 2.1)
    shift[lower, 1] = np.clip(0.88 * (-1.12 - l), -1.3, 2.4)
    shift[upper, 2] = np.clip(lo[:, 2].max() + 2.15 - up[:, 2].max(), -1.2, 0.6)
    return mouth + shift * 0.001


def geometry(portrait):
    print("Building Sculpt geometry", flush=True)
    attrs = {}

    def position(name, pts):
        attrs[name + ".position"] = ((pts - origin) * 0.001).astype("<f4")

    p0 = g(identity=portrait) * 1000.0
    p0 = p0 + (
        np.array([0.0, 303.0, 113.0]) - p0[g.vertex_group_mask("pupils")].mean(0)
    )
    sel_skin = g.triangle_udim_tiles == 1001
    tri_skin = g.triangles[sel_skin]
    uv_skin = g.triangle_uvs[sel_skin]

    lip_m = np.clip(
        g.vertex_group_mask("upper_lip").astype("f4")
        + g.vertex_group_mask("lower_lip").astype("f4"),
        0,
        1,
    )
    eye_m = np.clip(
        g.vertex_group_mask("left_orbital_region").astype("f4")
        + g.vertex_group_mask("right_orbital_region").astype("f4")
        + g.vertex_group_mask("eye_sockets").astype("f4"),
        0,
        1,
    )
    mask_v = np.column_stack((lip_m, eye_m))
    pairs = np.column_stack((tri_skin.ravel(), uv_skin.reshape(-1, 2)))
    _, uniq_ix, tri_idx = np.unique(
        pairs, axis=0, return_index=True, return_inverse=True
    )
    vi = tri_skin.ravel()[uniq_ix]
    uv_v = uv_skin.reshape(-1, 2)[uniq_ix].copy()
    uv_v[:, 1] = 1.0 - uv_v[:, 1]
    tri_s = tri_idx.reshape(-1, 3)

    tri_sub, (s0, uv_sub, mask_sub) = split(tri_s, [p0[vi], uv_v, mask_v[vi]])

    _, weld_ix, weld_inv = np.unique(
        np.round(s0, 4), axis=0, return_index=True, return_inverse=True
    )
    tri_weld = weld_inv[tri_sub]
    w_edges = np.vstack([tri_weld[:, [0, 1]], tri_weld[:, [1, 2]], tri_weld[:, [2, 0]]])
    n_weld = len(weld_ix)
    adj = coo_matrix((np.ones(len(w_edges)), w_edges.T), shape=(n_weld, n_weld)).tocsr()
    deg = np.maximum(1.0, adj @ np.ones(n_weld))[:, None]
    keep_sharp = np.clip(mask_sub[weld_ix, 0] + mask_sub[weld_ix, 1], 0.0, 1.0)[:, None]
    relax_w = 0.08 * (1.0 - 0.85 * keep_sharp)

    def relax_and_norm(pts_sub):
        wp = pts_sub[weld_ix].copy()
        wp += ((adj @ wp) / deg - wp) * relax_w
        wn = normals(wp, tri_weld)
        return wp[weld_inv], wn[weld_inv]

    base_skin_p, base_skin_n = relax_and_norm(s0)

    position("Skin", base_skin_p)
    attrs["Skin.normal"] = base_skin_n
    ids = np.unique(g.triangles[g.triangle_udim_tiles >= 1006])
    position("Mouth", p0[ids])
    attrs["Mouth.position"] = fit_arch(attrs["Skin.position"], attrs["Mouth.position"])

    for side, tag, in_tile, out_tile in [(1, "L", 1002, 1003), (-1, "R", 1004, 1005)]:
        for kind, tile in [("Iris", in_tile), ("Cornea", out_tile)]:
            sel_e = g.triangle_udim_tiles == tile
            te = g.triangles[sel_e]
            ue = g.triangle_uvs[sel_e]
            epairs = np.column_stack((te.ravel(), ue.reshape(-1, 2)))
            _, e_uix, e_tix = np.unique(
                epairs, axis=0, return_index=True, return_inverse=True
            )
            e_vi = te.ravel()[e_uix]
            e_uv = ue.reshape(-1, 2)[e_uix].copy()
            e_uv[:, 1] = 1.0 - e_uv[:, 1]
            e_f = e_tix.reshape(-1, 3)
            _, (e0,) = split(e_f, [p0[e_vi]])
            position(f"{kind}_{tag}", e0)

    def lashes(pose):
        verts = []
        rng = np.random.default_rng(2606)

        def trace(path, w, rgb, taper=0.04):
            n = len(path)
            tang = normalized(np.gradient(path, axis=0))
            side_v = normalized(np.cross(tang, [0.0, 0.0, 1.0]))
            h = (np.linspace(1.0, taper, n)[:, None] ** 0.70) * w
            v = np.stack([path + side_v * h, path - side_v * h], 1).reshape(-1, 3)
            verts.append(v)

        for sign in (-1, 1):

            def lid_path(ids):
                return pose[ids if sign > 0 else g.mirror_indices[ids]]

            top = lid_path(
                [
                    609,
                    1039,
                    1038,
                    1037,
                    1036,
                    1035,
                    1034,
                    1033,
                    1032,
                    1031,
                    1030,
                    1028,
                    1029,
                    1040,
                    1043,
                ]
            )
            low = lid_path(
                [
                    545,
                    620,
                    1016,
                    1017,
                    1018,
                    1019,
                    1020,
                    1021,
                    1022,
                    1023,
                    1024,
                    1025,
                    1026,
                    1027,
                    433,
                    432,
                ]
            )
            c_top = CubicSpline(np.linspace(0, 1, len(top)), top)
            t = np.linspace(0, 1, 8)[:, None]
            cluster_centers = np.linspace(0.16, 0.94, 12)
            for i in range(160):
                u = 0.04 + 0.94 * (i + rng.random()) / 160.0
                nearest = cluster_centers[np.argmin(np.abs(cluster_centers - u))]
                clump_bias = (nearest - u) * 0.52
                is_accent = abs(nearest - u) < 0.019
                base_pt = c_top(u) + np.array([0.0, 0.38, 1.80])
                arch_len = (0.30 + 0.78 * np.sin(u * 2.15 + 0.14)) * (
                    1.0 + 0.24 * smooth((u - 0.46) / 0.46)
                )
                ln = (
                    arch_len
                    * 0.54
                    * (rng.uniform(5.2, 7.6) if is_accent else rng.uniform(3.5, 5.9))
                )
                dx = sign * (u * 0.70 - 0.24 + clump_bias * 1.3 + rng.normal(0, 0.07))
                dy = 0.02 + rng.uniform(0.0, 0.14) + 0.12 * smooth((u - 0.55) / 0.4)
                strand = base_pt + ln * (
                    t * np.array([dx, dy, 0.88])
                    + (t**2) * np.array([sign * 0.08, 0.56, -0.26])
                )
                w = (
                    rng.uniform(0.072, 0.115)
                    if is_accent
                    else rng.uniform(0.052, 0.088)
                )
                trace(strand, w, [14, 9, 9] if is_accent else [22, 14, 14])
            for u in np.linspace(0.06, 0.98, 60):
                seg = c_top(np.linspace(max(0.0, u - 0.055), u, 5)) + np.array(
                    [0.0, 0.42, 1.88]
                )
                w_line = (
                    0.18
                    * np.sin(min(np.pi, u * 2.55))
                    * (0.85 + 0.30 * smooth((u - 0.45) / 0.45))
                )
                trace(seg, w_line, [18, 11, 11], taper=0.72)
            c_low = CubicSpline(np.linspace(0, 1, len(low)), low)
            for i in range(56):
                u = 0.15 + 0.82 * (i + rng.random()) / 56.0
                base_pt = c_low(u) + np.array([0.0, -0.40, 1.40])
                ln = (0.28 + 0.72 * np.sin(u * 2.3)) * rng.uniform(1.8, 3.3)
                dx = sign * (u * 0.65 - 0.22 + rng.normal(0, 0.10))
                strand = base_pt + ln * (
                    t * np.array([dx, -0.58, 0.78])
                    + (t**2) * np.array([sign * 0.06, -0.18, -0.18])
                )
                trace(strand, rng.uniform(0.042, 0.066), [42, 27, 25])
        return np.vstack(verts)

    def brows(pose):
        brow_y0 = p0[[1034, 1035, 1033]].mean(0)[1] + 10.6
        verts = []
        rng = np.random.default_rng(1009)
        for sign in (-1, 1):
            sel_b = (
                (p0[:, 2] > 72)
                & (p0[:, 1] > brow_y0 - 12)
                & (p0[:, 1] < brow_y0 + 26)
                & (sign * p0[:, 0] > 2)
                & (sign * p0[:, 0] < 64)
                & g.vertex_group_mask("skin_exterior")
            )
            idx = np.flatnonzero(sel_b)
            tri_d = Delaunay(p0[idx, :2])
            t = np.linspace(0, 1, 5)[None, :]
            u = np.linspace(0.02, 0.98, 420)[:, None]
            xx = sign * (
                13.0 + 35.5 * u + (1.8 + 3.4 * u + rng.uniform(0.1, 1.5, u.shape)) * t
            )
            yy = (
                brow_y0
                + 2.2 * np.sin(2.45 * u)
                - 2.1 * (u**4)
                + (2.6 - 4.4 * u + rng.normal(0, 0.55, u.shape)) * t
            )
            yy = (
                yy
                + rng.normal(0, 0.95, u.shape) * (1.0 - 0.48 * u)
                + 0.40 * np.sin(t * np.pi)
            )
            offset, spread, slope = -0.5, 1.25, 0
            yy = (
                brow_y0
                + offset
                + (yy - brow_y0 - 1.5) * spread
                + 1.5
                + slope * (u - 0.42)
            )
            xy = np.stack([xx, yy], 2)
            m = tri_d.find_simplex(xy)
            xyw = np.einsum(
                "...ij,...j->...i", tri_d.transform[m, :2], xy - tri_d.transform[m, 2]
            )
            weights = np.concatenate([xyw, 1.0 - xyw.sum(-1, keepdims=True)], -1)
            pts_all = np.einsum(
                "...i,...ij->...j", weights, pose[idx[tri_d.simplices[m]]]
            )
            pts_all[:, :, 2] += (
                0.14 + 0.14 * np.sin(t * np.pi) + rng.uniform(0.02, 0.14, u.shape)
            )
            for j, pts in enumerate(pts_all):
                if not (m[j] >= 0).all():
                    continue
                n = len(pts)
                side_v = normalized(np.cross(np.gradient(pts, axis=0), [0.0, 0.0, 1.0]))
                w_h = (
                    rng.uniform(0.042, 0.072)
                    * 1.42
                    * (np.linspace(1.0, 0.05, n)[:, None] ** 0.72)
                )
                v = np.stack([pts + side_v * w_h, pts - side_v * w_h], 1).reshape(-1, 3)
                verts.append(v)
                rng.uniform(
                    0.78, 1.15
                )  # Preserve the preset generator's random sequence.
        return np.vstack(verts)

    position("Lashes", lashes(p0))
    position("Brows", brows(p0))
    return attrs
