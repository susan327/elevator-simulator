// Generated from js/pages/floor-directory.ts
import { BuildingTemplateCatalog } from "../config/BuildingTemplateCatalog.js";
import { FloorLayoutCatalog } from "../config/FloorLayoutCatalog.js";
const saved = (() => {
    try {
        return JSON.parse(localStorage.getItem("elevator-design-v3") || "null");
    }
    catch {
        return null;
    }
})();
const select = document.querySelector("#templateSelect");
for (const template of BuildingTemplateCatalog.list()) {
    const option = document.createElement("option");
    option.value = template.key;
    option.textContent = `${template.label}（${template.floors}階）`;
    select.appendChild(option);
}
select.value = BuildingTemplateCatalog.definitions[saved?.buildingPreset]
    ? saved.buildingPreset
    : "office30";
const groups = {
    MEDICAL: ["MEDICAL", "WARD"],
    OFFICE: ["LOW-RISE OFFICE", "UPPER OFFICE", "OFFICE", "EXECUTIVE"],
    TRANSFER: ["TRANSFER"],
    HOTEL: ["HOTEL", "WELLNESS", "GUEST ROOMS"],
    DINING: [
        "DINING",
        "BANQUET",
        "VIEW",
        "PREMIUM",
        "COMMON",
        "ENTRANCE",
        "RETAIL",
    ],
};
let active = "all";
const parseExpression = (text) => {
    const result = [];
    String(text)
        .split(",")
        .forEach((token) => {
        const match = token.match(/^(\d+)-(\d+)$/);
        if (match)
            for (let n = +match[1]; n <= +match[2]; n++)
                result.push(n);
        else if (Number(token))
            result.push(Number(token));
    });
    return [...new Set(result)];
};
const textureLabel = (name) => ({
    medicalVinyl: "医療用ビニルタイル",
    officeCarpetBlue: "ブルー系タイルカーペット",
    hotelCarpetTaupe: "トープ系ホテルカーペット",
    entranceStone: "ライムストーン",
    executiveOak: "オーク木材",
    designTerrazzo: "テラゾー",
})[name] || "施設別仕上げ";
function current() {
    const key = select.value, def = BuildingTemplateCatalog.get(key), useSaved = key === saved?.buildingPreset && saved?.unitServedFloors;
    return {
        key,
        def,
        service: useSaved
            ? saved.unitServedFloors
            : {
                A: parseExpression(def.services.A),
                B: parseExpression(def.services.B),
            },
    };
}
function visible(profile) {
    return active === "all" || groups[active]?.includes(profile.zone);
}
function render() {
    const { key, def, service } = current(), root = document.querySelector("#floors");
    root.innerHTML = "";
    let count = 0;
    for (let floor = def.floors; floor >= 1; floor--) {
        const p = BuildingTemplateCatalog.floorProfile(key, floor);
        if (!visible(p))
            continue;
        count++;
        const layout = FloorLayoutCatalog.get(key, floor, p), a = service.A.includes(floor), b = service.B.includes(floor), transfer = def.transferFloors.includes(floor);
        const item = document.createElement("article");
        item.className = `floor${transfer ? " transfer-floor" : ""}`;
        item.dataset.floor = String(floor);
        item.dataset.template = key;
        item.style.setProperty("--zone", p.zone === "MEDICAL" || p.zone === "WARD"
            ? "#75b7aa"
            : p.zone.includes("OFFICE")
                ? "#6a9fc4"
                : p.zone === "TRANSFER"
                    ? "#84e2b4"
                    : p.zone === "HOTEL" ||
                        p.zone === "WELLNESS" ||
                        p.zone === "GUEST ROOMS"
                        ? "#c39a70"
                        : "#b88661");
        item.innerHTML = `<div class="number">${floor}F</div><div class="role"><strong>${p.name}</strong><span>${p.zone}</span><em class="walk">${layout.walkable.length}区画・${layout.portals.length}接続点${transfer ? "・乗換ハブ" : ""}</em></div><div class="material">${textureLabel("material" in p ? p.material : "")}</div><div class="cars"><span class="car a ${a ? "on" : ""}" title="A号機">A</span><span class="car b ${b ? "on" : ""}" title="B号機">B</span></div>`;
        root.appendChild(item);
    }
    if (!count)
        root.innerHTML = '<div class="empty">該当するフロアがありません。</div>';
    document.querySelector("#summary").innerHTML =
        `<article><strong>${count}</strong><span>表示フロア</span></article><article><strong>${service.A.length}</strong><span>A号機 停止階</span></article><article><strong>${service.B.length}</strong><span>B号機 停止階</span></article>`;
}
select.addEventListener("change", render);
document
    .querySelector(".filters")
    .addEventListener("click", (event) => {
    const button = event.target.closest("[data-zone]");
    if (!button)
        return;
    active = button.dataset.zone;
    document
        .querySelectorAll("[data-zone]")
        .forEach((x) => x.classList.toggle("active", x === button));
    render();
});
render();
