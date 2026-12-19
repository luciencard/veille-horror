import * as THREE from 'three';

/**
 * Custom Single-Pass Cinematic Horror Post-Processing Pipeline.
 * Properly converts HDR Linear WebGLRenderTarget -> ACES Filmic Tone Mapping -> sRGB!
 * Features:
 * - True ACES Filmic highlight roll-off (molten golden Edison filament glow, zero clipping inversion)
 * - Proper Linear -> sRGB encoding so dark damp walls & shadows keep rich readable texture
 * - Dynamic chromatic aberration, subtle barrel distortion, analog 35mm film grain, terror pulse
 */

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uAberration;
  uniform float uTerror;
  uniform float uGamma;
  uniform float uGlitch;
  uniform float uRedPulse;
  uniform float uExposure;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  vec2 barrelDistort(vec2 uv, float k) {
    vec2 centered = uv - 0.5;
    float r2 = dot(centered, centered);
    return 0.5 + centered * (1.0 + k * r2);
  }

  // ACES Filmic Tone Mapping (Krzysztof Narkowicz approximation)
  vec3 acesFilm(vec3 x) {
    float a = 2.51;
    float b = 0.03;
    float c = 2.43;
    float d = 0.59;
    float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec2 uv = barrelDistort(vUv, 0.035 + uTerror * 0.055);

    // Subtle analog VHS tear during entity sightings / terror bursts
    if (uGlitch > 0.01) {
      float band = floor(uv.y * 85.0);
      float n = hash(vec2(band, floor(uTime * 28.0)));
      if (n > 1.0 - uGlitch * 0.34) {
        uv.x += (hash(vec2(band * 2.1, uTime)) - 0.5) * 0.055 * uGlitch;
      }
    }

    vec2 dir = uv - 0.5;
    float dist = length(dir);
    float ca = uAberration * (0.35 + dist * 1.45);

    vec3 linearCol;
    linearCol.r = texture2D(tDiffuse, uv + dir * ca).r;
    linearCol.g = texture2D(tDiffuse, uv).g;
    linearCol.b = texture2D(tDiffuse, uv - dir * ca).b;

    linearCol = max(linearCol, vec3(0.0)) * uExposure;

    // 1. Filmic HDR Tone Mapping (always safely mapped into [0, 1])
    vec3 col = acesFilm(linearCol);

    // 2. Proper Linear -> sRGB encoding + user brightness/gamma option
    col = pow(col, vec3(1.0 / (2.15 * max(0.6, uGamma))));

    // 3. Subtle horror contrast S-curve (now guaranteed on [0, 1] values!)
    col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);

    // 4. Subtle cold shadow / warm tungsten highlight split-tone
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 shadowTint = vec3(0.95, 0.98, 0.96);
    vec3 highTint = vec3(1.05, 0.98, 0.88);
    col *= mix(shadowTint, highTint, smoothstep(0.08, 0.72, lum));

    // 5. Peripheral heartbeat crimson tension pulse
    if (uRedPulse > 0.001) {
      float edge = smoothstep(0.32, 0.88, dist);
      col.r += edge * uRedPulse * 0.2;
      col.gb *= 1.0 - edge * uRedPulse * 0.3;
    }

    // 6. Subtle 35mm analog low-light grain
    float grain = (hash(vUv * 860.0 + fract(uTime * 19.7)) - 0.5);
    col += grain * (0.022 + (1.0 - lum) * 0.02 + uTerror * 0.028);

    // 7. Organic lens vignette
    float vig = smoothstep(1.02, 0.28 - uTerror * 0.1, dist);
    col *= mix(0.26, 1.0, vig);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export class HorrorPostProcessor {
  constructor(renderer) {
    this.renderer = renderer;
    const size = new THREE.Vector2();
    renderer.getSize(size);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.target = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(size.x * dpr)),
      Math.max(1, Math.floor(size.y * dpr)),
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.HalfFloatType,
      }
    );

    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.uniforms = {
      tDiffuse: { value: this.target.texture },
      uTime: { value: 0 },
      uAberration: { value: 0.002 },
      uTerror: { value: 0 },
      uGamma: { value: 1.0 },
      uGlitch: { value: 0 },
      uRedPulse: { value: 0 },
      uExposure: { value: 1.15 },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.quadScene.add(this.quad);
  }

  resize(width, height, dpr) {
    this.target.setSize(
      Math.max(1, Math.floor(width * dpr)),
      Math.max(1, Math.floor(height * dpr))
    );
  }

  render(scene, camera, params = {}) {
    this.uniforms.uTime.value = params.time ?? 0;
    this.uniforms.uAberration.value = params.aberration ?? 0.002;
    this.uniforms.uTerror.value = params.terror ?? 0;
    this.uniforms.uGamma.value = params.gamma ?? 1.0;
    this.uniforms.uGlitch.value = params.glitch ?? 0;
    this.uniforms.uRedPulse.value = params.redPulse ?? 0;
    this.uniforms.uExposure.value = params.exposure ?? 1.15;

    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCamera);
  }
}
