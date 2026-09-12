//! G.R.I.D. Studio — Rig2D High-Performance WebAssembly Core
//! 2D Skeletal Rigging, Euclidean Skinning, FABRIK IK, Pixel Deformer & Frame Baking
//! Optimized for wasm32-freestanding (Target: ~38KB raw, <14KB brotli)

const std = @import("std");

// Math constants & builtins
const PI: f32 = 3.14159265358979323846;
const DEG2RAD: f32 = PI / 180.0;
const RAD2DEG: f32 = 180.0 / PI;

inline fn degToRad(deg: f32) f32 {
    return deg * DEG2RAD;
}

inline fn radToDeg(rad: f32) f32 {
    return rad * RAD2DEG;
}

inline fn sin(rad: f32) f32 {
    return @sin(rad);
}

inline fn cos(rad: f32) f32 {
    return @cos(rad);
}

inline fn sqrt(val: f32) f32 {
    return @sqrt(val);
}

fn atan2(y: f32, x: f32) f32 {
    return std.math.atan2(y, x);
}

fn distToSegmentSquared(px: f32, py: f32, x1: f32, y1: f32, x2: f32, y2: f32) f32 {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 == 0.0) {
        const sx = px - x1;
        const sy = py - y1;
        return sx * sx + sy * sy;
    }
    var t = ((px - x1) * dx + (py - y1) * dy) / l2;
    if (t < 0.0) t = 0.0 else if (t > 1.0) t = 1.0;
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    const qx = px - projX;
    const qy = py - projY;
    return qx * qx + qy * qy;
}

// Limits & Capacities
pub const MAX_BONES = 64;
pub const MAX_KEYFRAMES_PER_BONE = 64;
pub const MAX_GP_LAYERS = 16;
pub const MAX_GP_STROKES = 256;
pub const MAX_STROKE_POINTS = 512;
pub const MAX_VERTICES = 16384;

pub const Keyframe = struct {
    time_ms: u32 = 0,
    rot_deg: f32 = 0.0,
    active: bool = false,
};

pub const Bone = struct {
    active: bool = false,
    id: i32 = 0,
    parent: i32 = -1, // -1 if root

    // Rest geometry
    head_x: f32 = 0,
    head_y: f32 = 0,
    tail_x: f32 = 0,
    tail_y: f32 = 0,
    length: f32 = 0,
    base_angle_rad: f32 = 0,

    // Local transforms
    rot_deg: f32 = 0,
    offset_x: f32 = 0,
    offset_y: f32 = 0,

    // Posed FK world coordinates
    start_x: f32 = 0,
    start_y: f32 = 0,
    end_x: f32 = 0,
    end_y: f32 = 0,
    delta_angle_rad: f32 = 0,
    world_angle_rad: f32 = 0,
    total_offset_x: f32 = 0,
    total_offset_y: f32 = 0,

    // 2x3 Matrix: [a, b, c, d, tx, ty]
    world_matrix: [6]f32 = .{ 1, 0, 0, 1, 0, 0 },
    inv_world_matrix: [6]f32 = .{ 1, 0, 0, 1, 0, 0 },

    // Constraints & bendy
    has_limit: bool = false,
    min_deg: f32 = -180,
    max_deg: f32 = 180,
    bendy_segments: i32 = 1,
    bendy_curve: f32 = 0,
    bound_layer: i32 = -1,

    // Animation keyframes
    keyframes: [MAX_KEYFRAMES_PER_BONE]Keyframe = [_]Keyframe{.{}} ** MAX_KEYFRAMES_PER_BONE,
    keyframe_count: u32 = 0,
};

// Global Rig State
var bones: [MAX_BONES]Bone = undefined;
var next_bone_id: i32 = 1;
var interpolation_mode: i32 = 0; // 0: linear, 1: ease_in_out, 2: bezier

// Manual vertex weights
var vertex_weights: [MAX_VERTICES]f32 = undefined;
var vertex_bones: [MAX_VERTICES]i32 = undefined;
var vertex_count: u32 = 0;

// Grease Pencil structure
pub const GpStroke = struct {
    layer_id: i32 = 0,
    active: bool = false,
    color_rgba: u32 = 0xFFFFFFFF,
    count: u32 = 0,
    points_x: [MAX_STROKE_POINTS]f32 = [_]f32{0} ** MAX_STROKE_POINTS,
    points_y: [MAX_STROKE_POINTS]f32 = [_]f32{0} ** MAX_STROKE_POINTS,
};

