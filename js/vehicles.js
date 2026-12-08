import * as THREE from "three";

export function createCar(color = 0x416b91) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.55 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x263b49, metalness: 0.2, roughness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.62, 4.1), paint);
  body.position.y = 0.75;
  body.castShadow = true;
  car.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.68, 2.0), glass);
  cabin.position.set(0, 1.36, -0.15);
  cabin.castShadow = true;
  car.add(cabin);
  for (const x of [-1.04, 1.04]) {
    for (const z of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.24, 12), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.42, z);
      wheel.castShadow = true;
      car.add(wheel);
    }
  }
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0x66552b });
  for (const x of [-0.68, 0.68]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), lampMat);
    lamp.position.set(x, 0.82, 2.06);
    car.add(lamp);
  }
  car.userData.wheels = car.children.filter(child => child.geometry?.type === "CylinderGeometry");
  return car;
}