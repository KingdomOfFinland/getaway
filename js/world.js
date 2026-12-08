import * as THREE from "three";

export function createWorld(scene) {
  scene.background = new THREE.Color(0x9db5c2);
  scene.fog = new THREE.Fog(0x9db5c2, 180, 760);

  const hemi = new THREE.HemisphereLight(0xdcecff, 0x52604c, 2.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffedcf, 2.2);
  sun.position.set(-35, 65, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000),
    new THREE.MeshStandardMaterial({ color: 0x66765c, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  scene.add(ground);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x343b40, roughness: 1 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xd8d0ad });
  const roadA = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 960), roadMat);
  const roadB = new THREE.Mesh(new THREE.BoxGeometry(960, 0.08, 22), roadMat);
  roadA.position.y = 0;
  roadB.position.y = 0;
  scene.add(roadA, roadB);

  for (let i = -470; i <= 470; i += 24) {
    const dashA = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 5), lineMat);
    dashA.position.set(0, 0.06, i);
    scene.add(dashA);
    const dashB = new THREE.Mesh(new THREE.BoxGeometry(5, 0.035, 0.22), lineMat);
    dashB.position.set(i, 0.06, 0);
    scene.add(dashB);
  }

  const buildingMats = [0x9b8e7c, 0x777f82, 0xb5a58b, 0x65777b, 0x9a7770]
    .map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  for (let x = -456; x <= 456; x += 48) {
    for (let z = -456; z <= 456; z += 48) {
      if (Math.abs(x) < 26 || Math.abs(z) < 26) continue;
      const w = 9 + (Math.abs(x * 3 + z) % 5);
      const d = 9 + (Math.abs(z * 2 - x) % 5);
      const h = 7 + (Math.abs(x * 7 + z * 3) % 19);
      const building = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        buildingMats[Math.abs(x + z) % buildingMats.length]
      );
      building.position.set(x, h / 2, z);
      building.castShadow = true;
      building.receiveShadow = true;
      scene.add(building);
    }
  }

  // Keep the entire tree canopy clear of both road surfaces, not just the trunks.
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x365b3c });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x594534 });
  const roadHalfWidth = 11;
  const treeClearance = 3.5;
  const treePositions = [];

  // Place trees on both sides of the north/south road.
  for (let z = -480; z <= 480; z += 32) {
    treePositions.push([-17, z], [17, z]);
  }
  // And on both sides of the east/west road.
  for (let x = -480; x <= 480; x += 32) {
    treePositions.push([x, -17], [x, 17]);
  }

  for (const [x, z] of treePositions) {
    // A tree is rejected if its canopy could overlap either road, including the junction.
    if (Math.abs(x) <= roadHalfWidth + treeClearance ||
        Math.abs(z) <= roadHalfWidth + treeClearance) continue;

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2, 7), trunkMat);
    trunk.position.set(x, 1, z);
    trunk.castShadow = true;
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), treeMat);
    crown.position.set(x, 3, z);
    crown.castShadow = true;
    scene.add(trunk, crown);
  }
}