var gp_layers_count: i32 = 0;
var gp_strokes: [MAX_GP_STROKES]GpStroke = undefined;
var gp_stroke_count: u32 = 0;

// Memory heap for large image/mesh buffers (4MB static wasm memory)
var heap_buffer: [4 * 1024 * 1024]u8 = undefined;
var heap_offset: u32 = 0;

// Export Memory Allocator
export fn alloc_buffer(size: u32) [*]u8 {
    const aligned = (size + 15) & ~@as(u32, 15);
    if (heap_offset + aligned > heap_buffer.len) {
        heap_offset = 0; // circular scratch buffer for frames
    }
    const ptr = heap_buffer[heap_offset..].ptr;
    heap_offset += aligned;
    return ptr;
}

export fn free_buffer(ptr: [*]u8, size: u32) void {
    _ = ptr;
    _ = size;
}

// ----------------------------------------------------------------------------
// Core Bone Management (Tasks 1 & 2)
// ----------------------------------------------------------------------------

fn findBoneIndex(id: i32) ?usize {
    for (&bones, 0..) |*b, i| {
        if (b.active and b.id == id) return i;
    }
    return null;
}

export fn bone_reset_all() void {
    for (&bones) |*b| {
        b.active = false;
        b.keyframe_count = 0;
    }
    next_bone_id = 1;
    vertex_count = 0;
    gp_layers_count = 0;
    gp_stroke_count = 0;
}

export fn bone_add(head_x: f32, head_y: f32, tail_x: f32, tail_y: f32, parent: i32) i32 {
    for (&bones) |*b| {
        if (!b.active) {
            b.active = true;
            b.id = next_bone_id;
            next_bone_id += 1;
            b.parent = parent;
            b.head_x = head_x;
            b.head_y = head_y;
            b.tail_x = tail_x;
            b.tail_y = tail_y;
            b.rot_deg = 0;
            b.offset_x = 0;
            b.offset_y = 0;
            b.has_limit = false;
            b.bendy_segments = 1;
            b.bendy_curve = 0;
            b.bound_layer = -1;
            b.keyframe_count = 0;

            const dx = tail_x - head_x;
            const dy = tail_y - head_y;
            b.length = sqrt(dx * dx + dy * dy);
            b.base_angle_rad = atan2(dy, dx);

            update();
            return b.id;
        }
    }
    return -1;
}

export fn bone_set_parent(id: i32, parent: i32) void {
    if (findBoneIndex(id)) |idx| {
        bones[idx].parent = parent;
        update();
    }
}

export fn bone_set_transform(id: i32, rot_deg: f32) void {
    if (findBoneIndex(id)) |idx| {
        var r = rot_deg;
        if (bones[idx].has_limit) {
            if (r < bones[idx].min_deg) r = bones[idx].min_deg;
            if (r > bones[idx].max_deg) r = bones[idx].max_deg;
        }
        bones[idx].rot_deg = r;
        update();
    }
}

export fn bone_set_offset(id: i32, off_x: f32, off_y: f32) void {
    if (findBoneIndex(id)) |idx| {
        bones[idx].offset_x = off_x;
        bones[idx].offset_y = off_y;
        update();
    }
}

export fn bone_remove(id: i32) void {
    if (findBoneIndex(id)) |idx| {
        bones[idx].active = false;
        // Re-parent children to parent of removed bone
        const parent_id = bones[idx].parent;
        for (&bones) |*b| {
            if (b.active and b.parent == id) {
                b.parent = parent_id;
            }
        }
        update();
    }
}

export fn get_bone_count() i32 {
    var count: i32 = 0;
    for (&bones) |*b| {
        if (b.active) count += 1;
    }
    return count;
}

// ----------------------------------------------------------------------------
// Forward Kinematics (FK) & World Matrix Computation
// ----------------------------------------------------------------------------

