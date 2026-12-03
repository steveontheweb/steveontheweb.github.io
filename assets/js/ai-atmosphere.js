// Procedural contour studies. No textures, post-processing, or per-frame allocation.
export function createAtmosphere(THREE, mode = 'heat', pointer) {
  const uniforms = {
    elapsed: { value: 0 },
    cursor: { value: new THREE.Vector2() },
    fracture: { value: mode === 'fracture' ? 1 : 0 },
    steel: { value: new THREE.Color('#648ba9') },
    cold: { value: new THREE.Color('#a3c6d7') },
    ember: { value: new THREE.Color('#e64b48') },
    hot: { value: new THREE.Color('#edac85') },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 sampleUV;
      void main() {
        sampleUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 sampleUV;
      uniform float elapsed;
      uniform float fracture;
      uniform vec2 cursor;
      uniform vec3 steel;
      uniform vec3 cold;
      uniform vec3 ember;
      uniform vec3 hot;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                   mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float value = 0.0;
        float weight = 0.5;
        mat2 rotation = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          value += weight * noise(p);
          p = rotation * p * 2.03 + 7.3;
          weight *= 0.5;
        }
        return value;
      }
      float contour(float field, float density) {
        float wave = abs(sin(field * density));
        float width = max(fwidth(field * density), 0.012);
        return 1.0 - smoothstep(width * 0.45, width * 1.35, wave);
      }
      void main() {
        vec2 p = (sampleUV - 0.5) * vec2(1.76, 1.0);
        p += cursor * 0.012;
        float t = elapsed * 0.035;
        float n = fbm(p * 3.1 + vec2(t * 0.28, -t * 0.22));
        vec2 warp = p + vec2(n * 0.28, sin(p.x * 3.0 - t) * 0.08);
        float field = fbm(warp * 4.5 + vec2(-t * 0.13, t * 0.17));
        // Folds of a high-dimensional field, rather than a literal node diagram.
        float strata = field * 0.72 + p.y * 0.67 - p.x * 0.25;
        float fine = contour(strata, 135.0);
        float broad = contour(strata, 34.0);
        float seam = p.x - 0.18 - sin(p.y * 5.1 + t * 0.24) * 0.13 - (n - 0.45) * 0.4;
        float heat = exp(-abs(seam) * 8.5);
        float core = exp(-abs(seam) * 48.0);
        float envelope = exp(-dot(p * vec2(0.92, 1.7), p * vec2(0.92, 1.7)) * 2.4);
        float texture = 0.74 + noise(p * 440.0) * 0.26;
        float shading = smoothstep(0.2, 0.75, field);
        vec3 ink = mix(steel * 0.055, steel * 0.13, shading);
        vec3 lineColor = mix(steel, ember, heat * 0.92);
        vec3 color = ink + lineColor * (fine * 0.48 + broad * 0.14);
        color += ember * heat * 0.065 + hot * core * broad * 0.37;
        // Occasional isolated activations embedded in the material.
        vec2 cell = floor(p * vec2(125.0, 75.0));
        float activation = step(0.976, hash(cell));
        vec2 local = fract(p * vec2(125.0, 75.0)) - 0.5;
        float speck = exp(-dot(local, local) * 100.0) * activation;
        color += mix(cold, ember, heat) * speck * 0.18;

        if (fracture > 0.5) {
          // A precise computational lattice is sheared by a bright irregular fault.
          float fault = p.x - 0.08 - (field - 0.45) * 0.9;
          vec2 gridUV = vec2(p.x + smoothstep(-0.035, 0.035, fault) * 0.055, p.y);
          vec2 lines = abs(sin(gridUV * vec2(88.0, 61.0)));
          vec2 aa = fwidth(gridUV * vec2(88.0, 61.0));
          vec2 lattice = 1.0 - smoothstep(aa * 0.4, aa * 1.3, lines);
          float faultGlow = exp(-abs(fault) * 21.0);
          float crack = exp(-abs(fault) * 160.0);
          color = steel * (max(lattice.x, lattice.y) * 0.16);
          color += ember * faultGlow * 0.22 + hot * crack * 0.55;
          color += ember * speck * faultGlow * 0.4;
        }
        color *= texture;
        // The plane can end inside a wide viewport. Fade its actual edges too,
        // rather than relying on the outer canvas mask to hide the rectangle.
        vec2 edgeDistance = min(sampleUV, 1.0 - sampleUV);
        float edgeFade = smoothstep(0.0, 0.12, edgeDistance.x)
                       * smoothstep(0.0, 0.14, edgeDistance.y);
        gl_FragColor = vec4(color, envelope * edgeFade * 0.95);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.7, 3.5), material);
  return {
    object: mesh,
    update(time) {
      uniforms.elapsed.value = time * 0.001;
      if (pointer) uniforms.cursor.value.lerp(pointer, 0.025);
    },
  };
}
