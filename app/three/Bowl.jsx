/**
 * Bowl.jsx — the GLB bowl and every way of showing it.
 *
 * One geometry, one material, five looks (bowlDisplay):
 *
 *   solid      the copper bowl
 *   shards     the same bowl broken into pieces that fly apart (explode)
 *   assemble   wireframe first, then the surface materialises through it (build)
 *   wire       the wireframe on its own — the "blueprint" direction
 *   particles  the bowl as a point cloud that can scatter and reform
 *
 * Shards, build and particles all read the same vertex attributes, so switching
 * look costs nothing and any two can be combined (overlay toggles).
 *
 * 1 world unit = 1 reference pixel, so `bowlSize` is literally the on-screen
 * width in reference px.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Mesh, LineSegments, Points, CanvasTexture,
  TextureLoader, VideoTexture, ShaderMaterial, AdditiveBlending, Color,
  SRGBColorSpace, LinearFilter, Vector3, DoubleSide
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { useStore, get, anim } from '../store.js';
import { createBowlMaterial, syncBowlMaterial } from './bowlMaterial.js';
import { getProceduralEnv, loadEnvImage } from './environment.js';
import { assignShards, attachShards, latheWireframe, meshWireframe, decimatePoints } from './fracture.js';
import { buildProfile } from './profile.js';
import { SHATTER_DECL, shatterUniforms } from './shaderChunks.js';

const DEG = Math.PI / 180;
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export default function Bowl ({ assets, onReady }) {
  const root = useRef();
  const tilt = useRef();
  const spin = useRef();
  const shadowRef = useRef();
  const [geo, setGeo] = useState(null);
  const material = useMemo(createBowlMaterial, []);
  const lineMat = useMemo(makeLineMaterial, []);
  const pointMat = useMemo(makePointMaterial, []);
  const size = useRef(new Vector3(0.27, 0.11, 0.27));
  const { invalidate, gl, scene } = useThree();

  const shardCount = useStore(st => st.fractureShards);
  const fractureStyle = useStore(st => st.fractureStyle);
  const fractureJitter = useStore(st => st.fractureJitter);
  const wireStyle = useStore(st => st.wireStyle);
  const wireRings = useStore(st => st.wireRings);
  const wireMeridians = useStore(st => st.wireMeridians);
  const wireDetail = useStore(st => st.wireDetail);
  const pointEvery = useStore(st => st.pointEvery);
  const display = useStore(st => st.bowlDisplay);
  const showWire = useStore(st => st.showWire);
  const showPoints = useStore(st => st.showPoints);
  const envMode = useStore(st => st.envMode);
  const envFile = useStore(st => st.envFile);
  const envBackground = useStore(st => st.envBackground);
  const bgIntensity = useStore(st => st.bgIntensity);
  const bgBlur = useStore(st => st.bgBlur);
  const videoFile = useStore(st => st.videoFile);

  /* ------------------------------------------------------------------ load */
  useEffect(() => {
    let dead = false;
    const loader = new GLTFLoader();
    loader.parse(base64ToBuffer(assets.glb), '', gltf => {
      if (dead) return;
      let found = null;
      gltf.scene.traverse(o => { if (!found && o.isMesh) found = o; });
      if (!found) return;
      const g = found.geometry.index ? found.geometry.toNonIndexed() : found.geometry;
      g.computeBoundingBox();
      const box = g.boundingBox;
      const c = new Vector3(); box.getCenter(c);
      box.getSize(size.current);
      g.translate(-c.x, -box.min.y - size.current.y * 0.5, -c.z);
      g.computeBoundingBox();
      // the analytic profile is what makes the copper read as turned metal
      // instead of as the remesh it actually is
      const prof = buildProfile(g);
      material.uniforms.uProfile.value = prof.texture;
      material.uniforms.uHasProfile.value = 1;
      material.uniforms.uProfY0.value = prof.y0;
      material.uniforms.uProfH.value = prof.h;
      material.uniforms.uObjSize.value.copy(size.current);
      material.uniforms.uObjW.value = size.current.x || 0.27;
      lineMat.uniforms.uObjW.value = size.current.x || 0.27;
      pointMat.uniforms.uObjW.value = size.current.x || 0.27;
      setGeo(g);
      onReady?.();
    }, err => console.warn('[bowl] glb', err));

    new TextureLoader().load(assets.bake, tex => {
      if (dead) return;
      tex.colorSpace = SRGBColorSpace;
      tex.flipY = false;                                   // glTF convention
      tex.anisotropy = gl.capabilities.getMaxAnisotropy(); // keeps the bake sharp at grazing angles
      material.uniforms.uMap.value = tex;
      material.uniforms.uHasMap.value = 1;
      material.needsUpdate = true;
      invalidate();
    });
    return () => { dead = true; };
  }, [assets, material, lineMat, pointMat, onReady, invalidate, gl]);

  /* ------------------------------------------------- shards + line geometry */
  const table = useMemo(
    () => geo ? assignShards(geo, shardCount, { style: fractureStyle, jitter: fractureJitter }) : null,
    [geo, shardCount, fractureStyle, fractureJitter]);

  const lineGeo = useMemo(() => {
    if (!geo || !table) return null;
    const g = wireStyle === 'mesh' ? meshWireframe(geo, wireDetail) : latheWireframe(geo, wireMeridians, wireRings);
    return attachShards(g, table);
  }, [geo, table, wireStyle, wireDetail, wireMeridians, wireRings]);
  useEffect(() => () => lineGeo?.dispose?.(), [lineGeo]);

  const pointGeo = useMemo(() => (geo && table) ? decimatePoints(geo, pointEvery) : null, [geo, table, pointEvery]);
  useEffect(() => () => { if (pointGeo && pointGeo !== geo) pointGeo.dispose(); }, [pointGeo, geo]);

  const shards = table ? { solid: geo } : null;

  /* Stable objects: building them in render would re-create three objects on
     every React pass and lose their compiled programs. */
  const objects = useMemo(() => {
    if (!geo || !lineGeo || !pointGeo) return null;
    const mesh = new Mesh(geo, material);
    const lines = new LineSegments(lineGeo, lineMat);
    const points = new Points(pointGeo, pointMat);
    for (const o of [mesh, lines, points]) o.frustumCulled = false;
    lines.renderOrder = 1; points.renderOrder = 2;
    return { mesh, lines, points };
  }, [geo, lineGeo, pointGeo, material, lineMat, pointMat]);

  /* ---------------------------------------------------------- environment */
  useEffect(() => {
    let dead = false;
    const apply = tex => {
      if (dead) return;
      material.uniforms.uEnv.value = tex;
      material.uniforms.uHasEnv.value = tex ? 1 : 0;
      material.needsUpdate = true;
      scene.background = tex && envBackground ? tex : null;
      scene.backgroundIntensity = bgIntensity;
      scene.backgroundBlurriness = bgBlur;
      invalidate();
    };
    if (envMode === 'none') apply(null);
    else if (envMode === 'marble' && envFile) loadEnvImage(envFile).then(apply).catch(() => apply(getProceduralEnv('studio')));
    else apply(getProceduralEnv(envMode === 'dusk' ? 'dusk' : 'studio'));
    return () => { dead = true; };
  }, [envMode, envFile, envBackground, bgIntensity, bgBlur, material, scene, invalidate]);

  /* ---------------------------------------------------------------- video */
  useEffect(() => {
    const u = material.uniforms;
    if (!videoFile) {
      u.uVideo.value?.dispose?.();
      u.uVideo.value = null; u.uHasVideo.value = 0;
      material.needsUpdate = true;
      return;
    }
    const el = document.createElement('video');
    el.src = videoFile;
    el.loop = true; el.muted = true; el.playsInline = true;
    el.crossOrigin = 'anonymous';
    el.preload = 'auto';
    const tex = new VideoTexture(el);
    tex.colorSpace = SRGBColorSpace;
    tex.minFilter = tex.magFilter = LinearFilter;
    const onMeta = () => {
      u.uVideoAspect.value = (el.videoWidth || 16) / (el.videoHeight || 9);
      invalidate();
    };
    el.addEventListener('loadedmetadata', onMeta);
    el.play().catch(() => { /* needs a gesture in some browsers */ });
    u.uVideo.value = tex; u.uHasVideo.value = 1;
    material.needsUpdate = true;
    return () => {
      el.removeEventListener('loadedmetadata', onMeta);
      el.pause(); el.removeAttribute('src'); el.load();
      tex.dispose();
      if (u.uVideo.value === tex) { u.uVideo.value = null; u.uHasVideo.value = 0; }
    };
  }, [videoFile, material, invalidate]);

  useEffect(() => useStore.subscribe(s => {
    const v = material.uniforms.uVideo.value?.image;
    if (!v) return;
    v.playbackRate = s.videoRate;
    if (s.videoPlay && v.paused) v.play().catch(() => {});
    if (!s.videoPlay && !v.paused) v.pause();
  }), [material]);

  /* --------------------------------------------------------------- shadow */
  const shadowTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.4, 'rgba(0,0,0,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    return new CanvasTexture(c);
  }, []);

  /* --------------------------------------- material params (on change only) */
  useEffect(() => useStore.subscribe(s => syncBowlMaterial(material, s)), [material]);
  useEffect(() => syncBowlMaterial(material, get()), [material, geo]);

  /* ----------------------------------------------------------------- frame */
  useFrame((state, dt) => {
    if (!root.current || !geo) return;
    const s = get();
    const t = state.clock.elapsedTime;
    const frozen = s.freezeIdle;
    const react = Math.max(0.5, num(s.scrollReactAt, 6));

    // breathing: the one interaction that belongs to this product. A slow
    // in-out on the scale, at a real breath rate, reads as the bowl being alive.
    const breath = (frozen || s.breathAmount <= 0.0001) ? 0
      : Math.sin(t * Math.PI * 2 * (s.breathRate / 60)) * s.breathAmount;

    const px = size.current.x || 0.27;
    const scale = (anim.bowlSize / px) * anim.bowlScale * (1 + breath);
    root.current.scale.setScalar(Math.max(1e-4, scale));

    // the SMOOTHED pointer, integrated in App's ticker: that is where the
    // momentum lives, and why the bowl arrives a moment after the cursor does
    const ptrX = anim.ptrX, ptrY = anim.ptrY;
    const par = frozen ? 0 : s.pointerParallax;
    const float = frozen ? 0 : Math.sin(t * Math.PI * 2 * s.floatSpeed) * s.floatAmp;
    root.current.position.set(
      s.bowlX + anim.bowlX + anim.layoutX + ptrX * par,
      s.bowlY + anim.bowlY + float + ptrY * par * 0.6,
      s.bowlZ + anim.bowlZ
    );

    // wobble: damped oscillation, as if the bowl had just been set down
    const w = anim.wobble;
    let wob = 0;
    if (w > 0.0001) {
      const et = (1 - w) * s.wobbleDuration;
      wob = s.wobbleAmp * w * Math.exp(-s.wobbleDecay * et) * Math.sin(et * s.wobbleFreq * Math.PI * 2);
    }
    const ptrTilt = frozen ? 0 : s.pointerTilt;
    tilt.current.rotation.x = (s.bowlRotX + anim.bowlRotXOffset + anim.flowRotX + wob * 0.6 - ptrY * ptrTilt) * DEG;
    tilt.current.rotation.z = (s.bowlRotZ + wob) * DEG;

    const scrollSpin = anim.ringRotation * s.spinFromScroll;
    const idle = frozen ? 0 : t * s.idleSpin;
    spin.current.rotation.y = (s.bowlRotY + anim.bowlSpin + scrollSpin + idle + ptrX * ptrTilt) * DEG;

    // lean into the scroll: smooothy's speed decays on its own, so this settles
    const lean = Math.max(-1, Math.min(1, num(anim.ringVel, 0) / react)) * s.tiltFromSpeed;
    tilt.current.rotation.z += lean * DEG;

    /* ---- the three "state of matter" uniforms, shared by all three objects */
    // A single NaN here would push every vertex to infinity and the bowl would
    // simply vanish — cheap insurance beats a silent black frame.
    const scrollExp = num(s.explodeFromScroll, 0) * Math.min(1, Math.abs(num(anim.ringVel, 0)) / react);
    const explode = Math.max(0, num(s.explode, 0) + num(anim.explode, 0) + scrollExp);
    const build = Math.min(num(s.build, 1), num(anim.build, 1));
    for (const u of [material.uniforms, lineMat.uniforms, pointMat.uniforms]) {
      u.uExplode.value = explode;
      u.uBuild.value = build;
    }
    material.uniforms.uRes.value.set(state.size.width, state.size.height);
    lineMat.uniforms.uColor.value.set(s.wireColor);
    lineMat.uniforms.uOpacity.value = s.wireOpacity * anim.bowlScale *
      (s.bowlDisplay === 'assemble' ? 1 - Math.min(1, build * s.wireFadeOut) : 1);
    lineMat.uniforms.uBuildOn.value = s.bowlDisplay === 'assemble' ? 1 : 0;
    pointMat.uniforms.uColor.value.set(s.pointColor);
    pointMat.uniforms.uOpacity.value = s.pointOpacity * anim.bowlScale;
    pointMat.uniforms.uSize.value = s.pointSize * (state.viewport?.dpr || 1);
    pointMat.uniforms.uTime.value = frozen ? 0 : t;
    pointMat.uniforms.uJitter.value = s.pointJitter;

    if (shadowRef.current) {
      const sw = anim.bowlSize * s.shadowSize;
      shadowRef.current.visible = s.shadowOpacity > 0.001 && anim.bowlScale > 0.01 && explode < 1.2;
      shadowRef.current.scale.set(sw, sw * 0.3, 1);
      shadowRef.current.position.set(
        s.bowlX + anim.bowlX + anim.layoutX,
        s.bowlY + anim.bowlY - anim.bowlSize * 0.42 + s.shadowY,
        s.bowlZ - 1
      );
      shadowRef.current.material.opacity = s.shadowOpacity * anim.bowlScale * (1 - Math.min(1, explode));
    }
  });

  const solidOn = display !== 'wire' && display !== 'particles';
  const linesOn = showWire || display === 'wire' || display === 'assemble';
  const pointsOn = showPoints || display === 'particles';

  return (
    <>
      <group ref={root}>
        <group ref={tilt}>
          <group ref={spin}>
            {objects && solidOn && <primitive object={objects.mesh} />}
            {objects && linesOn && <primitive object={objects.lines} />}
            {objects && pointsOn && <primitive object={objects.points} />}
          </group>
        </group>
      </group>
      <mesh ref={shadowRef} renderOrder={-1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0} side={DoubleSide} />
      </mesh>
    </>
  );
}