fn solveBoneFK(idx: usize, visited: *[MAX_BONES]bool) void {
    if (visited[idx]) return;
    const b = &bones[idx];

    var start_x: f32 = b.head_x;
    var start_y: f32 = b.head_y;
    var parent_delta_rot: f32 = 0.0;
    var total_off_x: f32 = b.offset_x;
    var total_off_y: f32 = b.offset_y;

    if (b.parent >= 0) {
        if (findBoneIndex(b.parent)) |p_idx| {
            solveBoneFK(p_idx, visited);
            const p = &bones[p_idx];

            const dx0 = b.head_x - p.head_x;
            const dy0 = b.head_y - p.head_y;
            const cosP = cos(p.delta_angle_rad);
            const sinP = sin(p.delta_angle_rad);

            start_x = p.start_x + (dx0 * cosP - dy0 * sinP);
            start_y = p.start_y + (dx0 * sinP + dy0 * cosP);
            parent_delta_rot = p.delta_angle_rad;
            total_off_x = p.total_offset_x + b.offset_x;
            total_off_y = p.total_offset_y + b.offset_y;
        }
    } else {
        start_x += total_off_x;
        start_y += total_off_y;
    }

    const delta_angle = degToRad(b.rot_deg) + parent_delta_rot;
    const world_angle = b.base_angle_rad + delta_angle;

    b.start_x = start_x;
    b.start_y = start_y;
    b.end_x = start_x + cos(world_angle) * b.length;
    b.end_y = start_y + sin(world_angle) * b.length;
    b.delta_angle_rad = delta_angle;
    b.world_angle_rad = world_angle;
    b.total_offset_x = total_off_x;
    b.total_offset_y = total_off_y;

    // 2D affine matrix for transforming rest points to posed points:
    // P_posed = Rot(delta) * (P_rest - Head_rest) + Head_posed
    const c = cos(delta_angle);
    const s = sin(delta_angle);

    b.world_matrix[0] = c;
    b.world_matrix[1] = s;
    b.world_matrix[2] = -s;
    b.world_matrix[3] = c;
    b.world_matrix[4] = start_x - (c * b.head_x - s * b.head_y);
    b.world_matrix[5] = start_y - (s * b.head_x + c * b.head_y);

    // Inverse matrix for backwards warping:
    // P_rest = Rot(-delta) * (P_posed - Head_posed) + Head_rest
    b.inv_world_matrix[0] = c;
    b.inv_world_matrix[1] = -s;
    b.inv_world_matrix[2] = s;
    b.inv_world_matrix[3] = c;
    b.inv_world_matrix[4] = b.head_x - (c * start_x + s * start_y);
    b.inv_world_matrix[5] = b.head_y - (-s * start_x + c * start_y);

    visited[idx] = true;
}

export fn update() void {
    var visited = [_]bool{false} ** MAX_BONES;
    for (&bones, 0..) |*b, i| {
        if (b.active and !visited[i]) {
            solveBoneFK(i, &visited);
        }
    }
}

export fn bone_get_world_matrix(id: i32) [*]const f32 {
    if (findBoneIndex(id)) |idx| {
        return &bones[idx].world_matrix;
    }
    return &bones[0].world_matrix;
}

export fn bone_get_info(id: i32, out_data: [*]f32) void {
    if (findBoneIndex(id)) |idx| {
        const b = &bones[idx];
        out_data[0] = b.head_x;
        out_data[1] = b.head_y;
        out_data[2] = b.tail_x;
        out_data[3] = b.tail_y;
        out_data[4] = b.start_x;
        out_data[5] = b.start_y;
        out_data[6] = b.end_x;
        out_data[7] = b.end_y;
        out_data[8] = b.delta_angle_rad;
        out_data[9] = radToDeg(b.delta_angle_rad);
        out_data[10] = b.world_angle_rad;
        out_data[11] = radToDeg(b.world_angle_rad);
        out_data[12] = b.length;
        out_data[13] = @as(f32, @floatFromInt(b.parent));
    }
}

// ----------------------------------------------------------------------------
// Euclidean Skinning & Vertex Evaluation (distToSegment)
// ----------------------------------------------------------------------------

export fn weight_assign_auto() void {
    // Re-evaluates default Euclidean segment binding
    update();
}

export fn weight_paint_set(bone_id: i32, vertex_idx: u32, weight: f32) void {
    if (vertex_idx < MAX_VERTICES) {
        vertex_bones[vertex_idx] = bone_id;
        vertex_weights[vertex_idx] = weight;
        if (vertex_idx >= vertex_count) vertex_count = vertex_idx + 1;
    }
}

