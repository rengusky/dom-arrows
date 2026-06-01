/*! dom-arrows v0.1.0 | MIT | https://github.com/harisri-rs/dom-arrows */
(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined' ? factory(exports) :
  typeof define === 'function' && define.amd ? define(['exports'], factory) :
  (global = typeof globalThis !== 'undefined' ? globalThis : global || self, factory(global.Arrows = {}));
})(this, (function (exports) { 'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag) {
    return document.createElementNS(SVG_NS, tag);
  }

  function buildFilter(id, sketchiness) {
    // scale 0‒1 → displacement 0‒6
    var scale = sketchiness * 6;
    return (
      '<filter id="' + id + '" x="-15%" y="-15%" width="130%" height="130%">' +
        '<feTurbulence type="turbulence" baseFrequency="0.06 0.07" numOctaves="3" seed="8" result="noise"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="noise" scale="' + scale + '" ' +
          'xChannelSelector="R" yChannelSelector="G"/>' +
      '</filter>'
    );
  }

  function buildMarker(id, color, width) {
    var sw = Math.max(1, width * 0.85);
    return (
      '<marker id="' + id + '" markerWidth="10" markerHeight="10" ' +
        'refX="8" refY="5" orient="auto" markerUnits="strokeWidth">' +
        '<path d="M1,1 L8,5 L1,9" stroke="' + color + '" stroke-width="' + sw + '" ' +
          'fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</marker>'
    );
  }

  function buildDefs(filterId, markerId, color, width, sketchiness) {
    var defs = svgEl('defs');
    defs.innerHTML = buildFilter(filterId, sketchiness) + buildMarker(markerId, color, width);
    return defs;
  }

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
  function curved(from, to /*, opts */) {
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
  function arc(from, to, opts) {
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
  function scurve(from, to /*, opts */) {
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
  function straight(from, to /*, opts */) {
    var a = autoAnchors(from, to);
    return 'M ' + a.fx + ',' + a.fy + ' L ' + a.tx + ',' + a.ty;
  }

  // ─── Elbow (two right-angle segments) ────────────────────────────────────────
  function elbow(from, to, opts) {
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

  var STYLES = {
    curved:   curved,
    arc:      arc,
    scurve:   scurve,
    straight: straight,
    elbow:    elbow
  };

  /**
   * Animate a path element drawing itself in.
   * @param {SVGPathElement} path
   * @param {object} opts
   * @param {number}  opts.delay      - seconds before animation starts
   * @param {number}  opts.duration   - seconds for the draw-in
   * @param {string}  opts.easing     - CSS easing string
   * @param {boolean} opts.animate    - if false, show immediately
   */
  function animatePath(path, opts) {
    if (!opts.animate) {
      path.style.opacity = '1';
      return;
    }

    var len = path.getTotalLength();
    path.style.strokeDasharray  = len;
    path.style.strokeDashoffset = len;
    path.style.opacity = '0';

    var delay    = (opts.delay    != null ? opts.delay    : 0) + 's';
    var duration = (opts.duration != null ? opts.duration : 0.75) + 's';
    var easing   = opts.easing || 'cubic-bezier(0.4,0,0.2,1)';

    path.style.transition =
      'stroke-dashoffset ' + duration + ' ' + easing + ' ' + delay + 's,' +
      'opacity 0.01s linear ' + delay + 's';

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        path.style.opacity = '1';
        path.style.strokeDashoffset = '0';
      });
    });
  }

  var instanceCount = 0;

  var DEFAULTS = {
    color:       '#999999',
    width:       1.6,
    sketchiness: 0.35,   // 0 = perfectly smooth, 1 = very wobbly
    animate:     true,
    duration:    0.75,
    delay:       0,
    easing:      'cubic-bezier(0.4,0,0.2,1)',
    style:       'curved',
    minWidth:    0        // skip drawing below this viewport width (px)
  };

  // ─── Helpers ──────────────────────────────────────────────────────────────────

  function relRect(el, container) {
    var e = el.getBoundingClientRect();
    var c = container.getBoundingClientRect();
    return {
      left:   e.left   - c.left,
      top:    e.top    - c.top,
      right:  e.right  - c.left,
      bottom: e.bottom - c.top,
      width:  e.width,
      height: e.height,
      midX:   e.left   - c.left + e.width  / 2,
      midY:   e.top    - c.top  + e.height / 2
    };
  }

  function merge() {
    var out = {};
    for (var i = 0; i < arguments.length; i++) {
      var src = arguments[i];
      if (src) for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) out[k] = src[k];
    }
    return out;
  }

  function resolveEl(el) {
    if (typeof el === 'string') return document.querySelector(el);
    return el;
  }

  // ─── Arrows class ─────────────────────────────────────────────────────────────

  /**
   * @param {HTMLElement|string} container  - element (or selector) that holds the SVG overlay.
   *   Must have position:relative / absolute / fixed so the overlay can fill it.
   *   Pass null / omit to use document.body.
   * @param {object} [globalOpts]  - default options applied to every arrow.
   */
  function Arrows(container, globalOpts) {
    if (!(this instanceof Arrows)) return new Arrows(container, globalOpts);

    // Allow Arrows(opts) with no container
    if (container && typeof container === 'object' && !(container instanceof Element)) {
      globalOpts = container;
      container  = null;
    }

    this._id         = 'arrows-' + (++instanceCount);
    this._filterId   = this._id + '-filter';
    this._markerId   = this._id + '-marker';
    this._container  = resolveEl(container) || document.body;
    this._opts       = merge(DEFAULTS, globalOpts);
    this._arrows     = [];   // { id, fromEl, toEl, opts, pathEl }
    this._arrowCount = 0;
    this._svg        = null;
    this._onResize   = this._handleResize.bind(this);

    this._buildSVG();
    window.addEventListener('resize', this._onResize);
  }

  Arrows.prototype._buildSVG = function () {
    if (this._svg) this._svg.remove();

    var c   = this._container;
    var cr  = c.getBoundingClientRect();
    var svg = svgEl('svg');

    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('data-arrows-id', this._id);
    svg.setAttribute('viewBox', '0 0 ' + cr.width + ' ' + cr.height);

    // Fill the container; works whether container is body or a positioned div
    Object.assign(svg.style, {
      position:      c === document.body ? 'fixed' : 'absolute',
      top:           '0',
      left:          '0',
      width:         '100%',
      height:        '100%',
      pointerEvents: 'none',
      overflow:      'visible',
      zIndex:        '9999'
    });

    var opts = this._opts;
    svg.appendChild(buildDefs(this._filterId, this._markerId, opts.color, opts.width, opts.sketchiness));
    c.appendChild(svg);
    this._svg = svg;
  };

  Arrows.prototype._renderAll = function (isRedraw) {
    if (!this._svg) return;
    // Remove existing path elements
    var existing = this._svg.querySelectorAll('path[data-arrow-id]');
    for (var i = 0; i < existing.length; i++) existing[i].remove();

    var opts = this._opts;

    if (opts.minWidth && window.innerWidth < opts.minWidth) return;

    this._arrows.forEach(function (arrow) {
      var fromEl = resolveEl(arrow.fromEl);
      var toEl   = resolveEl(arrow.toEl);
      if (!fromEl || !toEl) return;

      var merged   = merge(opts, arrow.opts);
      var styleFn  = STYLES[merged.style] || STYLES.curved;
      var fromRect = relRect(fromEl, this._container);
      var toRect   = relRect(toEl,   this._container);
      var d        = styleFn(fromRect, toRect, merged);

      var path = svgEl('path');
      path.setAttribute('d', d);
      path.setAttribute('stroke',         merged.color);
      path.setAttribute('stroke-width',   merged.width);
      path.setAttribute('fill',           'none');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin','round');
      path.setAttribute('marker-end',     'url(#' + this._markerId + ')');
      path.setAttribute('data-arrow-id',  arrow.id);

      if (merged.sketchiness > 0) {
        path.setAttribute('filter', 'url(#' + this._filterId + ')');
      }

      if (merged.className) path.classList.add(merged.className);

      this._svg.appendChild(path);
      animatePath(path, { animate: !isRedraw && merged.animate, delay: merged.delay, duration: merged.duration, easing: merged.easing });
    }, this);
  };

  Arrows.prototype._handleResize = function () {
    var c  = this._container;
    var cr = c.getBoundingClientRect();
    this._svg.setAttribute('viewBox', '0 0 ' + cr.width + ' ' + cr.height);
    this._renderAll(true);
  };

  // ─── Public API ───────────────────────────────────────────────────────────────

  /**
   * Add an arrow between two elements.
   *
   * @param {HTMLElement|string} fromEl  - source element or CSS selector
   * @param {HTMLElement|string} toEl    - target element or CSS selector
   * @param {object} [opts]              - per-arrow overrides (style, color, width, …)
   * @returns {string} arrowId  - use with .remove(id)
   */
  Arrows.prototype.add = function (fromEl, toEl, opts) {
    var id = this._id + '-a' + (++this._arrowCount);
    this._arrows.push({ id: id, fromEl: fromEl, toEl: toEl, opts: opts || {} });
    this._renderAll(false);
    return id;
  };

  /**
   * Remove a single arrow by id returned from .add().
   */
  Arrows.prototype.remove = function (id) {
    this._arrows = this._arrows.filter(function (a) { return a.id !== id; });
    var el = this._svg && this._svg.querySelector('path[data-arrow-id="' + id + '"]');
    if (el) el.remove();
  };

  /**
   * Remove all arrows.
   */
  Arrows.prototype.clear = function () {
    this._arrows = [];
    var paths = this._svg && this._svg.querySelectorAll('path[data-arrow-id]');
    if (paths) for (var i = 0; i < paths.length; i++) paths[i].remove();
  };

  /**
   * Re-render all arrows (e.g. after a layout change). Skips the draw-in animation.
   */
  Arrows.prototype.redraw = function () {
    var c  = this._container;
    var cr = c.getBoundingClientRect();
    this._svg.setAttribute('viewBox', '0 0 ' + cr.width + ' ' + cr.height);
    this._renderAll(true);
  };

  /**
   * Update global defaults and re-render. Also rebuilds the SVG defs.
   */
  Arrows.prototype.setOptions = function (newOpts) {
    this._opts = merge(this._opts, newOpts);
    this._buildSVG();
    this._renderAll(true);
  };

  /**
   * Remove the SVG overlay and detach event listeners.
   */
  Arrows.prototype.destroy = function () {
    window.removeEventListener('resize', this._onResize);
    if (this._svg) { this._svg.remove(); this._svg = null; }
    this._arrows = [];
  };

  exports.Arrows = Arrows;
  exports.default = Arrows;

  Object.defineProperty(exports, '__esModule', { value: true });

}));
