'use strict';

import { svgEl, buildDefs } from './sketch.js';
import { STYLES } from './styles.js';
import { animatePath } from './animate.js';

var SVG_NS = 'http://www.w3.org/2000/svg';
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

export { Arrows };
export default Arrows;