/* --------------------------------------------------------------- wireframe */

function makeLineMaterial () {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new Color('#b9793f') },
      uOpacity: { value: 0.5 },
      uBuild: { value: 1 },
      uBuildOn: { value: 0 },
      ...shatterUniforms()
    },
    vertexShader: /* glsl */`
      varying float vR;
      ${SHATTER_DECL}
      void main () {
        vR = aRand;
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 p = shatter(position, n);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      varying float vR;
      uniform vec3 uColor; uniform float uOpacity, uBuild, uBuildOn;
      void main () {
        float a = uOpacity;
        if (uBuildOn > 0.5) a *= smoothstep(0.0, 0.25, uBuild + 0.25 - vR * 0.25);
        if (a <= 0.002) discard;
        gl_FragColor = vec4(uColor, a);
      }`
  });
}

/* --------------------------------------------------------------- particles */

function makePointMaterial () {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: new Color('#e0a877') },
      uOpacity: { value: 0.9 },
      uSize: { value: 2.4 },
      uTime: { value: 0 },
      uJitter: { value: 0 },
      uBuild: { value: 1 },
      ...shatterUniforms()
    },
    vertexShader: /* glsl */`
      varying float vR;
      uniform float uSize, uTime, uJitter, uBuild;
      ${SHATTER_DECL}
      void main () {
        vR = aRand;
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 p = shatter(position, n);
        float ph = aRand * 6.2831 + uTime * 0.7;
        p += vec3(sin(ph), cos(ph * 1.3), sin(ph * 0.7)) * uJitter * uObjW;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (300.0 / max(1.0, -mv.z)) * mix(0.4, 1.0, aRand);
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      varying float vR;
      uniform vec3 uColor; uniform float uOpacity, uBuild;
      void main () {
        vec2 d = gl_PointCoord - 0.5;
        float m = 1.0 - smoothstep(0.18, 0.5, length(d));
        float a = m * uOpacity * smoothstep(0.0, 0.3, uBuild + 0.3 - vR * 0.3);
        if (a <= 0.002) discard;
        gl_FragColor = vec4(uColor, a);
      }`
  });
}

function base64ToBuffer (uri) {
  const b64 = uri.slice(uri.indexOf(',') + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}