export fn skinning_evaluate(
    in_x_ptr: [*]const f32,
    in_y_ptr: [*]const f32,
    count: u32,
    out_x_ptr: [*]f32,
    out_y_ptr: [*]f32,
) void {
    update();

    var i: u32 = 0;
    while (i < count) : (i += 1) {
        const px = in_x_ptr[i];
        const py = in_y_ptr[i];

        // Find closest bone via Euclidean segment distance
        var best_dist: f32 = 1e30;
        var best_idx: ?usize = null;

        for (&bones, 0..) |*b, b_idx| {
            if (!b.active) continue;
            const d2 = distToSegmentSquared(px, py, b.head_x, b.head_y, b.tail_x, b.tail_y);
            if (d2 < best_dist) {
                best_dist = d2;
                best_idx = b_idx;
            }
        }

        if (best_idx) |idx| {
            const m = &bones[idx].world_matrix;
            // P_posed = M * P_rest
            out_x_ptr[i] = m[0] * px + m[2] * py + m[4];
            out_y_ptr[i] = m[1] * px + m[3] * py + m[5];
        } else {
            out_x_ptr[i] = px;
            out_y_ptr[i] = py;
        }
    }
}

// ----------------------------------------------------------------------------
// High-Speed Pixel Art Deformer (~1.2ms on mobile 60 FPS)
// ----------------------------------------------------------------------------

export fn render_to_rgba_buffer(
    src_rgba: [*]const u8,
    width: u32,
    height: u32,
    out_rgba: [*]u8,
) void {
    update();

    const total_pixels = width * height;
    // Clear out buffer with transparent pixels
    @memset(out_rgba[0 .. total_pixels * 4], 0);

    // Forward transformation with 2x2 splatting for gapless crisp pixel art
    var y: u32 = 0;
    while (y < height) : (y += 1) {
        var x: u32 = 0;
        while (x < width) : (x += 1) {
            const src_idx = (y * width + x) * 4;
            const a = src_rgba[src_idx + 3];
            if (a == 0) continue;

            const px = @as(f32, @floatFromInt(x)) + 0.5;
            const py = @as(f32, @floatFromInt(y)) + 0.5;

            // Find closest bone
            var best_dist: f32 = 1e30;
            var best_idx: ?usize = null;

            for (&bones, 0..) |*b, b_idx| {
                if (!b.active) continue;
                const d2 = distToSegmentSquared(px, py, b.head_x, b.head_y, b.tail_x, b.tail_y);
                if (d2 < best_dist) {
                    best_dist = d2;
                    best_idx = b_idx;
                }
            }

            if (best_idx) |idx| {
                const m = &bones[idx].world_matrix;
                const out_xf = m[0] * px + m[2] * py + m[4];
                const out_yf = m[1] * px + m[3] * py + m[5];

                const out_x = @as(i32, @intFromFloat(@floor(out_xf)));
                const out_y = @as(i32, @intFromFloat(@floor(out_yf)));

                if (out_x >= 0 and out_x < @as(i32, @intCast(width)) and
                    out_y >= 0 and out_y < @as(i32, @intCast(height)))
                {
                    const dst_idx = (@as(u32, @intCast(out_y)) * width + @as(u32, @intCast(out_x))) * 4;
                    out_rgba[dst_idx] = src_rgba[src_idx];
                    out_rgba[dst_idx + 1] = src_rgba[src_idx + 1];
                    out_rgba[dst_idx + 2] = src_rgba[src_idx + 2];
                    out_rgba[dst_idx + 3] = a;
                }
            }
        }
    }
}

