const SAVE_KEY = "getaway-career-v1";

const defaults = { cash: 500, heat: 0, day: 1, vehicle: "OLD SEDAN" };

export function loadCareer() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") };
  } catch {
    return { ...defaults };
  }
}

export function saveCareer(career) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(career));
}

export function addCash(career, amount) {
  career.cash = Math.max(0, career.cash + amount);
  saveCareer(career);
}