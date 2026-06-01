'use strict';

/**
 * Each function receives two bounding rects (relative to the SVG container)
 * and an options object, and returns an SVG path `d` string.
 *
 * Rect shape: { left, top, right, bottom, width, height, midX, midY }
 */

function lerp(a, b, t) { return a + (b - a) * t; }

/**
 * Pick sensible anchor points on the near edges of the two rects.
 * `from` → right or left edge; `to` → left or right edge,
 * falling back to top/bottom when the elements overlap horizontally.
 */
function autoAnchors(from, to) {
  var rightward = to.midX >= from.midX;
  var fx, fy, tx, ty;

  if (Math.abs(to.midX - from.midX) >= Math.abs(to.midY - from.midY)) {
    // primarily horizontal
    fx = rightward ? from.right : from.left;
    fy = from.midY;
    tx = rightward ? to.left   : to.right;
    ty = to.midY;
  } else {
    // primarily vertical
    var downward = to.midY >= from.midY;
    fx = from.midX;
    fy = downward ? from.bottom : from.top;
    tx = to.midX;
    ty = downward ? to.top      : to.bottom;
  }
  return { fx: fx, fy: fy, tx: tx, ty: ty };
}

// ─── Curved (cubic bezier, horizontal bias) ──────────────────────────────────
export function curved(from, to /*, opts */) {
  var a = autoAnchors(from, to);
  var bend = Math.abs(a.tx - a.fx) * 0.45 + Math.abs(a.ty - a.fy) * 0.1;
  var dx = a.tx > a.fx ? bend : -bend;
  return (
    'M ' + a.fx + ',' + a.fy +
    ' C ' + (a.fx + dx)  + ',' + a.fy +
    ' '   + (a.tx - dx)  + ',' + a.ty +
    ' '   + a.tx + ',' + a.ty
  );
}

// ─── Arc (single quadratic, always bows upward/left) ─────────────────────────
export function arc(from, to, opts) {
  var a = autoAnchors(from, to);
  var direction = (opts && opts.arcDirection) || 'up';
  var bulge = (opts && opts.arcBulge) || 0.5;
  var midX = (a.fx + a.tx) / 2;
  var midY = (a.fy + a.ty) / 2;
  var dx = a.tx - a.fx, dy = a.ty - a.fy;
  var len = Math.sqrt(dx * dx + dy * dy) * bulge;
  var nx = -dy / (Math.sqrt(dx * dx + dy * dy) || 1);
  var ny =  dx / (Math.sqrt(dx * dx + dy * dy) || 1);
  var sign = direction === 'down' ? -1 : 1;
  var cx = midX + sign * nx * len;
  var cy = midY + sign * ny * len;
  return (
    'M ' + a.fx + ',' + a.fy +
    ' Q ' + cx + ',' + cy +
    ' '   + a.tx + ',' + a.ty
  );
}

// ─── S-curve (two cubic beziers joined at midpoint) ──────────────────────────
export function scurve(from, to /*, opts */) {
  var a = autoAnchors(from, to);
  var mx = (a.fx + a.tx) / 2;
  var my = (a.fy + a.ty) / 2;
  var bend = Math.abs(a.tx - a.fx) * 0.35;
  return (
    'M ' + a.fx + ',' + a.fy +
    ' C ' + (a.fx + bend) + ',' + a.fy +
    ' '   + (mx  + bend) + ',' + my +
    ' '   + mx + ',' + my +
    ' C ' + (mx  - bend) + ',' + my +
    ' '   + (a.tx - bend) + ',' + a.ty +
    ' '   + a.tx + ',' + a.ty
  );
}

// ─── Straight ─────────────────────────────────────────────────────────────────
export function straight(from, to /*, opts */) {
  var a = autoAnchors(from, to);
  return 'M ' + a.fx + ',' + a.fy + ' L ' + a.tx + ',' + a.ty;
}

// ─── Elbow (two right-angle segments) ────────────────────────────────────────
export function elbow(from, to, opts) {
  var a = autoAnchors(from, to);
  var pivot = (opts && opts.elbowPivot) || 0.5;
  var horizontal = (opts && opts.elbowAxis) !== 'vertical';
  var ex, ey;
  if (horizontal) {
    ex = lerp(a.fx, a.tx, pivot);
    ey = a.fy;
  } else {
    ex = a.fx;
    ey = lerp(a.fy, a.ty, pivot);
  }
  return (
    'M ' + a.fx + ',' + a.fy +
    ' L ' + ex + ',' + ey +
    ' L ' + a.tx + ',' + a.ty
  );
}

export var STYLES = {
  curved:   curved,
  arc:      arc,
  scurve:   scurve,
  straight: straight,
  elbow:    elbow
};
