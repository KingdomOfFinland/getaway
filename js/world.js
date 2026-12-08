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

  // District lookup shared by buildings, parks and trees.
  function getDistrict(x, z) {
    if (Math.abs(x) < 1050 && Math.abs(z) < 900) return "downtown";
    if (x < -1450 && z > 250) return "ironworks";
    if (x > 1350 && z > 250) return "bayview";
    if (x < -900 && z < -900) return "willow";
    if (x > 900 && z < -700) return "eastwood";
    if (z > 1900 && x > -900 && x < 1700) return "airport";
    if (x > 2300 && z < -900) return "ridgeway";
    return "suburbs";
  }

  // Every city block (the square between four road centrelines) is either a
  // building lot or a park. Hashing the block index keeps this deterministic
  // and independent of the random sequence used for buildings.
  const NO_PARK = ["downtown", "airport", "ironworks"];
  function isParkBlock(bx, bz) {
    const cx = (bx + 0.5) * ROAD_SPACING;
    const cz = (bz + 0.5) * ROAD_SPACING;
    if (Math.abs(cx) > HALF_W || Math.abs(cz) > HALF_D) return false;
    if (NO_PARK.includes(getDistrict(cx, cz))) return false;
    const h = Math.sin(bx * 127.1 + bz * 311.7) * 43758.5453;
    return h - Math.floor(h) < 0.1;
  }
  const blockOf = value => Math.floor(value / ROAD_SPACING);
  const placedBuildings = [];

  for (let x = -HALF_W + 90; x < HALF_W - 70; x += 95) {
    for (let z = -HALF_D + 90; z < HALF_D - 70; z += 95) {
      // District zoning: each part of Greyford gets its own building scale,
      // density and architectural character.
      const district = getDistrict(x, z);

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

      // Parks stay free of buildings.
      if (isParkBlock(blockOf(buildingX), blockOf(buildingZ))) continue;

      // Reject footprints that overlap an already placed building (4 m gap).
      const gap = 4;
      let overlaps = false;
      for (const b of placedBuildings) {
        if (Math.abs(buildingX - b.x) < halfWidth + b.hw + gap &&
            Math.abs(buildingZ - b.z) < halfDepth + b.hd + gap) { overlaps = true; break; }
      }
      if (overlaps) continue;

      const palette = district === "downtown" ? [0, 1, 5, 6] :
                      district === "ironworks" ? [1, 3, 7] :
                      district === "bayview" ? [0, 2, 4, 6] :
                      district === "airport" ? [1, 3, 6] :
                      district === "willow" ? [0, 2, 6] :
                      district === "ridgeway" ? [0, 2, 4] : [0, 1, 2, 3, 4, 6];
      const batch = palette[Math.floor(rand() * palette.length)];
      const index = counts[batch]++;
      if (index >= buildingBatches[batch].count) continue;
      placedBuildings.push({ x: buildingX, z: buildingZ, hw: halfWidth, hd: halfDepth });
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

  // Parks: lighter grass lawns on the park blocks.
  const parkMat = new THREE.MeshStandardMaterial({ color: 0x7d9a5e, roughness: 1 });
  const parkBlocks = [];
  for (let bx = -Math.ceil(HALF_W / ROAD_SPACING); bx < Math.ceil(HALF_W / ROAD_SPACING); bx++) {
    for (let bz = -Math.ceil(HALF_D / ROAD_SPACING); bz < Math.ceil(HALF_D / ROAD_SPACING); bz++) {
      if (!isParkBlock(bx, bz)) continue;
      parkBlocks.push([bx, bz]);
      const lawn = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_SPACING - ROAD_WIDTH - 6, ROAD_SPACING - ROAD_WIDTH - 6),
        parkMat
      );
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set((bx + 0.5) * ROAD_SPACING, 0.01, (bz + 0.5) * ROAD_SPACING);
      lawn.receiveShadow = true;
      scene.add(lawn);
    }
  }

  // Collect tree positions first, then build exactly-sized instanced meshes.
  const treeSpots = [];
  const treeClearance = ROAD_WIDTH / 2 + 10;
  const clearOfRoads = (tx, tz) =>
    distanceToRoad(tx) >= treeClearance && distanceToRoad(tz) >= treeClearance;

  // Roads sit on multiples of ROAD_SPACING (not offset by the map half-size),
  // so trees are measured from the real centrelines.
  for (let x = -HALF_W + 55; x < HALF_W - 55; x += 110) {
    for (let z = -HALF_D + 55; z < HALF_D - 55; z += 110) {
      const treeX = x + (rand() - 0.5) * 24;
      const treeZ = z + (rand() - 0.5) * 24;
      if (!clearOfRoads(treeX, treeZ) || rand() > 0.23) continue;
      // Skip trees that land inside a building lot.
      if (placedBuildings.some(b =>
        Math.abs(treeX - b.x) < b.hw + 6 && Math.abs(treeZ - b.z) < b.hd + 6)) continue;
      treeSpots.push([treeX, treeZ, 0.75 + rand() * 0.6]);
    }
  }
  // Dense tree clusters inside park blocks.
  for (const [bx, bz] of parkBlocks) {
    const cx = (bx + 0.5) * ROAD_SPACING;
    const cz = (bz + 0.5) * ROAD_SPACING;
    const half = (ROAD_SPACING - ROAD_WIDTH - 40) / 2;
    for (let i = 0; i < 70; i++) {
      treeSpots.push([cx + (rand() * 2 - 1) * half, cz + (rand() * 2 - 1) * half, 0.8 + rand() * 0.7]);
    }
  }

  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.7, 0.9, 6, 7),
    new THREE.MeshStandardMaterial({ color: 0x594534 }), Math.max(1, treeSpots.length)
  );
  const crowns = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(4.5, 1),
    new THREE.MeshStandardMaterial({ color: 0x365b3c }), Math.max(1, treeSpots.length)
  );
  treeSpots.forEach(([tx, tz, scale], i) => {
    dummy.position.set(tx, 3 * scale, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 8 * scale;
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  });
  trunks.count = treeSpots.length;
  crowns.count = treeSpots.length;
  trunks.castShadow = true;
  crowns.castShadow = true;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  scene.add(trunks, crowns);

  // Los Angeles touch: palm-lined boulevards. Every third street in each
  // direction gets a row of palms on both sides, skipping intersections.
  const palmSpots = [];
  const palmSide = ROAD_WIDTH / 2 + 4;
  const palmSpacing = 36;
  for (let line = -Math.floor(HALF_W / ROAD_SPACING); line <= Math.floor(HALF_W / ROAD_SPACING); line++) {
    if (((line % 3) + 3) % 3 !== 0) continue;
    const x = line * ROAD_SPACING;
    for (let z = -HALF_D + 24; z < HALF_D - 24; z += palmSpacing) {
      if (distanceToRoad(z) < 24) continue;
      palmSpots.push([x - palmSide, z], [x + palmSide, z]);
    }
  }
  for (let line = -Math.floor(HALF_D / ROAD_SPACING); line <= Math.floor(HALF_D / ROAD_SPACING); line++) {
    if (((line % 3) + 3) % 3 !== 0) continue;
    const z = line * ROAD_SPACING;
    for (let x = -HALF_W + 24; x < HALF_W - 24; x += palmSpacing) {
      if (distanceToRoad(x) < 24) continue;
      palmSpots.push([x, z - palmSide], [x, z + palmSide]);
    }
  }
  const palmTrunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.35, 0.55, 13, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a7258 }), Math.max(1, palmSpots.length)
  );
  const palmCrowns = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(3.4, 0),
    new THREE.MeshStandardMaterial({ color: 0x5b8a3a }), Math.max(1, palmSpots.length)
  );
  palmSpots.forEach(([px, pz], i) => {
    const scale = 0.85 + rand() * 0.45;
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.position.set(px, 6.5 * scale, pz);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    dummy.scale.set(scale * 1.7, scale * 0.55, scale * 1.7);
    dummy.position.set(px, 13.2 * scale, pz);
    dummy.updateMatrix();
    palmCrowns.setMatrixAt(i, dummy.matrix);
  });
  palmTrunks.count = palmSpots.length;
  palmCrowns.count = palmSpots.length;
  palmTrunks.instanceMatrix.needsUpdate = true;
  palmCrowns.instanceMatrix.needsUpdate = true;
  scene.add(palmTrunks, palmCrowns);
}
