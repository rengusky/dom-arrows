import terser from '@rollup/plugin-terser';

const banner = `/*! dom-arrows v0.1.0 | MIT | https://github.com/harisri-rs/dom-arrows */`;

export default [
  // ESM build (tree-shakeable)
  {
    input: 'src/index.js',
    output: {
      file:   'dist/arrows.esm.js',
      format: 'es',
      banner
    }
  },
  // ESM minified
  {
    input: 'src/index.js',
    output: {
      file:    'dist/arrows.esm.min.js',
      format:  'es',
      banner,
      plugins: [terser()]
    }
  },
  // UMD build (CDN / script tag)
  {
    input: 'src/index.js',
    output: {
      file:       'dist/arrows.umd.js',
      format:     'umd',
      name:       'Arrows',
      exports:    'named',
      banner
    }
  },
  // UMD minified
  {
    input: 'src/index.js',
    output: {
      file:    'dist/arrows.umd.min.js',
      format:  'umd',
      name:    'Arrows',
      exports: 'named',
      banner,
      plugins: [terser()]
    }
  }
];
