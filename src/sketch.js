'use strict';

var SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl(tag) {
  return document.createElementNS(SVG_NS, tag);
}

export function buildFilter(id, sketchiness) {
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

export function buildMarker(id, color, width) {
  var sw = Math.max(1, width * 0.85);
  return (
    '<marker id="' + id + '" markerWidth="10" markerHeight="10" ' +
      'refX="8" refY="5" orient="auto" markerUnits="strokeWidth">' +
      '<path d="M1,1 L8,5 L1,9" stroke="' + color + '" stroke-width="' + sw + '" ' +
        'fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</marker>'
  );
}

export function buildDefs(filterId, markerId, color, width, sketchiness) {
  var defs = svgEl('defs');
  defs.innerHTML = buildFilter(filterId, sketchiness) + buildMarker(markerId, color, width);
  return defs;
}