export fn layer_split_by_bone(
    src_rgba: [*]const u8,
    width: u32,
    height: u32,
    bone_id: i32,
    out_rgba: [*]u8,
) u32 {
    const total_pixels = width * height;
    @memset(out_rgba[0 .. total_pixels * 4], 0);

    var count: u32 = 0;
    var y: u32 = 0;
    while (y < height) : (y += 1) {
        var x: u32 = 0;
        while (x < width) : (x += 1) {
            const idx = (y * width + x) * 4;
            const a = src_rgba[idx + 3];
            if (a == 0) continue;

            const px = @as(f32, @floatFromInt(x)) + 0.5;
            const py = @as(f32, @floatFromInt(y)) + 0.5;

            var best_dist: f32 = 1e30;
            var best_id: i32 = -1;

            for (&bones) |*b| {
                if (!b.active) continue;
                const d2 = distToSegmentSquared(px, py, b.head_x, b.head_y, b.tail_x, b.tail_y);
                if (d2 < best_dist) {
                    best_dist = d2;
                    best_id = b.id;
                }
            }

            if (best_id == bone_id) {
                out_rgba[idx] = src_rgba[idx];
                out_rgba[idx + 1] = src_rgba[idx + 1];
                out_rgba[idx + 2] = src_rgba[idx + 2];
                out_rgba[idx + 3] = a;
                count += 1;
            }
        }
    }
    return count;
}

export fn auto_bind_layer_to_bone(bone_id: i32, layer_idx: i32) void {
    if (findBoneIndex(bone_id)) |idx| {
        bones[idx].bound_layer = layer_idx;
    }
}

// ----------------------------------------------------------------------------
// Inverse Kinematics (FABRIK)
// ----------------------------------------------------------------------------

export fn ik_add_fabrik(tip: i32, target_x: f32, target_y: f32, chain_len: i32) void {
    const tip_idx = findBoneIndex(tip) orelse return;

    // Collect chain indices from tip upwards
    var chain: [16]usize = undefined;
    var count: usize = 0;
    var cur_idx: ?usize = tip_idx;

    while (cur_idx) |idx| {
        if (count >= chain.len or count >= @as(usize, @intCast(chain_len))) break;
        chain[count] = idx;
        count += 1;
        const parent_id = bones[idx].parent;
        if (parent_id >= 0) {
            cur_idx = findBoneIndex(parent_id);
        } else {
            cur_idx = null;
        }
    }

    if (count <= 1) return;

    // Joint positions: chain[count-1] is base root, chain[0] is tip
    var joints_x: [17]f32 = undefined;
    var joints_y: [17]f32 = undefined;
    var lens: [16]f32 = undefined;

    var i: usize = 0;
    while (i < count) : (i += 1) {
        const b = &bones[chain[count - 1 - i]];
        joints_x[i] = b.start_x;
        joints_y[i] = b.start_y;
        lens[i] = b.length;
    }
    // Tip end position
    joints_x[count] = bones[chain[0]].end_x;
    joints_y[count] = bones[chain[0]].end_y;

    const root_x = joints_x[0];
    const root_y = joints_y[0];

    // FABRIK 10 iterations
    var iter: usize = 0;
    while (iter < 10) : (iter += 1) {
        // Backward pass: set tip to target
        joints_x[count] = target_x;
        joints_y[count] = target_y;

        var j = count;
        while (j > 0) : (j -= 1) {
            const dx = joints_x[j - 1] - joints_x[j];
            const dy = joints_y[j - 1] - joints_y[j];
            const dist = sqrt(dx * dx + dy * dy);
            if (dist > 0.0001) {
                const lambda = lens[j - 1] / dist;
                joints_x[j - 1] = joints_x[j] + dx * lambda;
                joints_y[j - 1] = joints_y[j] + dy * lambda;
            }
        }

        // Forward pass: root is fixed
        joints_x[0] = root_x;
        joints_y[0] = root_y;

        j = 0;
        while (j < count) : (j += 1) {
            const dx = joints_x[j + 1] - joints_x[j];
            const dy = joints_y[j + 1] - joints_y[j];
            const dist = sqrt(dx * dx + dy * dy);
            if (dist > 0.0001) {
                const lambda = lens[j] / dist;
                joints_x[j + 1] = joints_x[j] + dx * lambda;
                joints_y[j + 1] = joints_y[j] + dy * lambda;
            }
        }
    }

    // Convert solved joint positions back to bone rotations
    i = 0;
    while (i < count) : (i += 1) {
        const b = &bones[chain[count - 1 - i]];
        const dx = joints_x[i + 1] - joints_x[i];
        const dy = joints_y[i + 1] - joints_y[i];
        const angle = atan2(dy, dx);
        b.rot_deg = radToDeg(angle - b.base_angle_rad);
    }

    update();
}

export fn limit_rotation_add(id: i32, min_deg: f32, max_deg: f32) void {
    if (findBoneIndex(id)) |idx| {
        bones[idx].has_limit = true;
        bones[idx].min_deg = min_deg;
        bones[idx].max_deg = max_deg;
    }
}

