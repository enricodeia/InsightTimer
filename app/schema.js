/**
 * schema.js — every tunable value in the prototype, in one place.
 *
 * The control panel, the URL hash, "Copy config" and the zustand store are all
 * generated from this file. Adding a knob = adding one line here.
 *
 * Fields carry a `tab` through their group, so the inspector can page them
 * instead of scrolling one endless column.
 *
 * UNITS: lengths are *reference pixels* on the 1472 x 881 artboard. The DOM layer
 * is scaled by min(vw/1472, vh/881) and the WebGL camera is solved so one world
 * unit equals one reference pixel at z = 0 — a number means the same thing in
 * CSS and in three.js.
 */

export const REF_W = 1472;
export const REF_H = 881;

const R = (key, label, value, min, max, step, unit, hint) => ({ type: 'range', key, label, value, min, max, step, unit, hint });
const T = (key, label, value, hint) => ({ type: 'toggle', key, label, value, hint });
const S = (key, label, value, options, hint) => ({ type: 'select', key, label, value, options, hint });
const C = (key, label, value) => ({ type: 'color', key, label, value });
const X = (key, label, value, hint) => ({ type: 'text', key, label, value, hint });
const A = (key, label, value, rows, hint) => ({ type: 'textarea', key, label, value, rows, hint });
const F = (key, label, hint) => ({ type: 'file', key, label, value: null, hint });

const EASES = [
  ['custom', 'Custom bezier'], ['none', 'Linear'],
  ['power1.out', 'power1.out'], ['power2.out', 'power2.out'], ['power3.out', 'power3.out'],
  ['power4.out', 'power4.out'], ['expo.out', 'expo.out'], ['circ.out', 'circ.out'],
  ['back.out(1.7)', 'back.out'], ['elastic.out(1,0.4)', 'elastic.out'],
  ['power2.inOut', 'power2.inOut'], ['power3.inOut', 'power3.inOut'], ['expo.inOut', 'expo.inOut']
];
const FONTS = [['inter', 'Inter'], ['newsreader', 'Newsreader']];

export const TABS = [
  { id: 'hero', label: 'Hero' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'scene', label: 'Scene' },
  { id: 'material', label: 'Material' },
  { id: 'motion', label: 'Motion' },
  { id: 'ring', label: 'Ring' },
  { id: 'scroll', label: 'Scroll' },
  { id: 'flow', label: 'Flow' },
  { id: 'post', label: 'Post' }
];

