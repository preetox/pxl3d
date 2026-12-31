export const PARTICLE_VERTEX_SHADER = /* glsl */ `
precision highp float;

attribute vec3 aColor;
attribute vec3 aTargetPos;
attribute vec3 aTargetColor;
attribute float aAlpha;
attribute float aDepth;
attribute float aSeed;
attribute float aSize;
attribute vec3 aOffset;

uniform float uTime;
uniform float uPixelRatio;
uniform float uBaseSize;
uniform float uSizeRandomness;
uniform float uColorRandomness;
uniform float uOpacity;
uniform float uBrightness;
uniform float uContrast;
uniform float uSaturation;
uniform float uGlow;
uniform float uDepthFade;
uniform float uMorphProgress;

// Appearance modes
uniform int uColorMode;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;

// Effects summary
uniform float uExplosion;
uniform float uAssembly;
uniform float uWave;
uniform float uWaveSpeed;
uniform float uRipple;
uniform float uVortex;
uniform float uSpiral;
uniform float uTurbulence;
uniform float uNoise;
uniform float uMagnetic;
uniform float uGravity;
uniform float uFloat;
uniform float uScatter;
uniform float uPulse;
uniform float uDissolve;
uniform float uColorShift;
uniform float uDepthDisplacement;
uniform float uTrails;
uniform float uOrbit;

// Audio modulation
uniform float uAudioBass;
uniform float uAudioMid;
uniform float uAudioTreble;

// GPU adaptive cursor interaction fallback (active for high particle counts > 65k)
uniform vec3 uPointerWorld;
uniform float uPointerActive;
uniform int uInteractionMode;
uniform float uInteractionStrength;
uniform float uInteractionRadius;

varying vec3 vColor;
varying float vAlpha;
varying float vDepth;
varying float vSeed;
varying float vGlow;

vec3 hueShift(vec3 col, float angle) {
  const vec3 k = vec3(0.57735, 0.57735, 0.57735);
  float cosA = cos(angle);
  return col * cosA + cross(k, col) * sin(angle) + k * dot(k, col) * (1.0 - cosA);
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

vec3 heatmap(float t) {
  float x = clamp(t, 0.0, 1.0);
  return vec3(
    smoothstep(0.0, 0.55, x),
    smoothstep(0.2, 0.75, x) - 0.35 * smoothstep(0.8, 1.0, x),
    1.0 - smoothstep(0.15, 0.7, x)
  );
}

void main() {
  // Morph between primary and target formation
  vec3 pos = mix(position, aTargetPos, clamp(uMorphProgress, 0.0, 1.0));
  vec3 baseCol = mix(aColor, aTargetColor, clamp(uMorphProgress, 0.0, 1.0));

  // Add interactive physics offset
  pos += aOffset;

  // Smooth, organic GPU cursor interaction (no hollow bald circle)
  if (uPointerActive > 0.002 && uInteractionMode > 0 && uInteractionRadius > 0.01) {
    vec3 pd = pos - uPointerWorld;
    float pDist = length(pd) + 0.0001;
    if (pDist < uInteractionRadius) {
      float u = pDist / uInteractionRadius;
      float norm = 1.0 - u;
      float eased = norm * norm * (3.0 - 2.0 * norm);
      // Per-particle organic variation so dots never flee in a rigid hollow ring
      float vary = 0.35 + 0.9 * aSeed;
      float fall = eased * uPointerActive * uInteractionStrength * vary;
      vec3 pDir = pd / pDist;
      if (uInteractionMode == 1) {
        // attract / magnetic
        pos -= pDir * fall * 0.28;
      } else if (uInteractionMode == 2) {
        // repel: soft off-center ripple + tiny swirl + 3D Z-lift (keeps image full)
        float bell = smoothstep(0.0, 0.35, u) * norm * norm * 2.2;
        float repelAmt = bell * uPointerActive * uInteractionStrength * vary * 0.28;
        vec2 tangent = vec2(-pDir.y, pDir.x);
        float twist = (aSeed - 0.5) * 0.85;
        pos.xy += (pDir.xy + tangent * twist) * repelAmt;
        pos.z += sin(aSeed * 6.28318 + uTime * 2.0) * repelAmt * 0.75 + eased * uPointerActive * 0.14;
      } else if (uInteractionMode == 3) {
        // vortex
        float va = fall * 0.85;
        float cv = cos(va);
        float sv = sin(va);
        vec2 rel = pos.xy - uPointerWorld.xy;
        pos.xy = uPointerWorld.xy + mat2(cv, -sv, sv, cv) * rel;
      } else if (uInteractionMode == 4) {
        // wave
        pos.z += sin(pDist * 6.0 - uTime * 7.0) * fall * 0.55;
      }
    }
  }

  float t = uTime;
  float s = aSeed;
  float r = length(pos.xy) + 0.0001;
  float dist3 = length(pos) + 0.0001;
  vec3 dir3 = pos / dist3;

  // Explosion & Assembly
  if (abs(uExplosion) > 0.001) {
    vec3 randDir = normalize(vec3(
      sin(s * 91.7),
      cos(s * 57.3),
      sin(s * 133.1)
    ));
    pos += mix(dir3, randDir, 0.55) * uExplosion * (1.0 + s * 1.4);
  }
  if (abs(uAssembly) > 0.001) {
    pos = mix(pos, pos * (1.0 - clamp(uAssembly * 0.5, -1.0, 0.95)), 0.8);
  }

  // Wave & Ripple
  if (abs(uWave) > 0.001 || uAudioMid > 0.001) {
    float waveAmt = uWave + uAudioMid * 0.45;
    pos.z += sin(pos.x * 2.2 + t * uWaveSpeed * 1.6) * cos(pos.y * 1.8 + t * uWaveSpeed) * waveAmt * 0.6;
  }
  if (abs(uRipple) > 0.001) {
    pos.z += sin(r * 6.0 - t * 3.0) * uRipple * 0.35;
  }

  // Vortex & Spiral
  if (abs(uVortex) > 0.001) {
    float angle = uVortex * 0.9 / (r + 0.35) * sin(t * 0.7 + s * 3.14);
    float ca = cos(angle);
    float sa = sin(angle);
    pos.xy = mat2(ca, -sa, sa, ca) * pos.xy;
  }
  if (abs(uSpiral) > 0.001) {
    float angle = r * uSpiral * 1.3;
    float ca = cos(angle);
    float sa = sin(angle);
    pos.xy = mat2(ca, -sa, sa, ca) * pos.xy;
    pos.z += sin(angle) * uSpiral * 0.3;
  }

  // Turbulence & Noise
  if (abs(uTurbulence) > 0.001) {
    pos.x += sin(pos.y * 2.5 + t * 1.4 + s * 6.28) * uTurbulence * 0.25;
    pos.y += cos(pos.z * 2.5 + t * 1.2 + s * 4.13) * uTurbulence * 0.25;
    pos.z += sin(pos.x * 2.5 + t * 1.3 + s * 9.42) * uTurbulence * 0.25;
  }
  if (abs(uNoise) > 0.001) {
    pos += vec3(
      sin(t * 0.9 + s * 41.2),
      cos(t * 0.8 + s * 29.7),
      sin(t * 1.1 + s * 67.3)
    ) * uNoise * 0.35;
  }

  // Magnetic dipole swirl
  if (abs(uMagnetic) > 0.001) {
    float pull = sin(t * 1.1 + dist3 * 2.2) * uMagnetic * 0.3;
    pos += dir3 * pull * (0.4 + 0.6 * sin(s * 12.56));
  }

  // Gravity & Float
  if (abs(uGravity) > 0.001) {
    float fall = mod(t * 0.65 * abs(uGravity) + s * 4.0, 4.0) - 2.0;
    pos.y += (uGravity >= 0.0 ? -fall : fall) * 0.85;
  }
  if (abs(uFloat) > 0.001) {
    pos.y += sin(t * 1.2 + s * 6.28318) * uFloat * 0.35;
    pos.x += cos(t * 0.85 + s * 4.71) * uFloat * 0.12;
  }

  // Scatter & Orbit
  if (abs(uScatter) > 0.001) {
    pos += vec3(
      fract(sin(s * 12.9898) * 43758.5453) - 0.5,
      fract(sin(s * 78.233) * 23421.631) - 0.5,
      fract(sin(s * 39.425) * 19283.173) - 0.5
    ) * uScatter * 2.8;
  }
  if (abs(uOrbit) > 0.001) {
    float oa = t * 1.2 + s * 6.28318;
    pos.x += cos(oa) * uOrbit * 0.25;
    pos.z += sin(oa) * uOrbit * 0.25;
  }

  // Depth displacement
  if (abs(uDepthDisplacement) > 0.001) {
    pos.z += (aDepth - 0.5) * uDepthDisplacement * (1.0 + 0.5 * sin(t + r * 2.0));
  }

  // Dissolve lift & fade
  float dissolveFade = 1.0;
  if (uDissolve > 0.001) {
    float threshold = clamp(uDissolve * 0.85, 0.0, 1.0);
    float dProg = smoothstep(threshold * 0.3, threshold + 0.2, 1.0 - s);
    float waveLift = max(0.0, uDissolve - s * 0.85);
    pos.y += waveLift * 1.6;
    pos.x += sin(s * 24.0 + t) * waveLift * 0.4;
    dissolveFade = mix(1.0, 0.08, 1.0 - dProg);
  }

  // Color mode mapping
  float lum = dot(baseCol, vec3(0.2126, 0.7152, 0.0722));
  vec3 col = baseCol;
  if (uColorMode == 1) {
    // monochrome tinted with primary
    col = uPrimaryColor * (0.25 + lum * 0.95);
  } else if (uColorMode == 2) {
    // grayscale
    col = vec3(lum);
  } else if (uColorMode == 3) {
    // single
    col = uPrimaryColor;
  } else if (uColorMode == 4) {
    // dual
    col = mix(uSecondaryColor, uPrimaryColor, clamp(lum * 0.7 + aDepth * 0.3, 0.0, 1.0));
  } else if (uColorMode == 5) {
    // rainbow
    col = hsv2rgb(vec3(fract(aDepth * 0.7 + s * 0.3 + t * 0.08), 0.78, 0.95));
  } else if (uColorMode == 6) {
    // heatmap
    col = heatmap(aDepth * 0.55 + lum * 0.45);
  } else if (uColorMode == 7) {
    // depth
    col = mix(uSecondaryColor, uPrimaryColor, clamp(aDepth, 0.0, 1.0));
  }

  if (abs(uColorShift) > 0.001) {
    col = hueShift(col, t * 0.9 * uColorShift + s * 0.5);
  }

  // Color randomness, brightness, contrast, saturation
  if (uColorRandomness > 0.001) {
    col = hueShift(col, (s - 0.5) * uColorRandomness * 2.5);
  }
  float gray = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(gray), col, uSaturation);
  col = (col - 0.5) * uContrast + 0.5;
  col *= (uBrightness + uAudioTreble * 0.55);
  col = max(vec3(0.0), col);

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float pulseScale = 1.0 + sin(t * 2.4 + s * 6.28318) * uPulse * 0.45 + uAudioBass * 0.75;
  float trailBoost = 1.0 + uTrails * 0.6;
  float randSize = mix(1.0, aSize, uSizeRandomness);
  float dist = max(0.5, -mvPosition.z);

  gl_PointSize = clamp(uBaseSize * randSize * pulseScale * trailBoost * uPixelRatio * (7.2 / dist), 1.0, 96.0);

  // Depth fade
  float dFade = 1.0 - clamp((dist - 4.0) * 0.08 * uDepthFade, 0.0, 0.85);

  vColor = col;
  vAlpha = aAlpha * uOpacity * dissolveFade * dFade;
  vDepth = aDepth;
  vSeed = s;
  vGlow = uGlow;
}
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform int uShape;

varying vec3 vColor;
varying float vAlpha;
varying float vDepth;
varying float vSeed;
varying float vGlow;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float dist = length(uv);
  float mask = 1.0;

  if (uShape == 0) {
    // circle
    mask = 1.0 - smoothstep(0.42, 0.5, dist);
  } else if (uShape == 1) {
    // square
    mask = step(max(abs(uv.x), abs(uv.y)), 0.46);
  } else if (uShape == 2) {
    // soft-circle (fuller bright core so photos stay crisp and visible)
    mask = 1.0 - smoothstep(0.18, 0.5, dist);
  } else if (uShape == 3) {
    // pixel
    float edge = max(abs(uv.x), abs(uv.y));
    mask = 1.0 - smoothstep(0.44, 0.49, edge);
  } else if (uShape == 4) {
    // cross
    float bar = min(abs(uv.x), abs(uv.y));
    float bound = max(abs(uv.x), abs(uv.y));
    mask = (1.0 - smoothstep(0.08, 0.14, bar)) * (1.0 - smoothstep(0.42, 0.5, bound));
  } else if (uShape == 5) {
    // diamond
    float manhattan = abs(uv.x) + abs(uv.y);
    mask = 1.0 - smoothstep(0.38, 0.49, manhattan);
  } else if (uShape == 6) {
    // ring
    float ringDist = abs(dist - 0.34);
    mask = 1.0 - smoothstep(0.06, 0.12, ringDist);
  }

  if (mask < 0.02) discard;

  float coreGlow = exp(-dist * dist * 10.0) * vGlow * 0.85;
  vec3 finalColor = vColor + vColor * coreGlow;
  float alpha = mask * vAlpha;
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(finalColor, alpha);
}
`;

export const SHAPE_INDEX_MAP: Record<string, number> = {
  circle: 0,
  square: 1,
  "soft-circle": 2,
  pixel: 3,
  cross: 4,
  diamond: 5,
  ring: 6,
};

export const COLOR_MODE_INDEX_MAP: Record<string, number> = {
  original: 0,
  monochrome: 1,
  grayscale: 2,
  single: 3,
  dual: 4,
  rainbow: 5,
  heatmap: 6,
  depth: 7,
};
