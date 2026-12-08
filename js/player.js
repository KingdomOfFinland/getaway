import * as THREE from "three";

export function createPlayer(scene) {
  const car = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 0.62, 4.1),
    new THREE.MeshStandardMaterial({ color: 0x416b91, metalness: 0.2, roughness: 0.55 })
  );
  body.position.y = 0.75;
  body.castShadow = true;
  car.add(body);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.68, 2),
    new THREE.MeshStandardMaterial({ color: 0x263b49, metalness: 0.2, roughness: 0.25 })
  );
  cabin.position.set(0, 1.36, -0.15);
  car.add(cabin);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x171b1e });
  const wheels = [];
  for (const x of [-1.04, 1.04]) for (const z of [-1.35, 1.35]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.24, 12), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.42, z);
    car.add(wheel);
    wheels.push(wheel);
  }
  car.position.set(0, 0, 12);
  car.rotation.y = Math.PI;
  scene.add(car);

  return {
    mesh: car,
    speed: 0,
    update(dt, input) {
      const accelerating = input.forward ? 1 : 0;
      const braking = input.backward ? 1 : 0;
      const handbrake = input.handbrake ? 1 : 0;
      this.speed += accelerating * 17 * dt;
      this.speed -= braking * 23 * dt;
      if (!accelerating && !braking) this.speed *= Math.pow(0.985, dt * 60);
      this.speed = THREE.MathUtils.clamp(this.speed, -9, 34);
      if (handbrake) this.speed *= Math.pow(0.94, dt * 60);
      const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      const steerStrength = THREE.MathUtils.clamp(Math.abs(this.speed) / 8, 0, 1);
      this.mesh.rotation.y += steer * 1.8 * steerStrength * dt * Math.sign(this.speed || 1);
      const forward = new THREE.Vector3(Math.sin(this.mesh.rotation.y), 0, Math.cos(this.mesh.rotation.y));
      this.mesh.position.addScaledVector(forward, this.speed * dt);
      this.mesh.position.x = THREE.MathUtils.clamp(this.mesh.position.x, -118, 118);
      this.mesh.position.z = THREE.MathUtils.clamp(this.mesh.position.z, -118, 118);
      for (const wheel of wheels) wheel.rotation.x += this.speed * dt / 0.39;
    },
    reset() {
      this.mesh.position.set(0, 0, 12);
      this.mesh.rotation.y = Math.PI;
      this.speed = 0;
    }
  };
}