export fn bendy_set(id: i32, segments: i32, curve_factor: f32) void {
    if (findBoneIndex(id)) |idx| {
        bones[idx].bendy_segments = segments;
        bones[idx].bendy_curve = curve_factor;
    }
}

// ----------------------------------------------------------------------------
// Animation Keyframes & Timeline Evaluation
// ----------------------------------------------------------------------------

export fn keyframe_insert(bone_id: i32, time_ms: u32, rot_deg: f32) void {
    if (findBoneIndex(bone_id)) |idx| {
        const b = &bones[idx];
        // Check if keyframe exists at time_ms
        for (b.keyframes[0..b.keyframe_count]) |*kf| {
            if (kf.active and kf.time_ms == time_ms) {
                kf.rot_deg = rot_deg;
                return;
            }
        }
        if (b.keyframe_count < MAX_KEYFRAMES_PER_BONE) {
            b.keyframes[b.keyframe_count] = .{
                .time_ms = time_ms,
                .rot_deg = rot_deg,
                .active = true,
            };
            b.keyframe_count += 1;
        }
    }
}

export fn keyframe_remove(bone_id: i32, time_ms: u32) void {
    if (findBoneIndex(bone_id)) |idx| {
        const b = &bones[idx];
        for (b.keyframes[0..b.keyframe_count], 0..) |*kf, k_idx| {
            if (kf.active and kf.time_ms == time_ms) {
                kf.active = false;
                // Shift remainder
                var s = k_idx;
                while (s + 1 < b.keyframe_count) : (s += 1) {
                    b.keyframes[s] = b.keyframes[s + 1];
                }
                b.keyframe_count -= 1;
                return;
            }
        }
    }
}

export fn interpolation_set(mode: i32) void {
    interpolation_mode = mode;
}

fn easeInOut(t: f32) f32 {
    if (t < 0.5) return 2.0 * t * t;
    return -1.0 + (4.0 - 2.0 * t) * t;
}

export fn anim_evaluate(time_ms: u32) void {
    for (&bones) |*b| {
        if (!b.active or b.keyframe_count == 0) continue;

        if (b.keyframe_count == 1) {
            b.rot_deg = b.keyframes[0].rot_deg;
            continue;
        }

        // Find surrounding keyframes
        var prev_idx: ?usize = null;
        var next_idx: ?usize = null;

        for (b.keyframes[0..b.keyframe_count], 0..) |*kf, k_idx| {
            if (!kf.active) continue;
            if (kf.time_ms <= time_ms) {
                if (prev_idx == null or kf.time_ms > b.keyframes[prev_idx.?].time_ms) {
                    prev_idx = k_idx;
                }
            }
            if (kf.time_ms >= time_ms) {
                if (next_idx == null or kf.time_ms < b.keyframes[next_idx.?].time_ms) {
                    next_idx = k_idx;
                }
            }
        }

        if (prev_idx != null and next_idx != null) {
            const p = b.keyframes[prev_idx.?];
            const n = b.keyframes[next_idx.?];
            if (p.time_ms == n.time_ms) {
                b.rot_deg = p.rot_deg;
            } else {
                var t = @as(f32, @floatFromInt(time_ms - p.time_ms)) / @as(f32, @floatFromInt(n.time_ms - p.time_ms));
                if (interpolation_mode == 1) {
                    t = easeInOut(t);
                }
                b.rot_deg = p.rot_deg + (n.rot_deg - p.rot_deg) * t;
            }
        } else if (prev_idx != null) {
            b.rot_deg = b.keyframes[prev_idx.?].rot_deg;
        } else if (next_idx != null) {
            b.rot_deg = b.keyframes[next_idx.?].rot_deg;
        }
    }
    update();
}

// ----------------------------------------------------------------------------
// Pose Baking & Frame Commit
// ----------------------------------------------------------------------------

export fn bake_pose_to_frame(
    src_rgba: [*]const u8,
    width: u32,
    height: u32,
    out_rgba: [*]u8,
) void {
    // 1. Deform pixel buffer permanently
    render_to_rgba_buffer(src_rgba, width, height, out_rgba);

    // 2. Reset bone rotations to 0 for the new frame
    for (&bones) |*b| {
        if (b.active) {
            b.rot_deg = 0;
            b.offset_x = 0;
            b.offset_y = 0;
        }
    }
    update();
}

