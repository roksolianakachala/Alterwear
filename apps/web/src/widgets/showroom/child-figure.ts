import { Mesh, MeshDepthMaterial, Points, type Material, type Object3D } from 'three';

/** Наскільки дитина на сцені нижча за дорослий манекен. */
export const CHILD_HEIGHT = 0.8;

/**
 * Дитячі пропорції: коротші ноги й тулуб, вужчі плечі та більша голова. Крій лишається тим самим,
 * а фігуру змінює відеокарта вже після тканини, тому всі речі сидять так само, як на дорослому.
 * Від'ємна висота це відбиття в підлозі.
 */
const SHAPE = /* glsl */ `
vec3 childShape(vec3 at) {
  float y = abs(at.y);
  float tall = min(y, 1.465) * 0.78 + clamp(y - 1.465, 0.0, 0.125) * 0.25 + max(y - 1.59, 0.0) * 1.06;
  float head = smoothstep(1.5, 1.63, y) * (1.0 - smoothstep(0.26, 0.42, length(at.xz)));
  return vec3(at.x, sign(at.y) * tall, at.z) * vec3(mix(0.85, 1.24, head), 1.0, mix(0.87, 1.18, head));
}
`;

function reshape(material: Material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SHAPE}`)
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = modelMatrix * vec4(transformed, 1.0);
        mvPosition.xyz = childShape(mvPosition.xyz);
        mvPosition = viewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined( USE_SHADOWMAP ) || defined( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
          worldPosition.xyz = childShape(worldPosition.xyz);
        #endif`,
      );
  };
  material.customProgramCacheKey = () => 'child';
}

/** Перетворює все вбрання разом із манекеном і тінню на дитяче. */
export function shapeAsChild(...roots: Object3D[]) {
  const shadow = new MeshDepthMaterial();
  reshape(shadow);
  const done = new Set<Material>();
  for (const root of roots) {
    root.traverse((item) => {
      if (!(item instanceof Mesh || item instanceof Points)) return;
      item.frustumCulled = false;
      item.customDepthMaterial = shadow;
      for (const material of [item.material].flat() as Material[]) {
        if (!done.has(material)) reshape(material);
        done.add(material);
      }
    });
  }
}