export const SECTIONS = [
  /* ------------------------------------------------------------------- hero */
  {
    id: 'look', tab: 'hero', label: 'Bowl look', open: true, fields: [
      S('bowlDisplay', 'Display', 'solid', [
        ['solid', 'Solid copper'], ['shards', 'Shards (broken)'], ['assemble', 'Assemble (wire \u2192 solid)'],
        ['wire', 'Wireframe only'], ['particles', 'Particles']],
        'The five directions the bowl itself can take. Shards, assemble and particles all read the same precomputed pieces, so you can mix them with the overlays below.'),
      T('showWire', 'Wire overlay', false, 'Keep the wireframe on top of whatever else is showing.'),
      T('showPoints', 'Particle overlay', false),
      S('wireStyle', 'Wire style', 'lathe', [['lathe', 'Lathe (rings + meridians)'], ['mesh', 'Mesh edges']],
        'The import is dense enough that its real edges read as a black blob, so the default rebuilds the wireframe from the bowl\u2019s own profile.'),
      R('wireMeridians', 'Meridians', 28, 3, 120, 1),
      R('wireRings', 'Rings', 9, 1, 60, 1),
      R('wireDetail', 'Mesh detail', 40, 4, 200, 1, '', 'Only used by “Mesh edges”: edges are deduplicated on a grid this fine.'),
      C('wireColor', 'Wire colour', '#b9793f'),
      R('wireOpacity', 'Wire opacity', 0.7, 0, 1, 0.01),
      R('wireFadeOut', 'Wire fade on build', 1, 0, 3, 0.05, 'x', 'How fast the wireframe disappears as the surface materialises.'),
      C('pointColor', 'Particle colour', '#e0a877'),
      R('pointSize', 'Particle size', 2.4, 0.2, 14, 0.1, 'px'),
      R('pointOpacity', 'Particle opacity', 0.9, 0, 1, 0.01),
      R('pointEvery', 'Particle thinning', 6, 1, 40, 1, '', 'Keep one vertex in N — the difference between a cloud and a solid.'),
      R('pointJitter', 'Particle drift', 0, 0, 1, 0.005, '', 'Idle turbulence, as a fraction of the bowl width.')
    ]
  },
  {
    id: 'pose', tab: 'hero', label: 'Rest pose', open: true, fields: [
      R('bowlRotX', 'Elevation', 90, -90, 90, 0.5, '\u00b0', '0 = seen edge on, 90 = straight down into the bowl. At 90 its silhouette is a circle, which is what makes it rhyme with the ring of words.'),
      R('bowlSizeNav', 'Bowl size', 324, 30, 900, 2, 'px', 'At 90\u00b0 elevation this is the diameter of that circle — match it against the ring radius below.'),
      R('ringRadius', 'Ring radius', 268, 80, 1600, 1, 'px'),
      R('ringSize', 'Word size', 12.5, 5, 60, 0.25, 'px'),
      R('bowlRotXFrom', 'Tilt from', 6, -90, 90, 1, '\u00b0', 'Arrives seen from the side and lies back into the rest pose as it settles \u2014 profile to plan, in place at the centre.')
    ]
  },
  {
    id: 'shatter', tab: 'hero', label: 'Fracture', open: true, fields: [
      S('fractureStyle', 'Break like', 'radial', [
        ['radial', 'Wedges (ceramic)'], ['voronoi', 'Voronoi (impact)'], ['grid', 'Wedges + bands']],
        'Ceramic splits along the axis into wedges; glass shatters into cells. Wedges also read cleaner at this size.'),
      R('fractureShards', 'Pieces', 34, 1, 220, 1, '', 'Changing this re-cuts the bowl.'),
      R('fractureJitter', 'Crack irregularity', 0.35, 0, 1, 0.01, '', 'Warps the cracks so they are not perfect rays.'),
      R('explode', 'Explode', 0, 0, 4, 0.01, '', 'The whole point: 0 is the intact bowl, 1 throws the pieces a bowl-width apart.'),
      R('explodeSpread', 'Spread', 0.9, 0, 6, 0.01, 'x'),
      R('explodeSpin', 'Tumble', 2.2, 0, 12, 0.05, 'rad'),
      R('explodeGravity', 'Gravity', 0.25, -2, 3, 0.01),
      R('explodeScatter', 'Scatter', 0.35, 0, 3, 0.01),
      R('explodeVary', 'Variation', 0.6, 0, 1, 0.01, '', 'How unequal the pieces are — 0 makes a perfectly even burst.'),
      R('shardScale', 'Piece scale', 1, 0.2, 2, 0.01, 'x'),
      R('explodeFromScroll', 'Explode from scroll', 0, 0, 3, 0.01, '', 'The bowl comes apart while you spin the ring and reassembles when it settles.')
    ]
  },
  {
    id: 'assembly', tab: 'hero', label: 'Assembly', open: true, fields: [
      R('build', 'Build', 1, 0, 1, 0.005, '', 'Acts as a ceiling on the intro build: drag it down to author the half-formed state.'),
      S('buildMode', 'Grow by', 'noise', [['noise', 'Noise'], ['up', 'Bottom up'], ['down', 'Top down'], ['radial', 'Outward']]),
      R('buildScale', 'Noise scale', 9, 1, 60, 0.5),
      R('buildEdge', 'Edge width', 0.12, 0.005, 0.6, 0.005),
      R('buildGlow', 'Edge glow', 1.2, 0, 6, 0.05),
      C('buildColor', 'Edge colour', '#ffb27a')
    ]
  },
  {
    id: 'video', tab: 'hero', label: 'Video on the mesh', open: false, fields: [
      F('videoFile', 'Load video', 'mp4 / webm. Stays local to your browser — nothing is uploaded.'),
      R('videoMix', 'Amount', 0.85, 0, 1, 0.01),
      S('videoMap', 'Projection', 'screen', [['uv', 'Bowl UVs'], ['screen', 'Screen (billboard)'], ['reflect', 'Reflected in the metal']],
        'Screen keeps the footage readable; reflected turns the bowl into a mirror of it.'),
      R('videoGain', 'Gain', 1, 0, 3, 0.01),
      R('videoRate', 'Speed', 1, 0.1, 3, 0.05, 'x'),
      T('videoPlay', 'Playing', true)
    ]
  },
  {
    id: 'layout', tab: 'hero', label: 'Layout', open: true, fields: [
      S('heroLayout', 'Composition', 'center', [
        ['center', 'Bowl centred'], ['bowl-left', 'Bowl left, content right'], ['bowl-right', 'Bowl right, content left']],
        'Moves the bowl and the ring together and puts the copy and the search on the free side.'),
      R('heroShift', 'Shift', 420, 0, 700, 2, 'px'),
      R('heroSwitchDur', 'Switch duration', 0.9, 0.1, 3, 0.05, 's'),
      T('ringFollowBowl', 'Ring follows the bowl', true),
      R('ringX', 'Ring X', 0, -700, 700, 2, 'px'),
      T('heroSearch', 'Search field', false),
      X('heroSearchPlaceholder', 'Placeholder', 'Search a practice'),
      R('heroSearchY', 'Search Y', 40, -400, 400, 2, 'px'),
      R('heroSearchW', 'Search width', 320, 120, 700, 2, 'px'),
      X('heroTitle', 'Title', ''),
      R('heroTitleSize', 'Title size', 34, 10, 90, 0.5, 'px'),
      X('heroSub', 'Sub-line', ''),
      R('heroContentY', 'Content Y', -40, -400, 400, 2, 'px')
    ]
  },
  {
    id: 'pre', tab: 'hero', label: 'Preloader', open: false, fields: [
      T('preOn', 'Preloader', true),
      S('preStyle', 'Style', 'bar', [['bar', 'Progress bar'], ['count', 'Counter'], ['word', 'Word'], ['none', 'Blank hold']]),
      X('preLabel', 'Label', ''),
      R('preDuration', 'Duration', 1.1, 0.1, 6, 0.05, 's'),
      R('preHold', 'Hold', 0.2, 0, 3, 0.05, 's'),
      R('preOutDuration', 'Fade out', 0.6, 0.1, 3, 0.05, 's'),
      C('preColor', 'Ink', '#111111'),
      C('preBg', 'Backdrop', '#ffffff')
    ]
  },

  /* ------------------------------------------------------------------ scene */
  {
    id: 'stage', tab: 'scene', label: 'Stage', open: true, fields: [
      S('stageMode', 'Frame', 'full', [['full', 'Full bleed'], ['card', 'Inset card']]),
      C('pageBg', 'Background', '#ffffff'),
      C('cardBg', 'Card', '#ffffff'),
      R('cardInset', 'Card inset', 36, 0, 160, 1, 'px'),
      R('cardRadius', 'Card radius', 28, 0, 200, 1, 'px'),
      R('cardShadow', 'Card shadow', 0.05, 0, 0.4, 0.005),
      R('globalScale', 'Global scale', 1, 0.4, 2, 0.01, 'x'),
      R('fov', 'Camera FOV', 30, 8, 80, 1, '°')
    ]
  },
  {
    id: 'bowl', tab: 'scene', label: 'Bowl', open: true, fields: [
      R('bowlX', 'Position X', 0, -760, 760, 1, 'px'),
      R('bowlY', 'Position Y', 0, -440, 440, 1, 'px'),
      R('bowlZ', 'Position Z', 0, -900, 600, 1, 'px'),
      R('bowlRotY', 'Azimuth', 0, -180, 180, 1, '°'),
      R('bowlRotZ', 'Roll', 0, -45, 45, 0.5, '°'),
      R('idleSpin', 'Idle spin', 4, -40, 40, 0.1, '°/s', 'It turns on its own, forever.'),
      R('floatAmp', 'Breathing', 1.5, 0, 30, 0.1, 'px'),
      R('floatSpeed', 'Breathing speed', 0.22, 0.02, 2, 0.01, 'Hz'),
      R('tiltFromSpeed', 'Lean into scroll', 4, 0, 30, 0.5, '°'),
      R('pointerParallax', 'Follow the pointer', 16, 0, 120, 1, 'px', 'How far the bowl drifts toward the cursor. Small is the whole idea — enough that it is alive, not enough that it is a toy.'),
      R('pointerTilt', 'Turn toward the pointer', 3, 0, 40, 0.5, '°', 'It also turns a little to face you.'),
      R('pointerLag', 'Trail', 0.55, 0.05, 2.5, 0.01, 's', 'How long the bowl takes to catch up. This is the momentum: at 0.05 it is glued to the cursor, at 1 it drifts after it.'),
      R('pointerBounce', 'Overshoot', 0.35, 0, 1, 0.01, '', 'At 0 it settles dead on the cursor; higher and it sails a little past and comes back.'),
      R('breathAmount', 'Breathing scale', 0, 0, 0.25, 0.005, '', 'A slow in-out on the whole bowl, at a real breath rate.'),
      R('breathRate', 'Breaths / minute', 6, 2, 30, 0.5, 'bpm'),
      R('shadowOpacity', 'Contact shadow', 0.1, 0, 0.6, 0.01),
      R('shadowSize', 'Shadow spread', 1.7, 0.5, 5, 0.05, 'x'),
      R('shadowY', 'Shadow offset', 0, -100, 100, 1, 'px')
    ]
  },
  {
    id: 'env', tab: 'scene', label: 'Environment', open: true, fields: [
      S('envMode', 'Source', 'studio', [['studio', 'Studio (procedural)'], ['dusk', 'Dusk'], ['marble', 'Loaded 360'], ['none', 'None']],
        'Drop a Marble / Blockade 360 export below to light the bowl with a real environment.'),
      F('envFile', 'Load 360', 'Equirectangular jpg / png / webp. Stays local to your browser.'),
      R('envIntensity', 'Intensity', 0.34, 0, 3, 0.01),
      R('envRotation', 'Rotation', 0, -180, 180, 1, '°'),
      R('envBlur', 'Roughness blur', 0.35, 0, 1, 0.01, '', 'Fakes a rough reflection by sampling a blurred mip of the environment.'),
      T('envBackground', 'Show as backdrop', false),
      R('bgIntensity', 'Backdrop brightness', 0.9, 0, 2, 0.01),
      R('bgBlur', 'Backdrop blur', 0.6, 0, 1, 0.01)
    ]
  },

  /* --------------------------------------------------------------- material */
  {
    id: 'copper', tab: 'material', label: 'Copper', open: true, fields: [
      C('baseColor', 'Base', '#d3946b'),
      C('tint', 'Tint', '#ffffff'),
      R('mapMix', 'Bake \u2192 form', 0.3, 0, 1, 0.01, '', 'How much the baked texture shapes the metal: it drives light and shade, not colour.'),
      R('mapColor', 'Bake \u2192 colour', 0.08, 0, 1, 0.01, '', 'How much of the bake\u2019s own hue bleeds through. 1 reproduces the supplied texture.'),
      R('metal', 'Metalness', 0.85, 0, 1, 0.01),
      R('roughness', 'Roughness', 0.24, 0.02, 1, 0.01),
      R('reflectivity', 'Reflectivity', 0.9, 0, 2, 0.01),
      R('smoothSurface', 'Smoothness', 0.95, 0, 1, 0.01, '',
        'The import is a remesh of a scan, so its normals are noisy. This leans on the exact normal of a solid of revolution recovered from the profile — the walls turn glass-smooth while the rim and foot keep their real shape.'),
      R('smoothGate', 'Smoothness reach', 0.12, -1, 1, 0.01, '',
        'How far from the ideal normal a face may be and still be smoothed. Lower reaches further; high keeps it to the walls only.'),
      R('bakeBlur', 'Bake softness', 0.6, 0, 1, 0.01, '', 'Samples the baked texture from a coarser mip — kills the mottling it brings with it.'),
      R('exposure', 'Exposure', 1.14, 0.1, 3, 0.01),
      R('contrast', 'Contrast', 1.14, 0.2, 2.5, 0.01),
      R('saturation', 'Saturation', 1.05, 0, 2.5, 0.01)
    ]
  },
  {
    id: 'light', tab: 'material', label: 'Light', open: false, fields: [
      R('lightAz', 'Key azimuth', -38, -180, 180, 1, '°'),
      R('lightEl', 'Key elevation', 46, -90, 90, 1, '°'),
      C('lightColor', 'Key colour', '#fff2e0'),
      R('lightIntensity', 'Key intensity', 0.9, 0, 3, 0.01),
      C('ambientColor', 'Ambient', '#cfd8e2'),
      R('ambient', 'Ambient level', 0.36, 0, 2, 0.01),
      R('wrap', 'Diffuse wrap', 0.62, 0, 1, 0.01),
      R('specular', 'Specular', 0.5, 0, 3, 0.01),
      C('specColor', 'Specular colour', '#fff0dd'),
      R('fresnel', 'Fresnel rim', 0.2, 0, 3, 0.01),
      R('fresnelPower', 'Rim falloff', 3, 0.2, 8, 0.1),
      C('fresnelColor', 'Rim colour', '#ffd9b3')
    ]
  },
  {
    id: 'surface', tab: 'material', label: 'Surface', open: false, fields: [
      R('aniso', 'Brushed streaks', 0.32, 0, 2, 0.01),
      R('anisoFreq', 'Streak density', 110, 5, 400, 1),
      R('hammered', 'Hammered dents', 0, 0, 1, 0.01),
      R('hammerScale', 'Dent scale', 16, 2, 60, 0.5),
      R('noiseAmount', 'Grain', 0.008, 0, 1, 0.01),
      R('noiseScale', 'Grain scale', 26, 1, 200, 1),
      R('patina', 'Patina', 0, 0, 1, 0.01, '', 'Mixes a cool oxidised tone into the recesses.'),
      C('patinaColor', 'Patina colour', '#7fa79b'),
      T('wireframe', 'Wireframe', false)
    ]
  },

  /* ----------------------------------------------------------------- motion */
  {
    id: 'intro', tab: 'motion', label: 'Intro', open: true, fields: [
      T('autoplay', 'Autoplay', true),
      R('timeScale', 'Time scale', 1, 0.1, 3, 0.05, 'x'),
      R('introDelay', 'Start delay', 0.08, 0, 2, 0.01, 's'),
      S('revealMode', 'Reveal by', 'typewriter', [['typewriter', 'Typewriter'], ['chars', 'Chars'], ['words', 'Words'], ['lines', 'Whole line']]),
      R('readDelay', 'Beat between lines', 0.32, 0, 2, 0.01, 's', 'The pause after "The right help," before the second line starts — it makes the intro read like a sentence.'),
      R('revealFromX', 'From X', 50, -200, 200, 1, 'px'),
      R('revealFromY', 'From Y', 14, -200, 200, 1, 'px'),
      R('revealDuration', 'Duration', 1.35, 0.1, 6, 0.05, 's'),
      R('revealStagger', 'Stagger', 0.018, 0, 0.3, 0.001, 's'),
      S('revealEase', 'Ease', 'custom', EASES),
      R('ease1x', 'bezier x1', 0.2, 0, 1, 0.01),
      R('ease1y', 'bezier y1', 0.9, -1, 2, 0.01),
      R('ease2x', 'bezier x2', 0.2, 0, 1, 0.01),
      R('ease2y', 'bezier y2', 1, -1, 2, 0.01),
      T('caret', 'Typing caret', false)
    ]
  },
  {
    id: 'entrance', tab: 'motion', label: 'Bowl entrance', open: true, fields: [
      R('splitDelay', 'Split delay', 0, 0, 3, 0.05, 's'),
      R('splitGap', 'Split gap', 392, 0, 900, 2, 'px', 'Just enough to reveal the bowl, no more.'),
      R('splitDuration', 'Split duration', 0.95, 0.1, 4, 0.05, 's'),
      S('splitEase', 'Split ease', 'power3.inOut', EASES),
      S('bowlIntro', 'Entrance', 'elastic', [
        ['elastic', 'Set down (elastic)'], ['assemble', 'Materialise'], ['implode', 'Pieces fly in'],
        ['swarm', 'Particles gather'], ['drop', 'Straight drop']],
        'How the bowl arrives. Materialise and Pieces fly in drive the build / explode values above, so they read against whatever display you picked.'),
      R('introExplode', 'Pieces from', 2.2, 0, 6, 0.05, '', 'Where the shards start when the entrance is “Pieces fly in”.'),
      R('bowlInDelay', 'Bowl delay', 0.3, 0, 3, 0.05, 's', 'Measured from the moment the two text containers begin to part \u2014 the bowl only grows once there is room for it.'),
      R('bowlInDuration', 'Bowl duration', 1.5, 0.1, 5, 0.05, 's'),
      S('bowlInEase', 'Bowl ease', 'elastic.out(1,0.45)', EASES),
      R('bowlXFrom', 'Enters from X', 0, -1200, 1200, 5, 'px', 'Normally 0: it grows where it lands, in the gap the two containers just opened. Set it if you ever want it to travel in from a side instead.'),
      R('bowlScaleFrom', 'Scale from', 0, 0, 2, 0.01, 'x'),
      R('bowlRotXFrom', 'Tilt from', 88, -90, 90, 1, '°'),
      R('bowlSpinFrom', 'Spin from', 200, -720, 720, 5, '°'),
      R('wobbleAmp', 'Wobble', 6, 0, 30, 0.5, '°'),
      R('wobbleFreq', 'Wobble speed', 3.4, 0.2, 12, 0.1, 'Hz'),
      R('wobbleDecay', 'Wobble decay', 2.6, 0.2, 10, 0.1),
      R('wobbleDuration', 'Wobble length', 2.2, 0.2, 8, 0.1, 's'),
      R('bowlSizeIntro', 'Size at intro', 70, 30, 500, 1, 'px'),
      R('bowlRotXFrom', 'Tilt from', 6, -90, 90, 1, '\u00b0', 'Arrives seen from the side and lies back into the rest pose as it settles \u2014 profile to plan, in place at the centre.')
    ]
  },
  {
    id: 'exit', tab: 'motion', label: 'Headline exit', open: true, fields: [
      T('captionsExit', 'Dissolve away', true, 'The clusters slide out and un-type: the left one from right to left, the right one from left to right.'),
      R('exitDelay', 'Delay', 0.15, 0, 3, 0.05, 's'),
      R('exitDistance', 'Travel', 560, 0, 900, 5, 'px'),
      R('exitDuration', 'Travel duration', 1.15, 0.1, 4, 0.05, 's'),
      S('exitEase', 'Travel ease', 'expo.inOut', EASES),
      R('exitStagger', 'Un-type stagger', 0.022, 0, 0.2, 0.001, 's'),
      R('exitCharDur', 'Char fade', 0.12, 0.01, 1, 0.01, 's')
    ]
  },
  {
    id: 'open', tab: 'motion', label: 'Ring reveal', open: false, fields: [
      R('openDelay', 'Delay', 0.35, 0, 3, 0.05, 's'),
      R('openDuration', 'Duration', 1.3, 0.1, 4, 0.05, 's'),
      S('openEase', 'Ease', 'expo.inOut', EASES),
      R('ringInDelay', 'Ring delay', 0.1, 0, 3, 0.05, 's'),
      R('ringInDuration', 'Ring duration', 0.9, 0.1, 4, 0.05, 's'),
      R('ringInStagger', 'Ring stagger', 0.02, 0, 0.2, 0.002, 's'),
      S('ringInEase', 'Ring ease', 'power3.out', EASES),
      S('ringInOrder', 'Ring order', 'clockwise', [['clockwise', 'Clockwise'], ['counter', 'Counter-clockwise'], ['random', 'Random'], ['edges', 'From the sides']]),
      R('ringInFromScale', 'From scale', 0.7, 0, 2, 0.01, 'x'),
      R('ringInFromZ', 'From depth', -220, -800, 800, 5, 'px')
    ]
  },

  /* ------------------------------------------------------------------- ring */
  {
    id: 'ring', tab: 'ring', label: 'Ring', open: true, fields: [
      S('ringLayer', 'Render as', '3d', [['3d', 'WebGL (troika)'], ['html', 'HTML'], ['both', 'Both (compare)']]),
      S('ringMode', 'Layout', 'flat', [['flat', 'Flat radial'], ['cylinder', 'Cylinder'], ['billboard', 'Billboard']]),
      R('ringTilt', 'Tilt', 0, -90, 90, 0.5, '°'),
      R('ringY', 'Height offset', 0, -300, 300, 1, 'px'),
      R('ringOffset', 'Start angle', 0, -180, 180, 0.5, '°'),
      S('ringSort', 'Order', 'alpha', [['alpha', 'Alphabetical'], ['source', 'As authored'], ['length', 'By length'], ['shuffle', 'Shuffled']]),
      T('ringGaps', 'Keep group gaps', false),
      R('ringCurve', 'Wrap on cylinder', 0, 0, 1, 0.01),
      T('ringFlip', 'Readable left half', true),
      R('flipInset', 'Flip inset', 0, -10, 10, 0.5, 'px')
    ]
  },
  {
    id: 'marker', tab: 'ring', label: 'Selection', open: true, fields: [
      S('markerMode', 'Indicator', 'dot', [
        ['dot', 'Dot'], ['both', 'Dot + line'], ['line', 'Line'], ['bracket', 'Brackets'], ['none', 'None']],
        'A fixed mark at the focus angle. The words turn past it, so whatever sits under it is the selection.'),
      R('focusScale', 'Selected size', 0.95, 0, 3, 0.01, 'x', 'Extra scale on the word under the marker — applied in full to that word, not faded in with the falloff.'),
      R('focusStraighten', 'Level the selection', 1, 0, 1, 0.01, '', 'Removes any residual tilt from the chosen word so it sits dead straight on the line.'),
      R('markerSize', 'Dot size', 6, 1, 30, 0.5, 'px'),
      R('markerGap', 'Distance', 26, -40, 160, 1, 'px'),
      R('markerLength', 'Line length', 42, 2, 200, 1, 'px'),
      R('markerWeight', 'Line weight', 1.6, 0.5, 12, 0.1, 'px'),
      C('markerColor', 'Colour', '#111111'),
      R('markerOpacity', 'Opacity', 1, 0, 1, 0.01),
      T('ringClick', 'Press a word to choose it', true, 'A word you can read is a word you expect to be able to press. The ring turns to it on the same spring the scroll uses \u2014 a drag is still a drag, never a choice.'),
      R('ringClickSlop', 'Drag tolerance', 6, 0, 40, 1, 'px', 'Move further than this between press and release and it counts as a drag instead.'),
      R('ringClickIn', 'Reach inward', 90, 0, 400, 2, 'px', 'How far inside the ring still counts as pressing it. Keep it short of the bowl.'),
      R('ringClickOut', 'Reach outward', 140, 0, 500, 2, 'px', 'How far past the ring still counts \u2014 long words reach out this way.')
    ]
  },
  {
    id: 'ringType', tab: 'ring', label: 'Typography', open: true, fields: [
      S('ringFont', 'Typeface', 'inter', FONTS),
      R('ringTracking', 'Tracking', 0, -50, 100, 1, '/1000em'),
      C('ringColor', 'Colour', '#6b6b6b'),
      C('ringFocusColor', 'Focus colour', '#111111')
    ]
  },
  {
    id: 'depth', tab: 'ring', label: 'Depth', open: false, fields: [
      R('depthFade', 'Fade', 0.62, 0, 1, 0.01),
      R('depthScale', 'Scale', 0.1, 0, 1, 0.01, 'x'),
      R('depthColor', 'Colour mix', 1, 0, 1, 0.01),
      R('depthPower', 'Falloff', 2.4, 0.2, 8, 0.1),
      R('focusAngle', 'Focus angle', 270, 0, 360, 1, '°'),
      R('focusSpread', 'Focus spread', 30, 10, 180, 1, '°')
    ]
  },
  {
    id: 'pills', tab: 'ring', label: 'Pills', open: false, fields: [
      S('pillMode', 'Show', 'none', [['none', 'None'], ['focus', 'On focus'], ['all', 'On every word']]),
      C('pillColor', 'Fill', '#111111'),
      C('pillTextColor', 'Label', '#ffffff'),
      R('pillPadX', 'Padding X', 12, 0, 40, 0.5, 'px'),
      R('pillPadY', 'Padding Y', 6, 0, 30, 0.5, 'px'),
      R('pillRadius', 'Radius', 999, 0, 999, 1, 'px'),
      R('pillOpacity', 'Opacity', 1, 0, 1, 0.01)
    ]
  },

  /* ----------------------------------------------------------------- scroll */
  {
    id: 'scrollFeel', tab: 'scroll', label: 'Feel', open: true, fields: [
      S('scrollModel', 'Model', 'spring', [['spring', 'Spring (physical)'], ['damp', 'Exponential damp']],
        'Spring integrates mass, stiffness and damping every frame — it overshoots and settles like a real object.'),
      R('stiffness', 'Stiffness', 120, 10, 600, 1),
      R('damping', 'Damping', 18, 1, 60, 0.5),
      R('mass', 'Mass', 1, 0.2, 6, 0.05),
      R('lerpFactor', 'Smoothing', 0.35, 0.05, 2, 0.01, '', 'Used by the exponential model.'),
      T('snap', 'Snap to slot', true),
      R('snapStrength', 'Snap strength', 0.1, 0.01, 0.5, 0.005),
      T('infinite', 'Infinite', true),
      T('scrollInput', 'Wheel / trackpad', true),
      R('scrollSensitivity', 'Wheel sensitivity', 6, 0.5, 30, 0.1),
      R('dragSensitivity', 'Drag sensitivity', 0.005, 0.0005, 0.03, 0.0005),
      R('speedDecay', 'Speed decay', 0.85, 0.5, 0.99, 0.01),
      R('bounceLimit', 'Bounce limit', 1, 0, 4, 0.1),
      T('scrollInvert', 'Invert direction', false),
      R('spinFromScroll', 'Bowl spin from scroll', 0.25, -2, 2, 0.01, 'x'),
      R('scrollReactAt', 'Full reaction at', 6, 0.5, 60, 0.5, 'slot/s',
        'The scroll speed that counts as “fast”: it scales the bowl lean and the explode-from-scroll.')
    ]
  },
  {
    id: 'selection', tab: 'scroll', label: 'Selection', open: true, fields: [
      T('snapHard', 'Land exactly on a slot', true, 'After the motion settles the value is tweened onto the slot and held, so the selection is never half way between two words.'),
      R('snapSettle', 'Settle threshold', 0.06, 0.005, 0.5, 0.005, '', 'Angular speed below which the ring is considered still.'),
      R('snapLandDur', 'Landing duration', 0.45, 0.05, 2, 0.01, 's'),
      S('snapLandEase', 'Landing ease', 'power3.out', EASES),
      T('selectPulse', 'Pulse on change', true),
      R('selectPulseAmt', 'Pulse amount', 0.12, 0, 1, 0.01)
    ]
  },
  {
    id: 'carousel', tab: 'scroll', label: 'Carousel', open: true, fields: [
      R('wheelSpacing', 'Line spacing', 58, 20, 200, 1, 'px'),
      R('wheelSize', 'Type size', 38, 12, 120, 0.5, 'px'),
      S('wheelFont', 'Typeface', 'newsreader', FONTS),
      R('wheelCurve', 'Curvature', 9, 0, 90, 0.5, '°', 'Wraps the list onto a horizontal cylinder — the slot-machine feel.'),
      R('wheelFan', 'Fan offset', 0, -200, 200, 1, 'px'),
      R('wheelWave', 'Wave', 0, 0, 120, 1, 'px', 'Sine offset along the list, so the column breathes instead of sitting on a rail.'),
      R('wheelWaveFreq', 'Wave frequency', 0.5, 0.05, 3, 0.01),
      R('wheelStagger', 'Reveal stagger', 0.045, 0, 0.3, 0.005, 's'),
      R('wheelFade', 'Fade', 0.9, 0, 1, 0.01),
      R('wheelFadePower', 'Fade shape', 1.7, 0.2, 6, 0.1),
      R('wheelScale', 'Depth scale', 0.22, 0, 1, 0.01, 'x'),
      R('wheelVisible', 'Visible lines', 5, 2, 14, 1),
      C('wheelColor', 'Line colour', '#c2beb8'),
      C('wheelSelected', 'Selected colour', '#111111'),
      S('wheelAlign', 'Align', 'left', [['left', 'Left'], ['center', 'Centred'], ['right', 'Right']]),
      R('wheelStiffness', 'Stiffness', 170, 10, 600, 1, '', 'The carousel is sprung like the ring, so it carries weight and still lands exactly on one answer.'),
      R('wheelDamping', 'Damping', 22, 1, 60, 0.5),
      R('wheelMass', 'Mass', 1, 0.2, 6, 0.05),
      T('wheelSnapHard', 'Land exactly on an answer', true),
      R('wheelStep', 'Answers per notch', 0.5, 0.05, 3, 0.05, '', 'How far one click of the wheel moves the list.'),
      R('wheelDragSens', 'Drag sensitivity', 0.006, 0.001, 0.05, 0.001, '/px')
    ]
  },

  /* ------------------------------------------------------------------- flow */
  {
    id: 'screens', tab: 'flow', label: 'Screens', open: true, fields: [
      S('screen', 'Current', 'home', [['home', 'Home'], ['login', 'Log in'], ['signup', 'Sign up']]),
      R('screenDuration', 'Transition', 1.05, 0.2, 3, 0.05, 's'),
      S('screenEase', 'Transition ease', 'expo.inOut', EASES),
      T('navArrows', 'Prev / next pills', false),
      T('navPlay', 'Play pill', false),
      R('navGap', 'Pill distance', 92, 0, 400, 2, 'px'),
      R('navSize', 'Pill size', 34, 16, 80, 1, 'px'),
      C('navColor', 'Pill colour', '#111111'),
      C('navIcon', 'Pill icon', '#ffffff')
    ]
  },
  {
    id: 'reveal', tab: 'chrome', label: 'Reveal', open: true, fields: [
      R('chromeAfter', 'Wait for the ring', 0.55, 0, 1.5, 0.01, '\u00d7',
        'Where in the ring\u2019s stagger the furniture starts arriving. 1 = only once the last word is written.'),
      R('chromeInDuration', 'Duration', 1.15, 0.1, 4, 0.05, 's'),
      S('chromeInEase', 'Ease', 'expo.out', EASES),
      R('chromeSlide', 'Slide distance', 26, 0, 200, 1, 'px', 'Each piece comes in from its own edge \u2014 the card from the right, the timer from the left.')
    ]
  },
  {
    id: 'card', tab: 'chrome', label: 'Selection card', open: true, fields: [
      T('cardOn', 'Show the card', true, 'The other half of the ring: it names what the marker is on, gives it a picture, and holds the actions.'),
      S('cardAnchor', 'Anchor', 'bottom-right', [
        ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left'],
        ['top-right', 'Top right'], ['top-left', 'Top left']]),
      R('cardMarginX', 'Margin X', 34, 0, 700, 2, 'px'),
      R('cardMarginY', 'Margin Y', 34, 0, 430, 2, 'px'),
      R('cardWidth', 'Width', 320, 180, 560, 2, 'px'),
      R('cardImageH', 'Image height', 176, 0, 420, 2, 'px'),
      R('cardRadius', 'Corner radius', 28, 0, 90, 1, 'px'),
      R('cardImageRadius', 'Image radius', 20, 0, 90, 1, 'px'),
      C('cardBgColor', 'Card', '#ffffff'),
      C('cardInk', 'Ink', '#111111'),
      C('cardDim', 'Secondary ink', '#8a857e'),
      R('cardTitleSize', 'Title size', 26, 10, 70, 0.5, 'px'),
      X('cardExplore', 'Primary label', 'Explore'),
      S('cardExploreGoes', 'Explore goes to', 'login', [['login', 'Log in'], ['signup', 'Sign up'], ['play', 'Start the timer']]),
      R('cardChangeDur', 'Change duration', 0.62, 0.05, 2, 0.01, 's'),
      S('cardChangeEase', 'Change ease', 'expo.out', EASES),
      T('cardDivider', 'Divider', true),
      T('cardSpeaker', 'Speaker row', true),
      S('cardFrom', 'Appears', 'nav', [['nav', 'With the ring'], ['intro', 'After the preloader'], ['always', 'Always']])
    ]
  },
  {
    id: 'search', tab: 'chrome', label: 'Search', open: true, fields: [
      T('searchOn', 'Show the search', true, 'Typing spins the ring to the best match instead of rebuilding it — 38 SDF texts per keystroke would stutter.'),
      R('searchWidth', 'Open width', 290, 120, 700, 2, 'px', 'It grows leftwards out of the nav row, because the row is anchored to the right edge.'),
      R('searchHeight', 'Height', 34, 24, 90, 1, 'px'),
      R('searchGap', 'Blob gap', 15, 0, 60, 1, 'px', 'How far the field ends up from the icon. The gooey moment is the separation \u2014 the field is born under the icon and pulls away, the neck thins and snaps.'),
      R('searchPillRadius', 'Field radius', 15, 0, 60, 0.5, 'px', 'Softly rounded, not a capsule.'),
      R('searchGoo', 'Goo blur', 8, 0, 24, 0.5, '', 'Lucas Bebber\u2019s recipe: blur so neighbours bleed, then a steep alpha ramp snaps the bleed back into one silhouette, then the sharp source is composited on top.'),
      R('searchGooRamp', 'Goo contrast', 18, 3, 60, 0.5),
      R('searchOpenDur', 'Open duration', 0.7, 0.1, 2, 0.01, 's'),
      S('searchOpenEase', 'Open ease', 'elastic.out(1,0.62)', EASES),
      X('searchPlaceholder', 'Placeholder', 'Search a practice'),
      C('searchFill', 'Fill', '#111111'),
      C('searchInk', 'Ink', '#ffffff'),
    ]
  },
  {
    id: 'morph', tab: 'chrome', label: 'Card image', open: true, fields: [
      S('morphTransition', 'Transition', 'melt', [
        ['melt', 'Melt'], ['ripple', 'Ripple'], ['shear', 'Shear'], ['swirl', 'Swirl']],
        'reactbits\u2019 MorphSlider shader, driven by the ring instead of by itself.'),
      R('morphDuration', 'Duration', 1.1, 0.2, 3, 0.05, 's'),
      R('morphSettle', 'Settle before morphing', 0.22, 0, 1.5, 0.01, 's',
        'The picture waits for the ring to stop before it changes, so a long spin costs one transition instead of one per word \u2014 and if the topic it landed on uses the same photograph, nothing moves at all.'),
      S('morphEase', 'Ease', 'power2.inOut', EASES),
      R('morphIntensity', 'Intensity', 0.55, 0, 2, 0.01),
      R('morphScale', 'Noise scale', 2.4, 0.2, 12, 0.1),
      R('morphAberration', 'Aberration', 0.35, 0, 2, 0.01),
      R('morphDrift', 'Idle drift', 0.4, 0, 2, 0.01),
      R('morphVignette', 'Vignette', 0.28, 0, 1, 0.01),
      C('morphOverlay', 'Vignette colour', '#05060a')
    ]
  },
  {
    id: 'logo', tab: 'chrome', label: 'Logo', open: false, fields: [
      T('logoOn', 'Show the mark', true),
      S('logoAnchor', 'Anchor', 'top-left', [
        ['top-left', 'Top left'], ['top-center', 'Top centre'], ['top-right', 'Top right'],
        ['bottom-left', 'Bottom left'], ['bottom-center', 'Bottom centre']]),
      R('logoMarginX', 'Margin X', 40, -700, 700, 2, 'px'),
      R('logoMarginY', 'Margin Y', 30, 0, 430, 2, 'px'),
      R('logoWidth', 'Width', 36, 10, 260, 1, 'px'),
      C('logoColor', 'Colour', '#111111'),
      R('logoOpacity', 'Opacity', 1, 0, 1, 0.01),
      S('logoFrom', 'Appears', 'nav', [['nav', 'With the ring'], ['intro', 'After the preloader'], ['always', 'Always']])
    ]
  },
  {
    id: 'dial', tab: 'chrome', label: 'Timer dial', open: true, fields: [
      T('dialOn', 'Show the dial', true, 'Docked in a corner, half outside the frame. Drag it anywhere; press pause and it walks home.'),
      S('dialAnchor', 'Dock', 'bottom-left', [
        ['bottom-left', 'Bottom left'], ['top-left', 'Top left'],
        ['bottom-right', 'Bottom right'], ['top-right', 'Top right']]),
      R('dialMarginX', 'Dock X', -46, -200, 700, 2, 'px', 'Distance from the corner to the dial\u2019s centre — small values leave it half clipped, which is what makes it feel built in.'),
      R('dialMarginY', 'Dock Y', -46, -200, 430, 2, 'px'),
      R('dialSize', 'Size', 200, 60, 420, 2, 'px'),
      R('dialMinutes', 'Minutes', 10, 1, 60, 1, 'min'),
      R('dialTicks', 'Ticks', 36, 8, 96, 1),
      R('dialTickLength', 'Tick length', 8, 1, 22, 0.2, '', 'Radial length of each tick, in dial units (the face is 100 across).'),
      R('dialTickWeight', 'Tick thickness', 2.2, 0.3, 8, 0.1),
      C('dialFace', 'Face', '#ffffff'),
      C('dialDim', 'Ticks', '#d7d7d7'),
      C('dialLive', 'Elapsed', '#111111'),
      C('dialInk', 'Ink', '#111111'),
      R('dialBtnWidth', 'Button width', 94, 30, 300, 1, 'px'),
      R('dialBtnHeight', 'Button height', 33, 16, 120, 1, 'px'),
      R('dialBtnRTop', 'Button radius A', 22, 0, 80, 0.5, 'px', 'Swapped between play and pause — a dome up becomes a dome down — and the minutes badge above takes the inverse of whatever the button is.'),
      R('dialBtnRBottom', 'Button radius B', 6, 0, 80, 0.5, 'px'),
      X('dialPlayLabel', 'Play label', 'Play'),
      X('dialPauseLabel', 'Pause label', 'Pause'),
      R('dialInertia', 'Throw inertia', 0.12, 0, 0.5, 0.005, 's', 'How far the release velocity carries it after you let go.'),
      R('dialReturnDur', 'Return duration', 0.9, 0.1, 3, 0.05, 's'),
      R('dialSnapDist', 'Snap distance', 190, 0, 700, 5, 'px'),
      C('dialTopicColor', 'Topic label', '#111111'),
      T('dialShowTopic', 'Name the topic', false),
      S('dialFrom', 'Appears', 'nav', [['nav', 'With the ring'], ['intro', 'After the preloader'], ['always', 'Always']]),
      S('dialMobileAnchor', 'Dock on portrait', 'top-left', [
        ['top-left', 'Top left'], ['top-right', 'Top right'],
        ['bottom-left', 'Bottom left'], ['bottom-right', 'Bottom right']],
        'A phone holds the bottom of the screen for the thumb, so the dial moves up there.')
    ]
  },
  {
    id: 'nav', tab: 'chrome', label: 'Navigation', open: false, fields: [
      T('authButtons', 'Show Log in / Sign up', true, 'Anchored to a real corner of the window, not to the artboard.'),
      S('navAnchor', 'Anchor', 'top-right', [
        ['top-right', 'Top right'], ['top-left', 'Top left'], ['top-center', 'Top centre'],
        ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left'], ['bottom-center', 'Bottom centre'],
        ['center', 'Dead centre']], 'Which corner of the artboard the pair hangs from.'),
      R('navMarginX', 'Margin X', 40, 0, 700, 2, 'px'),
      R('navMarginY', 'Margin Y', 34, 0, 430, 2, 'px'),
      R('navSpacing', 'Gap', 10, 0, 60, 1, 'px'),
      S('navFrom', 'Appears', 'nav', [['nav', 'With the ring'], ['intro', 'After the preloader'], ['always', 'Always']]),
      X('navLoginLabel', 'First label', 'Log in'),
      X('navSignupLabel', 'Second label', 'Sign up'),
      T('navGhostFirst', 'First one outlined', true, 'White with a black stroke, so the two buttons are clearly not the same thing.'),
      T('navGhostRound', 'Outlined has its own top', true, 'Its bottom corners always match the solid one.'),
      T('navSeparator', 'Rule before the buttons', true),
      C('navSepColor', 'Rule', '#d8d5d0')
    ]
  },
  {
    id: 'navBtn', tab: 'chrome', label: 'Button', open: false, fields: [
      R('navBtnH', 'Height', 34, 20, 90, 0.5, 'px'),
      R('navBtnPadX', 'Padding X', 22, 4, 80, 0.5, 'px'),
      R('navBtnFont', 'Label size', 12, 7, 40, 0.25, 'px'),
      R('navBtnTracking', 'Tracking', 0, -40, 80, 1, '/1000em'),
      R('navR1', 'Radius top left', 30, 0, 90, 0.5, 'px'),
      R('navR2', 'Radius top right', 30, 0, 90, 0.5, 'px'),
      R('navR3', 'Radius bottom left', 35, 0, 90, 0.5, 'px'),
      R('navR4', 'Radius bottom right', 35, 0, 90, 0.5, 'px'),
      R('navGhostTop', 'Outlined: top radius', 45, 0, 90, 0.5, 'px', 'The outlined button differs at the TOP only \u2014 the bottoms match so the pair sits on one line without a mismatch.'),
      C('navFill', 'Fill', '#111111'),
      C('navInk', 'Label', '#ffffff'),
      C('navInkOver', 'Label on hover', '#111111'),
      C('navBubbleColor', 'Bubble', '#ffffff'),
      C('navLine', 'Outline', '#111111'),
      T('navBubble', 'Bubble on hover', true, 'A circle grows from the exact point the pointer entered, and shrinks toward where it leaves.'),
      R('navBubbleDur', 'Bubble duration', 0.55, 0.05, 2, 0.01, 's'),
      S('navBubbleEase', 'Bubble ease', 'power3.out', EASES),
      R('navBubbleScale', 'Bubble reach', 1.06, 1, 2, 0.01, 'x', 'Multiplier on the distance from the entry point to the farthest corner. 1 already covers the whole face.'),
      T('navRoll', 'Letters roll on hover', true, 'The label leaves upward one letter at a time while a second copy climbs in from below to take its place, and reverses on the way out.'),
      R('navRollDur', 'Roll duration', 0.42, 0.08, 1.6, 0.01, 's', 'How long one letter takes to travel.'),
      R('navRollStagger', 'Roll stagger', 22, 0, 120, 1, 'ms', 'The delay between one letter and the next. This is the whole character of the effect.'),
      R('navRollDistance', 'Roll travel', 1.08, 1, 2.2, 0.01, 'x', 'A multiplier on the shortest travel that clears the window completely. 1 is flush \u2014 below it you would start to see the letters waiting.'),
      S('navRollEase', 'Roll ease', 'out', [
        ['out', 'Ease out'], ['expo', 'Sharp out'], ['back', 'Slight overshoot'], ['linear', 'Linear']
      ])
    ]
  },
  {
    id: 'login', tab: 'flow', label: 'Log in', open: true, fields: [
      R('loginBowlX', 'Bowl X', 486, -900, 900, 2, 'px', 'Log in sends it RIGHT and grows it until it owns that half; the form takes the left. The bowl never leaves the stage.'),
      R('loginBowlY', 'Bowl Y', 0, -400, 400, 2, 'px'),
      R('loginBowlSize', 'Bowl size', 560, 40, 900, 2, 'px'),
      R('loginBowlRotX', 'Bowl elevation', 46, -90, 90, 0.5, '\u00b0'),
      R('loginTextX', 'Form X', -560, -900, 900, 2, 'px'),
      R('loginTextY', 'Form Y', -20, -400, 400, 2, 'px'),
      R('loginFormW', 'Form width', 340, 200, 620, 2, 'px')
    ]
  },
  {
    id: 'signup', tab: 'flow', label: 'Sign up', open: true, fields: [
      R('obStep', 'Step', 0, 0, 3, 1),
      R('authBowlX', 'Bowl X', -486, -900, 400, 2, 'px', 'Sign up keeps it LEFT of the form and small \u2014 the questions are the subject here, the bowl is the company.'),
      R('authBowlY', 'Bowl Y', 0, -400, 400, 2, 'px'),
      R('authBowlRotX', 'Bowl elevation', 24, -90, 90, 0.5, '\u00b0'),
      R('bowlSizeAuth', 'Bowl size', 236, 30, 600, 1, 'px', 'Smaller than on log in: here the questions are the subject and the bowl keeps them company.'),
      R('obTextX', 'Column X', -300, -700, 700, 2, 'px'),
      R('obTextY', 'Column Y', -46, -400, 400, 2, 'px'),
      R('obQuestionSize', 'Question size', 15, 8, 60, 0.5, 'px'),
      R('obPrefixSize', 'Prefix size', 38, 12, 120, 0.5, 'px'),
      X('obPrefix', 'Prefix', ''),
      R('obWheelX', 'Wheel X', 34, -700, 900, 2, 'px', 'Used only when the alignment below is off.'),
      T('obWheelAlign', 'Sit on the sentence', true, 'Measures the sentence\u2019s real baseline AND where its last letter ends, then puts the selected answer on that line, one gap after it. The alternative is a hand-set X and Y that drift the moment the question or the type size changes.'),
      R('obWheelY', 'Wheel Y', -64, -400, 400, 2, 'px', 'Used only when the alignment above is off.'),
      R('obWheelGap', 'Gap after the sentence', 22, -60, 300, 1, 'px', 'Letter to letter, not box to box: the answer\u2019s side bearing is taken out so this is the gap you actually see.'),
      S('obWheelLayer', 'Wheel renderer', '3d', [['3d', 'WebGL'], ['html', 'HTML']]),
      T('obSearch', 'Search field', true),
      R('obSearchY', 'Search Y', 196, -400, 500, 2, 'px'),
      R('obSearchW', 'Search width', 300, 120, 700, 2, 'px'),
      T('obStepper', 'Stepper', true),
      R('obStepperX', 'Stepper X', 64, 0, 400, 2, 'px'),
      R('obStepperY', 'Stepper Y', 56, 0, 400, 2, 'px')
    ]
  },
  {
    id: 'stage2', tab: 'flow', label: 'Captions', open: false, fields: [
      R('captionSize', 'Size', 13, 8, 48, 0.25, 'px'),
      R('captionTracking', 'Tracking', -6, -40, 40, 1, '/1000em'),
      C('captionColor', 'Colour', '#111111'),
      R('captionOffset', 'Distance', 511, 100, 760, 1, 'px'),
      R('captionShiftY', 'Baseline nudge', 2, -20, 20, 0.5, 'px')
    ]
  },
  {
    id: 'content', tab: 'flow', label: 'Content', open: false, fields: [
      X('captionLeft', 'Left cluster', 'The right help,'),
      X('captionRight', 'Right cluster', 'at the right time.'),
      A('words', 'Ring words', null, 8, 'One per line. An empty line leaves a gap slot.'),
      A('obWords', 'Wheel words', null, 6, 'Overrides the current step’s answers.')
    ]
  },

  /* ------------------------------------------------------------------- post */
  {
    id: 'post', tab: 'post', label: 'Post-processing', open: true, fields: [
      T('postEnabled', 'Enabled', true),
      R('bloomStrength', 'Bloom', 0.18, 0, 3, 0.01),
      R('bloomRadius', 'Bloom radius', 0.7, 0, 2, 0.01),
      R('bloomThreshold', 'Bloom threshold', 0.85, 0, 1, 0.01),
      R('vignette', 'Vignette', 0.05, 0, 1.5, 0.01),
      R('vignetteSize', 'Vignette size', 0.85, 0.1, 2, 0.01),
      R('grain', 'Grain', 0.018, 0, 0.4, 0.001),
      T('grainAnimate', 'Animate grain', true),
      R('chroma', 'Chromatic aberration', 0.0012, 0, 0.02, 0.0001),
      R('postExposure', 'Exposure', 1, 0.2, 2.5, 0.01),
      R('postContrast', 'Contrast', 1, 0.5, 2, 0.01),
      R('postSaturation', 'Saturation', 1, 0, 2, 0.01),
      R('temperature', 'Temperature', 0, -1, 1, 0.01, '', 'Warm/cool grade applied after the exposure curve.'),
      R('postTint', 'Tint', 0, -1, 1, 0.01, '', 'Green/magenta.'),
      R('lift', 'Lift', 0, -0.2, 0.2, 0.005),
      R('softFocus', 'Soft focus', 0, 0, 1, 0.01, '', 'Radial defocus that leaves the centre sharp — a cheap tilt-shift.'),
      R('softFocusRadius', 'Focus radius', 0.45, 0.05, 1.5, 0.01),
      R('sharpen', 'Sharpen', 0.12, 0, 1.5, 0.01),
      R('distortion', 'Lens distortion', 0, -0.4, 0.4, 0.005),
      R('scanline', 'Halation', 0, 0, 1, 0.01, '', 'Bleeds the bright areas outward in warm tones, like film halation.'),
      T('dither', 'Dither', true, 'Breaks up banding on the large soft gradients.'),
      R('msaa', 'MSAA samples', 4, 0, 8, 1, 'x')
    ]
  },
  {
    id: 'debug', tab: 'post', label: 'Debug', open: false, fields: [
      T('showGuides', 'Guides (G)', false),
      T('showStats', 'Show FPS', true),
      T('panelButton', 'On-screen controls button', false, 'Off by default: press C.'),
      T('showAxes', 'World axes', false),
      R('dprCap', 'Pixel ratio', 2, 1, 3, 0.5, 'x'),
      T('freezeIdle', 'Freeze idle motion', false)
    ]
  }
];

export const FIELDS = SECTIONS.flatMap(s => s.fields.map(f => ({ ...f, tab: s.tab, section: s.label })));
export const DEFAULTS = Object.freeze(Object.fromEntries(FIELDS.map(f => [f.key, f.value])));
export const FIELD_BY_KEY = Object.fromEntries(FIELDS.map(f => [f.key, f]));
