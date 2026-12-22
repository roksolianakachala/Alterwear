import { Box3, Group, Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Outfit } from './outfit';

const HEIGHT = 1.82;
const MAX_WIDTH = 1.5;

/** Читає GLB і ставить модель на подіум: зріст як у манекена, ноги на підлозі. */
export async function readModel(content: ArrayBuffer): Promise<Group> {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(content, '');
  const box = new Box3().setFromObject(scene, true);
  const size = box.getSize(new Vector3());
  if (box.isEmpty() || size.y === 0) throw new Error('У моделі немає жодної поверхні');
  const scale = Math.min(HEIGHT / size.y, MAX_WIDTH / Math.max(size.x, size.z));
  const center = box.getCenter(new Vector3());
  const model = new Group();
  scene.position.sub(new Vector3(center.x, box.min.y, center.z));
  model.scale.setScalar(scale);
  model.add(scene);
  model.traverse((item) => {
    if (!(item instanceof Mesh)) return;
    item.castShadow = true;
    item.receiveShadow = true;
  });
  return model;
}

export async function loadUploadedModel(url: string): Promise<() => Outfit<Record<string, string>>> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Модель не завантажилась');
  const model = await readModel(await response.arrayBuffer());
  return () => ({ fabrics: [], wearer: new Group().add(model), paint: () => {} });
}
