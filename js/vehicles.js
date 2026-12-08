import * as THREE from "three";

export function createCar(color = 0x416b91) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.32, roughness: 0.38 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x20272b, roughness: 0.72 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x294653, metalness: 0.18, roughness: 0.18,
    transparent: true, opacity: 0.92
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.95 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0x9ba5a8, metalness: 0.78, roughness: 0.28 });
  const headlamp = new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0x887044 });
  const tailLamp = new THREE.MeshStandardMaterial({ color: 0xc52c25, emissive: 0x5b0805 });
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x111719, metalness: 0.25 });

  function part(geometry, material, position, castShadow = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    car.add(mesh);
    return mesh;
  }

  // Main body, bonnet and boot give the silhouette more shape than one box.
  part(new THREE.BoxGeometry(2.02, 0.58, 4.15), paint, [0, 0.76, 0]);
  part(new THREE.BoxGeometry(1.94, 0.18, 1.12), paint, [0, 1.08, 1.38]);
  part(new THREE.BoxGeometry(1.92, 0.16, 0.78), paint, [0, 1.04, -1.62]);
  part(new THREE.BoxGeometry(2.06, 0.18, 0.16), trim, [0, 0.55, 2.08]);
  part(new THREE.BoxGeometry(2.06, 0.18, 0.16), trim, [0, 0.55, -2.08]);

  // Cabin and distinct front/rear glass panels.
  part(new THREE.BoxGeometry(1.68, 0.66, 2.02), paint, [0, 1.34, -0.12]);
  part(new THREE.BoxGeometry(1.53, 0.48, 0.055), glass, [0, 1.39, 0.91]);
  part(new THREE.BoxGeometry(1.53, 0.46, 0.055), glass, [0, 1.39, -1.14]);
  for (const x of [-0.84, 0.84]) {
    part(new THREE.BoxGeometry(0.055, 0.47, 1.72), glass, [x, 1.38, -0.12]);
    part(new THREE.BoxGeometry(0.09, 0.72, 0.09), trim, [x, 1.34, 0.82]);
    part(new THREE.BoxGeometry(0.09, 0.72, 0.09), trim, [x, 1.34, -1.03]);
    part(new THREE.BoxGeometry(0.22, 0.12, 0.2), paint, [x * 1.12, 1.27, 0.73]);
  }
  part(new THREE.BoxGeometry(0.12, 0.1, 0.32), trim, [-0.72, 1.23, 1.04]);
  part(new THREE.BoxGeometry(0.12, 0.1, 0.32), trim, [0.72, 1.23, 1.04]);

  // Front is local -Z; the player starts facing that direction.
  part(new THREE.BoxGeometry(0.82, 0.22, 0.045), grilleMat, [0, 0.77, 2.105]);
  for (const x of [-0.7, 0.7]) {
    part(new THREE.BoxGeometry(0.42, 0.2, 0.09), headlamp, [x, 0.88, 2.1]);
    part(new THREE.BoxGeometry(0.36, 0.18, 0.08), tailLamp, [x, 0.85, -2.1]);
  }

  const wheels = [];
  for (const x of [-1.04, 1.04]) {
    for (const z of [-1.38, 1.38]) {
      const wheel = new THREE.Group();
      wheel.position.set(x, 0.43, z);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.25, 20), rubber);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wheel.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.265, 16), alloy);
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.275, 12), trim);
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);
      car.add(wheel);
      wheels.push(wheel);
    }
  }

  car.userData.wheels = wheels;
  return car;
}
