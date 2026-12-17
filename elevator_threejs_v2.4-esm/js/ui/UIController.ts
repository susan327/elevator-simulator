import { panoramaSettings } from "../config/Panorama.ts";
import { ControlPanelLayout } from "../elevator/ControlPanelLayout.js";

export class UIController {
  declare app: import("../main.ts").ElevatorApp;
  constructor(app: import("../main.ts").ElevatorApp) {
    this.app = app;
    const settingsButton = this.el("panelToggle"),
      viewport = this.el("viewport");
    if (settingsButton && viewport) viewport.append(settingsButton);
    const panel = this.el("panorama");
    for (const id of ["A", "B"]) {
      panel.querySelector(".unit-windows")!.insertAdjacentHTML(
        "beforeend",
        `<div><strong>${id}号機</strong>
      <label>かごタイプ<select id="cabin${id}"><option value="standard">通常</option><option value="rear">背面ガラス</option><option value="wide">三面ガラス</option></select></label>
      <label>ガラス色<select id="glass${id}"><option value="clear">透明</option><option value="blue">ブルー</option><option value="gray">グレー</option></select></label></div>`,
      );
    }
    panel.onchange = () => {
      const value = (id: string) => this.el(id).value;
      const read = (id: string) => ({
        mode: value("cabin" + id),
        glass: value("glass" + id),
      });
      this.app.config.panorama = panoramaSettings({
        units: { A: read("A"), B: read("B") },
        time: value("daylight"),
        landscape: value("landscape"),
        detail: value("detail"),
      });
      this.syncPanorama();
      this.app.applyPanorama();
      this.app.saveDesignSettings();
    };
    this.bind();
    this.buildDynamicFloors();
    this.buildDesignControls();
    this.updateDesignValues();
    this.setPreview(localStorage.getItem("elevator-preview-mode") || "auto");
  }
  el(id: string) {
    return document.getElementById(id) as HTMLInputElement;
  }
  bind() {
    const buildings = this.el("buildingPresets");
    if (buildings)
      buildings.onclick = (e) => {
        const button = (e.target as Element).closest<HTMLElement>(
          "[data-building]",
        );
        if (!button) return;
        if (this.app.inside || !this.app.bank.isIdle()) {
          this.app.log(
            "建物テンプレートは、かごの外で全号機待機中に変更できます",
          );
          return;
        }
        this.app.config.applyBuildingPreset(button.dataset.building!);
        this.updateDesignValues();
        this.app.scheduleDesignUpdate("building");
        this.app.log(`${button.textContent.trim()}テンプレートを適用`);
      };
    this.el("panelToggle").onclick = () =>
      this.setPanel(!document.body.classList.contains("panel-open"));
    this.el("panelClose").onclick = () => this.setPanel(false);
    this.el("panelBackdrop").onclick = () => this.setPanel(false);
    this.el("portraitFloorToggle").onclick = () =>
      this.setPortraitSheet(this.el("portraitFloorSheet").hidden);
    this.el("portraitFloorClose").onclick = () => this.setPortraitSheet(false);
    this.el("portraitOpenBtn").onclick = () => this.app.openDoor();
    this.el("portraitCloseBtn").onclick = () => this.app.closeDoor();
    this.el("portraitQuickOpenBtn").onclick = () => this.app.openDoor();
    this.el("portraitQuickCloseBtn").onclick = () => this.app.closeDoor();
    this.el("portraitHallControls").onclick = (e) => {
      const button = (e.target as Element).closest<HTMLElement>(
        "[data-direction]",
      );
      if (!button) return;
      const { direction } = button.dataset;
      const id =
        button.closest<HTMLElement>("[data-elevator]")?.dataset.elevator;
      if (direction === "up" || direction === "down")
        this.app.call(direction, id === "A" || id === "B" ? id : null);
    };
    document.querySelector<HTMLElement>(".preview-grid")!.onclick = (
      e: MouseEvent,
    ) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-preview]");
      if (b) this.setPreview(b.dataset.preview);
    };
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.setPanel(false);
    });
    this.el("callUp").onclick = () => this.app.call("up");
    this.el("callDown").onclick = () => this.app.call("down");
    this.el("enterBtn").onclick = () => this.app.enter();
    this.el("exitBtn").onclick = () => this.app.exit();
    this.el("enterQuickBtn").onclick = () => this.app.enter();
    this.el("exitQuickBtn").onclick = () => this.app.exit();
    this.el("openBtn").onclick = () => this.app.openDoor();
    this.el("closeBtn").onclick = () => this.app.closeDoor();
    this.el("jumpBtn").onclick = () =>
      this.app.jump(Number(this.el("floorSelect").value));
    this.el("resetBtn").onclick = () => location.reload();
    this.el("resetDesign").onclick = () => this.app.resetDesign();
    this.el("speedButtons").onclick = (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-speed]");
      if (!b) return;
      this.app.setSpeed(Number(b.dataset.speed));
      document
        .querySelectorAll<HTMLButtonElement>("[data-speed]")
        .forEach((x) => x.classList.toggle("active", x === b));
    };
    this.el("autoOperationToggle").onclick = () => {
      const enabled = !this.app.passengerConfig.enabled;
      this.app.automaticOperation.setEnabled(enabled);
      this.app.log(`自動運転を${enabled ? "開始" : "停止"}しました`);
      this.updatePassengerControls();
    };
    this.el("demandPattern").onchange = (e) =>
      this.app.passengerConfig.setPattern((e.target as HTMLInputElement).value);
    this.el("passengerInterval").onchange = (e) =>
      this.app.passengerConfig.setInterval(
        (e.target as HTMLInputElement).value,
      );
    this.el("maxWaiting").onchange = (e) =>
      this.app.passengerConfig.setMaxWaiting(
        (e.target as HTMLInputElement).value,
      );
    document
      .querySelectorAll<HTMLButtonElement>(".tab")
      .forEach((b) => (b.onclick = () => this.showTab(b.dataset.tab!)));
    this.el("cabinPresets").onclick = (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-preset]");
      if (!b) return;
      this.app.config.applyCabinPreset(b.dataset.preset!);
      this.updateDesignValues();
      this.app.scheduleDesignUpdate("geometry");
    };
    this.el("motionPresets").onclick = (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-preset]");
      if (!b) return;
      this.app.config.applyMotionPreset(b.dataset.preset!);
      this.updateDesignValues();
      this.app.scheduleDesignUpdate("motion");
    };
    this.el("quickCabinPresets").onclick = (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-preset]");
      if (!b) return;
      if (this.app.inside || this.app.elevator.state !== "IDLE") {
        this.app.log("かごサイズは、かごの外で待機中に変更できます");
        return;
      }
      this.app.config.applyCabinPreset(b.dataset.preset!);
      this.updateDesignValues();
      this.app.scheduleDesignUpdate("geometry");
    };
    this.el("quickMotionPresets").onclick = (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-preset]");
      if (!b) return;
      if (!this.app.bank.isIdle()) {
        this.app.log("運転速度は全号機の待機中に変更できます");
        return;
      }
      this.app.config.applyMotionPreset(b.dataset.preset!);
      this.updateDesignValues();
      this.app.scheduleDesignUpdate("motion");
    };
    const zoned = this.el("zonedServicePreset");
    if (zoned)
      zoned.onclick = () => {
        this.app.config.applyZonedServiceDefaults();
        this.updateDesignValues();
        this.app.scheduleDesignUpdate("building");
        this.app.log("低層A号機・高層B号機の初期ゾーンを適用");
      };
    for (const id of ["A", "B"]) {
      const input = this.el(`servedFloors${id}Input`);
      if (!input) continue;
      const apply = () => {
        if (this.app.config.applyUnitServiceExpression(id, input.value)) {
          input.classList.remove("input-error");
          this.updateDesignValues();
          this.updateValidation();
          this.app.scheduleDesignUpdate("building");
        } else {
          input.classList.add("input-error");
          this.updateValidation();
          this.app.log(`${id}号機の停止階設定を解釈できません`);
        }
      };
      input.addEventListener("blur", apply);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          input.blur();
        }
      });
    }
  }
  setPanel(open: boolean) {
    document.body.classList.toggle("panel-open", open);
    this.el("panel").setAttribute("aria-hidden", String(!open));
    this.el("panelToggle").setAttribute("aria-expanded", String(open));
    setTimeout(() => dispatchEvent(new Event("resize")), 260);
  }
  setPortraitSheet(open: boolean) {
    this.el("portraitFloorSheet").hidden = !open;
    this.el("portraitFloorToggle").setAttribute("aria-expanded", String(open));
    const quick = this.el("portraitDoorQuickControls");
    if (quick) quick.hidden = open || !this.app.inside;
  }
  setPreview(mode = "auto") {
    const allowed = [
      "auto",
      "desktop",
      "tablet-portrait",
      "tablet-landscape",
      "mobile",
    ];
    if (!allowed.includes(mode)) mode = "auto";
    for (const name of allowed)
      document.body.classList.remove(`preview-${name}`);
    document.body.classList.add(`preview-${mode}`);
    document
      .querySelectorAll<HTMLButtonElement>("[data-preview]")
      .forEach((b) => b.classList.toggle("active", b.dataset.preview === mode));
    localStorage.setItem("elevator-preview-mode", mode);
    setTimeout(() => dispatchEvent(new Event("resize")), 40);
  }
  showTab(name: string) {
    document
      .querySelectorAll<HTMLButtonElement>(".tab")
      .forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    this.el("operateTab").hidden = name !== "operate";
    this.el("designTab").hidden = name !== "design";
  }
  buildDynamicFloors() {
    const select = this.el("floorSelect"),
      grid = this.el("floorButtons"),
      portraitGrid = this.el("portraitFloorButtons");
    select.innerHTML = "";
    grid.innerHTML = "";
    portraitGrid.innerHTML = "";
    for (let f = 1; f <= this.app.config.floors; f++) {
      const o = document.createElement("option");
      o.value = String(f);
      o.textContent = `${f}F${this.app.config.isServed(f) ? "" : "（全号機通過）"}`;
      select.appendChild(o);
    }
    const activeId = this.app.bank?.activeId || "A",
      served = this.app.config.servedFloorsFor(activeId).slice().reverse(),
      layout = ControlPanelLayout.forCount(served.length),
      cols = layout.columns,
      density = layout.density;
    grid.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    portraitGrid.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    grid.dataset.density = density;
    portraitGrid.dataset.density = density;
    for (const f of served) {
      const b = document.createElement("button");
      b.textContent = String(f);
      b.dataset.floor = String(f);
      b.onclick = () => this.app.selectFloor(f);
      grid.appendChild(b);
      const mobileButton = b.cloneNode(true) as HTMLButtonElement;
      mobileButton.onclick = () => {
        this.app.selectFloor(f);
        this.setPortraitSheet(false);
      };
      portraitGrid.appendChild(mobileButton);
    }
    for (const id of ["A", "B"]) {
      const input = this.el(`servedFloors${id}Input`);
      if (input) input.value = this.app.config.unitFloorServices[id].expression;
    }
  }
  buildDesignControls() {
    document
      .querySelectorAll<HTMLButtonElement>("[data-key]")
      .forEach((row) => {
        const key = row.dataset.key!;
        const change = (d: number) => {
          this.app.config.adjust(key, d);
          this.updateDesignValues();
          const kind = [
            "maxSpeed",
            "acceleration",
            "deceleration",
            "accelJerk",
            "decelJerk",
            "landingSpeed",
            "landingDistance",
          ].includes(key)
            ? "motion"
            : ["floors", "floorHeight"].includes(key)
              ? "building"
              : "geometry";
          this.app.scheduleDesignUpdate(kind);
        };
        row.querySelector<HTMLElement>("[data-minus]")!.onclick = () =>
          change(-1);
        row.querySelector<HTMLElement>("[data-plus]")!.onclick = () =>
          change(1);
      });
  }
  format(key: string, v: number) {
    if (key === "floors") return `${v}階`;
    if (["maxSpeed"].includes(key)) return `${v.toFixed(2)} m/s`;
    if (["acceleration", "deceleration"].includes(key))
      return `${v.toFixed(2)} m/s²`;
    if (["accelJerk", "decelJerk"].includes(key)) return `${v.toFixed(2)} m/s³`;
    if (key === "landingSpeed") return `${v.toFixed(3)} m/s`;
    if (key === "landingDistance") return `${v.toFixed(2)} m`;
    return `${v.toFixed(2)} m`;
  }
  syncPanorama() {
    const { units, time, landscape, detail } = this.app.config.panorama;
    this.el("daylight").value = time;
    this.el("landscape").value = landscape;
    this.el("detail").value = detail;
    for (const id of ["A", "B"] as const) {
      this.el("cabin" + id).value = units[id].mode;
      this.el("glass" + id).value = units[id].glass;
      this.el("glass" + id).disabled = units[id].mode === "standard";
    }
  }
  updateDesignValues() {
    this.syncPanorama();
    const c = this.app.config;
    document
      .querySelectorAll<HTMLButtonElement>("[data-key]")
      .forEach((row) => {
        const key = row.dataset.key!;
        row.querySelector<HTMLElement>("[data-value]")!.textContent =
          this.format(key, Number(c[key as keyof typeof c]));
      });
    document
      .querySelectorAll<HTMLButtonElement>("#buildingPresets [data-building]")
      .forEach((b) =>
        b.classList.toggle("active", b.dataset.building === c.buildingPreset),
      );
    for (const id of ["A", "B"]) {
      const input = this.el(`servedFloors${id}Input`);
      if (input) input.value = c.unitFloorServices[id].expression;
    }
    document
      .querySelectorAll<HTMLButtonElement>(
        "#cabinPresets [data-preset],#quickCabinPresets [data-preset]",
      )
      .forEach((b) =>
        b.classList.toggle("active", b.dataset.preset === c.cabinPreset),
      );
    document
      .querySelectorAll<HTMLButtonElement>(
        "#motionPresets [data-preset],#quickMotionPresets [data-preset]",
      )
      .forEach((b) =>
        b.classList.toggle("active", b.dataset.preset === c.motionPreset),
      );
  }
  updateValidation() {
    const r = this.app.config.validate(),
      el = this.el("validation"),
      serviceError = ["A", "B"]
        .map(
          (id) =>
            this.app.config.unitFloorServices[id].lastError &&
            `${id}号機: ${this.app.config.unitFloorServices[id].lastError}`,
        )
        .filter(Boolean)
        .join(" / ");
    el.className = "validation";
    if (serviceError) {
      el.classList.add("error");
      el.textContent = "⚠ 停止階設定: " + serviceError;
    } else if (!r.ok) {
      el.classList.add("error");
      el.textContent = "⚠ " + r.errors.join(" / ");
    } else if (r.warnings.length) {
      el.classList.add("warn");
      el.textContent = "△ " + r.warnings.join(" / ");
    } else el.textContent = "設定値は正常です。";
  }
  updatePerformance() {
    const el = this.el("perfText");
    if (el) el.textContent = `${this.app.displayFps || 0} fps / 目標30`;
  }
  updatePassengerControls() {
    const button = this.el("autoOperationToggle"),
      enabled = this.app.passengerConfig.enabled,
      stats = this.app.passengers?.stats || { waiting: 0, riding: 0, cars: {} };
    button.textContent = `自動運転：${enabled ? "ON" : "OFF"}`;
    button.classList.toggle("active", enabled);
    button.setAttribute("aria-pressed", String(enabled));
    const cars = Object.entries<{
      count: number;
      capacity: number;
      full: boolean;
    }>(stats.cars || {})
      .map(
        ([id, s]) =>
          `${id}号機 ${s.count}/${s.capacity}人${s.full ? "（満員）" : ""}`,
      )
      .join("・");
    this.el("passengerStatus").textContent =
      `待機 ${stats.waiting}人・乗車 ${stats.riding}人${cars ? `・${cars}` : ""}`;
  }
  update() {
    const a = this.app,
      e = a.elevator,
      rounded = Math.round(e.position),
      inside = a.inside,
      c = a.config;
    this.updatePassengerControls();
    this.el("playerFloor").textContent = inside
      ? `${rounded}F（かご内）`
      : `${a.playerFloor}F`;
    this.el("carFloor").textContent = `${e.position.toFixed(2)}F`;
    const labels: Record<string, string> = {
      IDLE: "待機",
      ACCELERATING: "加速中",
      CRUISING: "定速運転",
      DECELERATING: "滑らかに減速中",
      LANDING: "着床進入中",
      ARRIVAL_WAIT: "停止・戸開待ち",
      DOOR: e.doors.isOpen()
        ? "ドア全開"
        : e.doors.target
          ? "ドア開動作中"
          : "ドア閉動作中",
    };
    this.el("stateText").textContent = labels[e.state] || e.state;
    this.el("queueText").textContent =
      [
        e.target,
        ...a.calls.queue.map(
          (x: import("../control/CallController.ts").Call) => x.floor,
        ),
      ]
        .filter((x) => x != null)
        .join(", ") || "なし";
    this.el("specText").textContent =
      `${c.capacity}人・${c.motionPresets[c.motionPreset as keyof typeof c.motionPresets]?.label || "カスタム"}・${c.floors}階／${a.bank.activeId}号機 ${c.servedFloorsFor(a.bank.activeId).length}停止`;
    const aFloor = a.bank?.get("A")?.controller.position,
      bFloor = a.bank?.get("B")?.controller.position,
      activeId = a.bank?.activeId || "A",
      hallFocus = a.camera?.mode === "hall" ? a.camera.hallFocus : null;
    this.el("viewLabel").textContent = inside
      ? `${rounded}F ${activeId}号機 かご内視点`
      : hallFocus
        ? `${a.playerFloor}F ${hallFocus}号機アップ`
        : `${a.playerFloor}F 2台ホール視点`;
    this.el("carLabel").textContent = hallFocus
      ? "案内板を再タップで全体表示"
      : `A ${aFloor?.toFixed(2) ?? "-"}F / B ${bFloor?.toFixed(2) ?? "-"}F ×${a.clock.scale}`;
    this.el("indicator").textContent =
      `${activeId} ${rounded}F ${e.direction > 0 ? "▲" : e.direction < 0 ? "▼" : "■"}`;
    this.el("hallControls").hidden = inside;
    this.el("cabinControls").hidden = !inside;
    const canEnter = a.canEnter(),
      enter = this.el("enterBtn"),
      canExit = inside && e.doors.isBoardable();
    enter.disabled = !canEnter;
    enter.textContent = canEnter
      ? "かごに乗る（乗車可能）"
      : e.state === "ARRIVAL_WAIT"
        ? "停止しました・ドア待ち"
        : e.doors.target === 1
          ? "ドアが開いています…"
          : "かごに乗る";
    const quickEnter = this.el("enterQuickBtn"),
      quickExit = this.el("exitQuickBtn");
    quickEnter.hidden = inside;
    quickEnter.disabled = !canEnter;
    quickEnter.textContent = canEnter
      ? "かごに乗る"
      : "到着・ドア開を待っています";
    quickExit.hidden = !inside;
    quickExit.disabled = !canExit;
    quickExit.textContent = canExit
      ? "この階で降りる"
      : "停車・ドア開を待っています";
    this.el("exitBtn").disabled = !canExit;
    const servedHere = c.isServed(a.playerFloor);
    this.el("callUp").disabled = !servedHere || a.playerFloor === c.floors;
    this.el("callDown").disabled = !servedHere || a.playerFloor === 1;
    const hallTitle = this.el("hallServiceStatus");
    if (hallTitle)
      hallTitle.textContent = servedHere
        ? "停止階・呼出可能"
        : "通過階（呼出不可）";
    const portrait = this.el("portraitCabinControls"),
      portraitHall = this.el("portraitHallControls"),
      quickDoors = this.el("portraitDoorQuickControls");
    portrait.hidden = !inside;
    portraitHall.hidden = inside;
    if (quickDoors) {
      quickDoors.hidden = !inside || !this.el("portraitFloorSheet").hidden;
      this.el("portraitQuickOpenBtn").disabled =
        !inside || Math.abs(e.velocity) > 0.035;
      this.el("portraitQuickCloseBtn").disabled = !inside;
    }
    portraitHall
      .querySelectorAll<HTMLButtonElement>("[data-direction]")
      .forEach((button) => {
        const id =
            button.closest<HTMLElement>("[data-elevator]")!.dataset.elevator,
          direction = button.dataset.direction;
        if (
          (direction !== "up" && direction !== "down") ||
          (id !== "A" && id !== "B")
        )
          return;
        const unit = a.bank.get(id),
          zoned = c.hasDistinctServiceZones(),
          assignedId = a.dispatch.assignedTo(a.playerFloor, direction),
          active = zoned
            ? a.dispatch.isUnitCallActive(id, a.playerFloor, direction)
            : a.dispatch.isAssignmentActive(
                a.playerFloor,
                direction,
                assignedId,
              ),
          arriving =
            active &&
            unit.controller.arrivalFloor === a.playerFloor &&
            performance.now() < unit.controller.arrivalFlashUntil &&
            unit.controller.arrivalDirection === (direction === "up" ? 1 : -1);
        button.disabled =
          !c.isServed(a.playerFloor, id) ||
          (direction === "up"
            ? a.playerFloor === c.floors
            : a.playerFloor === 1);
        button.classList.toggle("active", active);
        button.classList.toggle("arriving", arriving);
      });
    if (!inside && !this.el("portraitFloorSheet").hidden)
      this.setPortraitSheet(false);
    document
      .querySelectorAll<HTMLButtonElement>(
        "#floorButtons button,#portraitFloorButtons button",
      )
      .forEach((b) => {
        const f = Number(b.dataset.floor);
        b.classList.toggle(
          "active",
          e.target === f ||
            a.calls.queue.some(
              (x: import("../control/CallController.ts").Call) => x.floor === f,
            ),
        );
      });
  }
}
