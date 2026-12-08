import * as THREE from "three";

export function createCar(color = 0x416b91) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.28, roughness: 0.34 });
  const darkPaint = new THREE.MeshStandardMaterial({ color: 0x26323a, metalness: 0.2, roughness: 0.45 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x171c20, roughness: 0.72 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x263f4c, metalness: 0.15, roughness: 0.16,
    transparent: true, opacity: 0.82
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.96 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0xb8c1c4, metalness: 0.82, roughness: 0.24 });
  const headlamp = new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0x66502b });
  const tailLamp = new THREE.MeshStandardMaterial({ color: 0xc52c25, emissive: 0x620b07 });
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x101719, metalness: 0.25 });

  function part(geometry, material, position, rotation = [0, 0, 0]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    car.add(mesh);
    return mesh;
  }

  // Lower body, raised bonnet and separate boot.
  part(new THREE.BoxGeometry(2.02, 0.52, 4.25), paint, [0, 0.72, 0]);
  part(new THREE.BoxGeometry(1.94, 0.16, 1.12), paint, [0, 1.02, 1.42]);
  part(new THREE.BoxGeometry(1.92, 0.15, 0.82), paint, [0, 1.00, -1.62]);
  part(new THREE.BoxGeometry(2.08, 0.2, 0.16), darkPaint, [0, 0.52, 2.13]);
  part(new THREE.BoxGeometry(2.08, 0.2, 0.16), darkPaint, [0, 0.52, -2.13]);

  // A narrower cabin with visibly sloped front and rear glass.
  part(new THREE.BoxGeometry(1.68, 0.62, 1.92), paint, [0, 1.30, -0.12]);
  part(new THREE.BoxGeometry(1.48, 0.48, 0.075), glass, [0, 1.36, 0.91], [-0.38, 0, 0]);
  part(new THREE.BoxGeometry(1.48, 0.46, 0.075), glass, [0, 1.35, -1.13], [0.38, 0, 0]);

  // Side windows split into front and rear panes, with visible pillars.
  for (const side of [-1, 1]) {
    const x = side * 0.855;
    part(new THREE.BoxGeometry(0.055, 0.38, 0.78), glass, [x, 1.39, 0.38]);
    part(new THREE.BoxGeometry(0.055, 0.38, 0.68), glass, [x, 1.39, -0.53]);
    part(new THREE.BoxGeometry(0.09, 0.68, 0.09), trim, [side * 0.84, 1.30, 0.82]);
    part(new THREE.BoxGeometry(0.09, 0.68, 0.09), trim, [side * 0.84, 1.30, -1.02]);

    // Door seam, handle, side skirt and mirror.
    part(new THREE.BoxGeometry(0.025, 0.42, 1.35), darkPaint, [side * 1.015, 0.78, -0.05]);
    part(new THREE.BoxGeometry(0.035, 0.055, 0.22), alloy, [side * 1.035, 1.00, 0.12]);
    part(new THREE.BoxGeometry(0.12, 0.12, 0.32), trim, [side * 1.08, 0.57, -0.05]);
    part(new THREE.BoxGeometry(0.22, 0.13, 0.2), paint, [side * 0.98, 1.24, 0.78]);
  }

  // Front is local +Z; the player starts facing local +Z in world space.
  part(new THREE.BoxGeometry(0.78, 0.22, 0.045), grilleMat, [0, 0.75, 2.145]);
  part(new THREE.BoxGeometry(0.12, 0.20, 0.05), alloy, [0, 0.75, 2.18]);
  for (const x of [-0.72, 0.72]) {
    part(new THREE.BoxGeometry(0.40, 0.19, 0.08), headlamp, [x, 0.88, 2.13]);
    part(new THREE.BoxGeometry(0.38, 0.18, 0.08), tailLamp, [x, 0.84, -2.13]);
    part(new THREE.BoxGeometry(0.34, 0.10, 0.045), trim, [x, 0.61, 2.14]);
  }

  // Wheels: rubber tyres, metallic rims, hubs and small lug details.
  const wheels = [];
  for (const x of [-1.04, 1.04]) {
    for (const z of [-1.38, 1.38]) {
      const wheel = new THREE.Group();
      wheel.position.set(x, 0.43, z);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.27, 24), rubber);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wheel.add(tire);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.285, 20), alloy);
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.30, 16), trim);
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);

      for (let bolt = 0; bolt < 5; bolt++) {
        const angle = bolt * Math.PI * 2 / 5;
        const lug = new THREE.Mesh(
          new THREE.SphereGeometry(0.025, 6, 6),
          trim
        );
        lug.position.set(0, Math.cos(angle) * 0.17, Math.sin(angle) * 0.17);
        wheel.add(lug);
      }

      car.add(wheel);
      wheels.push(wheel);

      // Dark wheel-arch trim makes the wheel openings read clearly.
      for (const side of [-1, 1]) {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(0.48, 0.055, 8, 24, Math.PI),
          trim
        );
        // The wheel axle runs along X, so the arch must sit in the YZ
        // plane. Rotate the semicircle around Y and place it just outside
        // each tyre sidewall instead of extending it sideways from the car.
        arch.rotation.set(0, Math.PI / 2, 0);
        arch.position.set(x + side * 0.145, 0.46, z);
        car.add(arch);
      }
    }
  }

  // Rear number plate and small exhaust outlet.
  part(new THREE.BoxGeometry(0.62, 0.16, 0.035), alloy, [0, 0.66, -2.14]);
  part(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 10), alloy, [0.68, 0.48, -2.12], [0, 0, Math.PI / 2]);

  car.userData.wheels = wheels;
  return car;
}
