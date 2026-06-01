'use strict';

/**
 * Animate a path element drawing itself in.
 * @param {SVGPathElement} path
 * @param {object} opts
 * @param {number}  opts.delay      - seconds before animation starts
 * @param {number}  opts.duration   - seconds for the draw-in
 * @param {string}  opts.easing     - CSS easing string
 * @param {boolean} opts.animate    - if false, show immediately
 */
export function animatePath(path, opts) {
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