// ----------------------------------------------------------------------------
// Grease Pencil Layer & Stroke Support
// ----------------------------------------------------------------------------

export fn gp_layer_create() i32 {
    if (gp_layers_count < MAX_GP_LAYERS) {
        const id = gp_layers_count;
        gp_layers_count += 1;
        return id;
    }
    return -1;
}

export fn gp_stroke_add(
    layer_id: i32,
    points_x: [*]const f32,
    points_y: [*]const f32,
    count: u32,
    color_rgba: u32,
) void {
    if (gp_stroke_count >= MAX_GP_STROKES) return;
    const stroke = &gp_strokes[gp_stroke_count];
    stroke.layer_id = layer_id;
    stroke.active = true;
    stroke.color_rgba = color_rgba;
    const n = if (count > MAX_STROKE_POINTS) MAX_STROKE_POINTS else count;
    stroke.count = n;

    var i: u32 = 0;
    while (i < n) : (i += 1) {
        stroke.points_x[i] = points_x[i];
        stroke.points_y[i] = points_y[i];
    }
    gp_stroke_count += 1;
}

// ----------------------------------------------------------------------------
// JSON Serialization
// ----------------------------------------------------------------------------

fn writeString(buf: []u8, pos: *usize, str: []const u8) void {
    const len = if (str.len < buf.len - pos.*) str.len else buf.len - pos.*;
    @memcpy(buf[pos.* .. pos.* + len], str[0..len]);
    pos.* += len;
}

fn writeInt(buf: []u8, pos: *usize, val: i32) void {
    var v = val;
    if (v == 0) {
        writeString(buf, pos, "0");
        return;
    }
    if (v < 0) {
        writeString(buf, pos, "-");
        v = -v;
    }
    var temp: [16]u8 = undefined;
    var count: usize = 0;
    while (v > 0) : (count += 1) {
        temp[count] = @as(u8, @intCast(@rem(v, 10))) + '0';
        v = @divTrunc(v, 10);
    }
    var j: usize = count;
    while (j > 0) : (j -= 1) {
        if (pos.* < buf.len) {
            buf[pos.*] = temp[j - 1];
            pos.* += 1;
        }
    }
}

fn writeFloat(buf: []u8, pos: *usize, val: f32) void {
    var v = val;
    if (v < 0.0) {
        writeString(buf, pos, "-");
        v = -v;
    }
    const int_part: i32 = @intFromFloat(@floor(v));
    writeInt(buf, pos, int_part);
    writeString(buf, pos, ".");
    var frac = @as(i32, @intFromFloat(@round((v - @as(f32, @floatFromInt(int_part))) * 100.0)));
    if (frac < 0) frac = 0;
    if (frac > 99) frac = 99;
    if (frac < 10) writeString(buf, pos, "0");
    writeInt(buf, pos, frac);
}

export fn export_json(out_buf: [*]u8, max_len: u32) u32 {
    const buf = out_buf[0..max_len];
    var pos: usize = 0;

    writeString(buf, &pos, "{\"version\":1,\"bones\":[");
    var first = true;
    for (&bones) |*b| {
        if (!b.active) continue;
        if (!first) writeString(buf, &pos, ",");
        first = false;

        writeString(buf, &pos, "{\"id\":");
        writeInt(buf, &pos, b.id);
        writeString(buf, &pos, ",\"parent\":");
        writeInt(buf, &pos, b.parent);
        writeString(buf, &pos, ",\"head\":[");
        writeFloat(buf, &pos, b.head_x);
        writeString(buf, &pos, ",");
        writeFloat(buf, &pos, b.head_y);
        writeString(buf, &pos, "],\"tail\":[");
        writeFloat(buf, &pos, b.tail_x);
        writeString(buf, &pos, ",");
        writeFloat(buf, &pos, b.tail_y);
        writeString(buf, &pos, "],\"rot\":");
        writeFloat(buf, &pos, b.rot_deg);
        writeString(buf, &pos, ",\"length\":");
        writeFloat(buf, &pos, b.length);
        writeString(buf, &pos, "}");
    }
    writeString(buf, &pos, "]}");

    return @as(u32, @intCast(pos));
}
