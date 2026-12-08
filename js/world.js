import * as THREE from "three";

export function createWorld(scene) {
  // World scale: one Three.js unit represents roughly one metre.
  // The playable land area is 8 km by 6 km (48 km²).
  const MAP_WIDTH = 8000;
  const MAP_DEPTH = 6000;
  const HALF_W = MAP_WIDTH / 2;
  const HALF_D = MAP_DEPTH / 2;
  const ROAD_SPACING = 400;
  const ROAD_WIDTH = 18;

  scene.background = new THREE.Color(0x9db5c2);
  scene.fog = new THREE.Fog(0x9db5c2, 1700, 5200);

  const hemi = new THREE.HemisphereLight(0xdcecff, 0x52604c, 2.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffedcf, 2.0);
  sun.position.set(-1200, 2200, 900);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -1800;
  sun.shadow.camera.right = 1800;
  sun.shadow.camera.top = 1800;
  sun.shadow.camera.bottom = -1800;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(MAP_WIDTH, MAP_DEPTH),
    new THREE.MeshStandardMaterial({ color: 0x66765c, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  scene.add(ground);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x343b40, roughness: 1 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xd8d0ad });
  const roads = new THREE.Group();
  const markings = new THREE.Group();

  // A connected street grid across the whole city, with a central avenue.
  for (let x = -Math.floor(HALF_W / ROAD_SPACING) * ROAD_SPACING;
       x <= HALF_W; x += ROAD_SPACING) {
    const road = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH, 0.08, MAP_DEPTH), roadMat);
    road.position.set(x, 0, 0);
    roads.add(road);
    const edgeOffset = ROAD_WIDTH / 2 - 0.7;
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, MAP_DEPTH), lineMat);
      edge.position.set(x + side * edgeOffset, 0.06, 0);
      markings.add(edge);
    }
  }

  for (let z = -Math.floor(HALF_D / ROAD_SPACING) * ROAD_SPACING;
       z <= HALF_D; z += ROAD_SPACING) {
    const road = new THREE.Mesh(new THREE.BoxGeometry(MAP_WIDTH, 0.08, ROAD_WIDTH), roadMat);
    road.position.set(0, 0, z);
    roads.add(road);
    const edgeOffset = ROAD_WIDTH / 2 - 0.7;
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(MAP_WIDTH, 0.035, 0.16), lineMat);
      edge.position.set(0, 0.06, z + side * edgeOffset);
      markings.add(edge);
    }
  }
  scene.add(roads, markings);

  // Instanced buildings keep the much larger city reasonably lightweight.
  const buildingGeometry = new THREE.BoxGeometry(1, 1, 1);

  // Small procedural facade textures: each material gets its own window rhythm,
  // trim and wall finish. The roof uses a separate plain material.
  function makeFacadeTexture(wall, windowColor, trimColor, style) {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 128, 256);

    if (style === "warehouse") {
      ctx.fillStyle = trimColor;
      ctx.fillRect(0, 0, 128, 12);
      ctx.fillRect(0, 238, 128, 18);
      for (let y = 35; y < 225; y += 62) {
        ctx.fillStyle = windowColor;
        ctx.fillRect(12, y, 104, 22);
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 4;
        ctx.strokeRect(12, y, 104, 22);
      }
      ctx.fillStyle = "#55595a";
      ctx.fillRect(20, 178, 88, 58);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 3;
      for (let x = 30; x < 108; x += 16) {
        ctx.beginPath(); ctx.moveTo(x, 180); ctx.lineTo(x, 234); ctx.stroke();
      }
    } else {
      ctx.fillStyle = trimColor;
      ctx.fillRect(0, 0, 128, 8);
      ctx.fillRect(0, 248, 128, 8);
      const cols = style === "downtown" ? 4 : 3;
      const rows = style === "downtown" ? 8 : 5;
      const gapX = style === "downtown" ? 7 : 12;
      const gapY = style === "downtown" ? 7 : 12;
      const winW = (128 - 20 - gapX * (cols - 1)) / cols;
      const winH = style === "downtown" ? 20 : 25;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = 10 + col * (winW + gapX);
          const y = 17 + row * (winH + gapY);
          ctx.fillStyle = windowColor;
          ctx.fillRect(x, y, winW, winH);
          ctx.strokeStyle = trimColor;
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, winW, winH);
          if (style === "downtown") {
            ctx.fillStyle = "rgba(255,255,255,0.22)";
            ctx.fillRect(x + 2, y + 2, Math.max(2, winW * 0.18), winH - 4);
          }
        }
      }
      if (style === "suburban") {
        ctx.fillStyle = "#57483d";
        ctx.fillRect(48, 218, 32, 38);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  }

  const facadeSpecs = [
    ["#a99a85", "#344c5c", "#6f665b", "suburban"],
    ["#7d8587", "#263e50", "#4d585d", "downtown"],
    ["#c2b49a", "#425968", "#887a65", "suburban"],
    ["#687b80", "#253d49", "#465b60", "downtown"],
    ["#a47d72", "#354b58", "#71554e", "suburban"],
    ["#586a75", "#263c4b", "#43535d", "downtown"],
    ["#d0c4ae", "#526d7c", "#95866f", "suburban"],
    ["#887765", "#555e61", "#5c5146", "warehouse"]
  ];
  const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x55585a, roughness: 1 });
  const buildingMaterials = facadeSpecs.map(([wall, glass, trim, style]) => {
    const facade = new THREE.MeshStandardMaterial({
      map: makeFacadeTexture(wall, glass, trim, style),
      roughness: 0.88,
      metalness: 0.04
    });
    return [facade, facade, roofMaterial, roofMaterial, facade, facade];
  });
  const buildingBatches = buildingMaterials.map(material => {
    const mesh = new THREE.InstancedMesh(buildingGeometry, material, 3000);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  });
  const distanceToRoad = value =>
    Math.abs(value - Math.round(value / ROAD_SPACING) * ROAD_SPACING);
  const counts = buildingBatches.map(() => 0);
  const dummy = new THREE.Object3D();
  let seed = 73421;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let x = -HALF_W + 90; x < HALF_W - 70; x += 95) {
    for (let z = -HALF_D + 90; z < HALF_D - 70; z += 95) {
      // District zoning: each part of Greyford gets its own building scale,
      // density and architectural character.
      let district = "suburbs";
      if (Math.abs(x) < 1050 && Math.abs(z) < 900) district = "downtown";
      else if (x < -1450 && z > 250) district = "ironworks";
      else if (x > 1350 && z > 250) district = "bayview";
      else if (x < -900 && z < -900) district = "willow";
      else if (x > 900 && z < -700) district = "eastwood";
      else if (z > 1900 && x > -900 && x < 1700) district = "airport";
      else if (x > 2300 && z < -900) district = "ridgeway";

      const skipChance = district === "downtown" ? 0.035 :
                         district === "ironworks" ? 0.055 :
                         district === "bayview" ? 0.11 :
                         district === "willow" ? 0.24 :
                         district === "eastwood" ? 0.09 :
                         district === "airport" ? 0.42 :
                         district === "ridgeway" ? 0.2 : 0.14;
      if (rand() < skipChance) continue;

      let w, d, h;
      if (district === "downtown") {
        w = 38 + rand() * 42; d = 38 + rand() * 42; h = 28 + rand() * 105;
      } else if (district === "ironworks") {
        w = 48 + rand() * 58; d = 48 + rand() * 62; h = 10 + rand() * 27;
      } else if (district === "bayview") {
        w = 32 + rand() * 40; d = 34 + rand() * 42; h = 10 + rand() * 48;
      } else if (district === "airport") {
        w = 65 + rand() * 100; d = 55 + rand() * 100; h = 8 + rand() * 20;
      } else if (district === "willow" || district === "ridgeway") {
        w = 25 + rand() * 24; d = 28 + rand() * 26; h = 6 + rand() * 13;
      } else {
        w = 30 + rand() * 38; d = 32 + rand() * 40; h = 9 + rand() * 34;
      }

      // Test the actual randomized building footprint against the road grid.
      // The old centre-only check missed large warehouses and airport buildings.
      const buildingX = x + (rand() - 0.5) * 22;
      const buildingZ = z + (rand() - 0.5) * 22;
      const buildingRotation = Math.floor(rand() * 4) * Math.PI / 2;

      // Reject any footprint that touches a road, including its safety shoulder.
      // Measure from the nearest road centreline rather than relying on modulo,
      // and account for the building's actual 90-degree rotation.
      const rotated = Math.round(buildingRotation / (Math.PI / 2)) % 2 !== 0;
      const halfWidth = (rotated ? d : w) / 2;
      const halfDepth = (rotated ? w : d) / 2;
      const roadMargin = ROAD_WIDTH / 2 + 14;
      if (distanceToRoad(buildingX) <= halfWidth + roadMargin ||
          distanceToRoad(buildingZ) <= halfDepth + roadMargin) continue;

      const palette = district === "downtown" ? [0, 1, 5, 6] :
                      district === "ironworks" ? [1, 3, 7] :
                      district === "bayview" ? [0, 2, 4, 6] :
                      district === "airport" ? [1, 3, 6] :
                      district === "willow" ? [0, 2, 6] :
                      district === "ridgeway" ? [0, 2, 4] : [0, 1, 2, 3, 4, 6];
      const batch = palette[Math.floor(rand() * palette.length)];
      const index = counts[batch]++;
      if (index >= buildingBatches[batch].count) continue;
      dummy.position.set(buildingX, h / 2, buildingZ);
      dummy.rotation.set(0, buildingRotation, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      buildingBatches[batch].setMatrixAt(index, dummy.matrix);
    }
  }
  buildingBatches.forEach((batch, i) => {
    batch.count = counts[i];
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingSphere();
  });

  // Green spaces and roadside trees, kept clear of the street grid.
  const trunkGeometry = new THREE.CylinderGeometry(0.7, 0.9, 6, 7);
  const crownGeometry = new THREE.IcosahedronGeometry(4.5, 1);
  const trunks = new THREE.InstancedMesh(
    trunkGeometry, new THREE.MeshStandardMaterial({ color: 0x594534 }), 1800
  );
  const crowns = new THREE.InstancedMesh(
    crownGeometry, new THREE.MeshStandardMaterial({ color: 0x365b3c }), 1800
  );
  let treeCount = 0;
  for (let x = -HALF_W + 55; x < HALF_W - 55; x += 110) {
    for (let z = -HALF_D + 55; z < HALF_D - 55; z += 110) {
      const treeX = x + (rand() - 0.5) * 24;
      const treeZ = z + (rand() - 0.5) * 24;
      // Roads sit on multiples of ROAD_SPACING (not offset by the map half-size),
      // so measure from the real centrelines. Crown radius is about 6 m at max scale.
      const clearance = ROAD_WIDTH / 2 + 10;
      if (distanceToRoad(treeX) < clearance || distanceToRoad(treeZ) < clearance ||
          rand() > 0.23 || treeCount >= 1800) continue;
      dummy.position.set(treeX, 3, treeZ);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.75 + rand() * 0.6);
      dummy.updateMatrix();
      trunks.setMatrixAt(treeCount, dummy.matrix);
      dummy.position.y = 8;
      dummy.updateMatrix();
      crowns.setMatrixAt(treeCount, dummy.matrix);
      treeCount++;
    }
  }
  trunks.count = treeCount;
  crowns.count = treeCount;
  trunks.castShadow = true;
  crowns.castShadow = true;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  scene.add(trunks, crowns);
}
