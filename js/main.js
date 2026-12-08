import * as THREE from "three";
import { createWorld } from "./world.js?v=greyford-la-lots-2";
import { createPlayer } from "./player.js?v=world-48km2-2";
import { createPolice } from "./police.js";
import { loadCareer, saveCareer } from "./economy.js";
import { firstMission } from "./missions.js";

const canvas = document.querySelector("#world");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });import * as THREE from "three";
import { createWorld } from "./world.js?v=greyford-la-lots-2";
import { createPlayer } from "./player.js?v=world-48km2-2";
import { createPolice } from "./police.js";
import { createTraffic } from "./traffic.js?v=traffic-1";
import { loadCareer, saveCareer } from "./economy.js";
import { firstMission } from "./missions.js";

const canvas = document.querySelector("#world");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
createWorld(scene);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 7000);
const player = createPlayer(scene);
const police = createPolice(scene, player);
const traffic = createTraffic(scene, player);
const career = loadCareer();

const ui = {
  cash: document.querySelector("#cash"),
  vehicle: document.querySelector("#vehicle"),
  heat: document.querySelector("#heat"),
  speed: document.querySelector("#speed"),
  title: document.querySelector("#mission-title"),
  text: document.querySelector("#mission-text"),
  toast: document.querySelector("#toast")
};
ui.title.textContent = firstMission.title;
ui.text.textContent = firstMission.description;
ui.cash.textContent = "$" + career.cash.toLocaleString();
ui.vehicle.textContent = career.vehicle;

const keys = new Set();
const input = { forward: false, backward: false, left: false, right: false, handbrake: false };
const keyMap = {
  KeyW: "forward", ArrowUp: "forward",
  KeyS: "backward", ArrowDown: "backward",
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
  Space: "handbrake"
};
addEventListener("keydown", event => {
  if (keyMap[event.code]) event.preventDefault();
  keys.add(event.code);
  if (event.code === "KeyR") {
    player.reset();
    showToast("Vehicle reset.");
  }
});
addEventListener("keyup", event => keys.delete(event.code));
addEventListener("blur", () => keys.clear());

let toastTimer;
function showToast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove("visible"), 2200);
}

const cameraOffset = new THREE.Vector3(0, 8, -14);
const lookOffset = new THREE.Vector3(0, 1, 5);
const desiredCamera = new THREE.Vector3();
const desiredLook = new THREE.Vector3();
const clock = new THREE.Clock();
let elapsed = 0;

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", resize);

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  for (const [code, action] of Object.entries(keyMap)) input[action] = keys.has(code);
  player.update(dt, input);
  if (traffic.update(dt)) {
    career.heat = THREE.MathUtils.clamp(career.heat + 0.06, 0, 1);
    showToast("Crash! Watch the traffic.");
  }

  const moving = Math.abs(player.speed);
  career.heat = THREE.MathUtils.clamp(career.heat + (moving > 25 ? dt * 0.012 : -dt * 0.018), 0, 1);
  police.update(dt, career.heat);

  const position = player.mesh.position;
  const rotation = player.mesh.rotation.y;
  desiredCamera.set(
    position.x + Math.sin(rotation) * cameraOffset.z,
    cameraOffset.y,
    position.z + Math.cos(rotation) * cameraOffset.z
  );
  camera.position.lerp(desiredCamera, 1 - Math.pow(0.001, dt));
  desiredLook.set(
    position.x + Math.sin(rotation) * lookOffset.z,
    1,
    position.z + Math.cos(rotation) * lookOffset.z
  );
  camera.lookAt(desiredLook);

  ui.speed.textContent = Math.round(moving * 3.6);
  ui.heat.textContent = Math.round(career.heat * 100) + "%";
  if (Math.floor(elapsed) % 5 === 0 && Math.floor(elapsed - dt) % 5 !== 0) saveCareer(career);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
showToast("WASD to drive. Explore the neighbourhood.");
frame();

addEventListener("beforeunload", () => saveCareer(career));
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
createWorld(scene);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 7000);
const player = createPlayer(scene);
const police = createPolice(scene, player);
const career = loadCareer();

const ui = {
  cash: document.querySelector("#cash"),
  vehicle: document.querySelector("#vehicle"),
  heat: document.querySelector("#heat"),
  speed: document.querySelector("#speed"),
  title: document.querySelector("#mission-title"),
  text: document.querySelector("#mission-text"),
  toast: document.querySelector("#toast")
};
ui.title.textContent = firstMission.title;
ui.text.textContent = firstMission.description;
ui.cash.textContent = "$" + career.cash.toLocaleString();
ui.vehicle.textContent = career.vehicle;

const keys = new Set();
const input = { forward: false, backward: false, left: false, right: false, handbrake: false };
const keyMap = {
  KeyW: "forward", ArrowUp: "forward",
  KeyS: "backward", ArrowDown: "backward",
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
  Space: "handbrake"
};
addEventListener("keydown", event => {
  if (keyMap[event.code]) event.preventDefault();
  keys.add(event.code);
  if (event.code === "KeyR") {
    player.reset();
    showToast("Vehicle reset.");
  }
});
addEventListener("keyup", event => keys.delete(event.code));
addEventListener("blur", () => keys.clear());

let toastTimer;
function showToast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove("visible"), 2200);
}

const cameraOffset = new THREE.Vector3(0, 8, -14);
const lookOffset = new THREE.Vector3(0, 1, 5);
const desiredCamera = new THREE.Vector3();
const desiredLook = new THREE.Vector3();
const clock = new THREE.Clock();
let elapsed = 0;

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", resize);

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  for (const [code, action] of Object.entries(keyMap)) input[action] = keys.has(code);
  player.update(dt, input);

  const moving = Math.abs(player.speed);
  career.heat = THREE.MathUtils.clamp(career.heat + (moving > 25 ? dt * 0.012 : -dt * 0.018), 0, 1);
  police.update(dt, career.heat);

  const position = player.mesh.position;
  const rotation = player.mesh.rotation.y;
  desiredCamera.set(
    position.x + Math.sin(rotation) * cameraOffset.z,
    cameraOffset.y,
    position.z + Math.cos(rotation) * cameraOffset.z
  );
  camera.position.lerp(desiredCamera, 1 - Math.pow(0.001, dt));
  desiredLook.set(
    position.x + Math.sin(rotation) * lookOffset.z,
    1,
    position.z + Math.cos(rotation) * lookOffset.z
  );
  camera.lookAt(desiredLook);

  ui.speed.textContent = Math.round(moving * 3.6);
  ui.heat.textContent = Math.round(career.heat * 100) + "%";
  if (Math.floor(elapsed) % 5 === 0 && Math.floor(elapsed - dt) % 5 !== 0) saveCareer(career);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
showToast("WASD to drive. Explore the neighbourhood.");
frame();

addEventListener("beforeunload", () => saveCareer(career));
