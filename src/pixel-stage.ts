import {
  Color, DepthTexture, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, Scene,
  ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type WebGLRenderer,
} from 'three';
import { events, type EventId } from './events';
import type { RoundLook } from './round';

export function createPixelStage(renderer: WebGLRenderer) {
  const target = new WebGLRenderTarget(2, 2, {
    minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: new DepthTexture(2, 2),
  });
  const screen = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  camera.position.z = 1;
  const geometry = new PlaneGeometry(2, 2);
  const uniforms = {
    sceneColor: { value: target.texture },
    sceneDepth: { value: target.depthTexture },
    bufferSize: { value: new Vector2(2, 2) },
    leftTint: { value: new Color() }, rightTint: { value: new Color() },
    eventStrength: { value: new Vector2() }, darkness: { value: 0 }, flash: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 pixelUv;
      void main() {
        pixelUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D sceneColor;
      uniform sampler2D sceneDepth;
      uniform vec2 bufferSize;
      uniform vec3 leftTint;
      uniform vec3 rightTint;
      uniform vec2 eventStrength;
      uniform float darkness;
      uniform float flash;
      varying vec2 pixelUv;

      float grid2(vec2 p) { return mod(p.x + p.y, 2.0) * 2.0 + p.y; }

      float bayer(vec2 p) {
        return (4.0 * grid2(mod(p, 2.0)) + grid2(mod(floor(p / 2.0), 2.0)) + 0.5) / 16.0;
      }

      vec3 toDisplay(vec3 color) {
        color = max(vec3(0.0), color);
        return mix(color * 12.92, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), color));
      }

      float glow(vec2 uv, vec2 anchor) {
        return 1.0 - smoothstep(0.06, 0.76, length((uv - anchor) * vec2(1.12, 1.30)));
      }

      float band(float value, float threshold) {
        return floor(value * 12.0 + threshold * 0.85) / 12.0;
      }

      void main() {
        vec2 uv = pixelUv;
        vec2 texel = 1.0 / bufferSize;
        float threshold = bayer(floor(gl_FragCoord.xy));
        vec4 painted = texture2D(sceneColor, uv);
        float depth = texture2D(sceneDepth, uv).r;

        vec3 sky = vec3(0.069, 0.063, 0.091);
        sky += band(glow(uv, vec2(0.53, 0.50)), threshold) * vec3(0.014, 0.017, 0.036);
        float leftGlow = glow(uv, vec2(0.28, 0.55));
        float rightGlow = glow(uv, vec2(0.72, 0.55));
        sky += band(leftGlow, threshold) * vec3(0.009, 0.014, 0.027);
        sky += band(rightGlow, threshold) * vec3(0.020, 0.009, 0.012);
        sky += toDisplay(leftTint) * band(leftGlow * eventStrength.x, threshold) * 0.30;
        sky += toDisplay(rightTint) * band(rightGlow * eventStrength.y, threshold) * 0.30;
        sky *= 1.0 - darkness * (0.21 + 0.43 * smoothstep(0.13, 0.66, length(uv - vec2(0.5, 0.52))));

        float edgeDepth = max(max(texture2D(sceneDepth, uv + vec2(texel.x, 0)).r,
                                  texture2D(sceneDepth, uv - vec2(texel.x, 0)).r),
                              max(texture2D(sceneDepth, uv + vec2(0, texel.y)).r,
                                  texture2D(sceneDepth, uv - vec2(0, texel.y)).r));
        float edge = step(0.021, edgeDepth - depth) * step(depth, 0.97);
        float softAlpha = max(painted.a, 0.001);
        vec3 solid = toDisplay(painted.rgb / softAlpha);
        float luminance = dot(solid, vec3(0.2126, 0.7152, 0.0722));
        solid += (1.0 - luminance) * vec3(0.02, -0.014, 0.022);
        solid += luminance * vec3(0.022, 0.005, -0.009);
        solid = floor(clamp(solid, 0.0, 1.0) * 29.0 + mix(0.5, threshold, 0.56)) / 29.0;
        solid = mix(solid, solid * 0.66 + vec3(0.027, 0.016, 0.041), edge * 0.70);

        float coverage = painted.a < 0.985 && depth > 0.999 ? mix(painted.a, step(threshold, painted.a), 0.68) : painted.a;
        vec3 result = mix(sky, solid, coverage);
        gl_FragColor = vec4(mix(result, vec3(0.91, 0.88, 0.94), flash), 1.0);
      }
    `,
  });
  screen.add(new Mesh(geometry, material));
  let left: EventId | null = null;
  let right: EventId | null = null;

  return {
    resize(width: number, height: number, limited: boolean) {
      const scale = Math.max(2, Math.min(6, Math.round(Math.min(width, height) / 270)));
      const density = limited ? .74 : 1;
      const columns = Math.max(2, Math.round(width * density / scale));
      const rows = Math.max(2, Math.round(height * density / scale));
      target.setSize(columns, rows);
      renderer.setSize(columns, rows, false);
      uniforms.bufferSize.value.set(columns, rows);
    },
    draw(world: Scene, view: Camera, look: RoundLook | undefined, reduced: boolean, impact: number) {
      const leftWeather = look?.weather[0];
      const rightWeather = look?.weather[1];
      if (leftWeather?.id && leftWeather.id !== left) {
        left = leftWeather.id;
        uniforms.leftTint.value.set(events[left].color);
      }
      if (rightWeather?.id && rightWeather.id !== right) {
        right = rightWeather.id;
        uniforms.rightTint.value.set(events[right].color);
      }
      const strength = reduced ? .65 : 1;
      uniforms.eventStrength.value.set((leftWeather?.strength ?? 0) * strength, (rightWeather?.strength ?? 0) * strength);
      uniforms.darkness.value = (look?.darkness ?? 0) * strength;
      uniforms.flash.value = reduced ? 0 : impact * .12;
      renderer.setRenderTarget(target);
      renderer.render(world, view);
      renderer.setRenderTarget(null);
      renderer.render(screen, camera);
    },
    dispose() {
      target.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
