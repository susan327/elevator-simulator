import * as THREE from "three";

export type Landscape = "city" | "coast" | "mountains";
export type Daylight = "morning" | "day" | "sunset" | "night";
export type Detail = "low" | "normal" | "high";

const palettes = {
  morning: [0x5583b5, 0xffdab4, 0xfff4d4, 0x91a291, 0x667784],
  day: [0x1773ba, 0xd3edff, 0xfff9e4, 0x899980, 0x687782],
  sunset: [0x405189, 0xffb184, 0xffefb4, 0x626b60, 0x514f60],
  night: [0x040d29, 0x354c79, 0xe2eeff, 0x1a2832, 0x20283a],
};
type Block = [number, number, number, number, number, number, number];
export class Exterior {
  readonly root = new THREE.Group();
  private sky: THREE.Mesh;
  private blocks: Block[] = [];
  private seed = 724;
  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  private box(...b: Block) {
    this.blocks.push(b);
  }
  private batch(geometry: THREE.BufferGeometry, blocks: Block[]) {
    const mesh = new THREE.InstancedMesh(
      geometry,
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      blocks.length,
    );
    const m = new THREE.Matrix4();
    blocks.forEach(([x, y, z, w, h, d, c], i) => {
      mesh.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, y, z));
      mesh.setColorAt(i, new THREE.Color(c));
    });
    this.root.add(mesh);
  }
  constructor(
    readonly scene: THREE.Scene,
    readonly landscape: Landscape,
    readonly time: Daylight,
    readonly detail: Detail,
  ) {
    const [top, horizon, sun, ground, road] = palettes[time];
    scene.fog = new THREE.FogExp2(horizon, 0.0034);
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(850, 40, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          zenith: { value: new THREE.Color(top) },
          mist: { value: new THREE.Color(horizon) },
          sun: { value: new THREE.Color(sun) },
          altitude: {
            value: time === "day" ? 0.32 : time === "night" ? 0.22 : 0.095,
          },
          night: { value: time === "night" },
        },
        vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 ray;uniform vec3 zenith,mist,sun;uniform float altitude;uniform bool night;
      void main(){
        vec3 dir=normalize(ray);
        float h=clamp(dir.y,0.,1.);
        vec3 sky=mix(mist,zenith,pow(h,.52));
        float dist=distance(dir,normalize(vec3(-.16,altitude,-1.)));
        sky+=sun*(.34*exp(-dist*9.)+1.-smoothstep(.027,.030,dist));
        if(night&&h>.05){vec2 cell=floor(dir.xy*380.); sky+=vec3(.44)*step(.9985,fract(sin(dot(cell,vec2(47.12,73.57)))*41235.));}
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
      }),
    );
    this.sky.renderOrder = -10;
    this.root.add(this.sky);
    const dark = time === "night";
    this.box(0, -0.15, -25, 780, 0.11, 2, dark ? 0x343550 : 0xb2afa5);
    this.box(0, -0.36, 0, 1450, 0.4, 1450, ground);
    this.box(0, -0.08, -7, 780, 0.16, 14, dark ? 0x354251 : 0xb2afa5);
    this.box(0, -0.12, -19, 780, 0.12, 11, road);
    for (const z of [-14, -24])
      this.box(0, -0.049, z, 780, 0.01, 0.1, 0xd5d5cc);
    for (let x = -100; x < 100; x += 6)
      this.box(x, -0.047, -19, 3, 0.015, 0.12, 0xf6e6b1);
    for (let i = 0; i < 10; i++)
      this.box(6, -0.048, -14.6 - i, 4, 0.018, 0.55, 0xeae6db);
    for (let x = -60; x <= 60; x += 2)
      this.box(x, 0.002, -7, 0.022, 0.005, 13.5, 0x777976);
    for (let z = -2; z >= -12; z -= 2)
      this.box(0, 0.003, z, 122, 0.005, 0.025, 0x777976);
    const leaves: Block[] = [];
    for (let x = -76; x < 77; x += 9) {
      const h = 3 + this.random() * 2;
      this.box(x, 0.18, -10, 2.4, 0.36, 2.4, dark ? 0x252733 : 0x736c63);
      this.box(x, h / 2, -10, 0.3, h, 0.3, dark ? 0x241f2b : 0x63473a);
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4;
        leaves.push([
          x + Math.cos(a),
          h + this.random() * 1.3,
          -10 + Math.sin(a),
          1.6,
          1.8,
          1.6,
          dark ? 0x172932 : [0x477349, 0x39644c, 0x77934d][i % 3],
        ]);
      }
      this.box(x + 2, 2.5, -12, 0.1, 5, 0.1, 0x444955);
      this.box(x + 2, 5, -12, 0.65, 0.17, 0.45, dark ? 0xffdfa7 : 0xdfded5);
    }
    this.batch(new THREE.DodecahedronGeometry(1), leaves);
    for (const x of [-31, -17, -5, 13, 28, 45]) {
      const z = x % 2 === 0 ? -16 : -21;
      this.box(
        x,
        0.5,
        z,
        4.2,
        0.82,
        1.75,
        dark ? 0x343550 : x > 0 ? 0x9b5246 : 0xd0d7d7,
      );
      this.box(x, 1.17, z, 2.6, 0.58, 1.68, 0x324250);
      for (const sign of [-1, 1]) {
        this.box(x + sign * 1.34, 0.3, z, 0.67, 0.67, 1.81, 0x252634);
        this.box(x + 2.13, 0.67, z + sign * 0.6, 0.08, 0.18, 0.3, 0xffecbc);
      }
    }
    this.skyline();
    this.batch(new THREE.BoxGeometry(), this.blocks);
    this.blocks = [];
    scene.add(this.root);
  }
  private ridges() {
    const coast = this.landscape === "coast";
    const count = this.detail === "low" ? 48 : 120;
    for (let layer = 0; layer < 3; layer++) {
      const points: number[] = [],
        faces: number[] = [];
      const z = (coast ? -225 : -125) - layer * 85;
      const c =
        this.time === "night"
          ? [0x142438, 0x182b40, 0x2f354d]
          : this.time === "sunset"
            ? [0x483d54, 0x806479, 0x976a73]
            : [0x2c5846, 0x46685f, 0x4c6980];
      for (let i = 0; i <= count; i++) {
        const u = i / count - 0.5,
          x = u * 950;
        const shape =
          0.5 +
          0.16 * Math.sin(u * 21 + layer * 3) +
          0.18 * Math.sin(u * 37 + layer) +
          0.055 * Math.cos(u * 137) +
          this.random() * 0.05;
        const h = coast
          ? Math.max(0, shape * 65 - 28 + Math.abs(u) * 85)
          : shape * (75 + layer * 68) + layer * 17;
        const j = points.length / 3;
        points.push(
          x,
          -1,
          z + 40,
          x,
          h * 0.57,
          z + 12 + this.random() * 19,
          x,
          h,
          z,
        );
        if (i)
          faces.push(
            j - 3,
            j,
            j + 1,
            j + 1,
            j - 2,
            j - 3,
            j - 2,
            j + 1,
            j + 2,
            j + 2,
            j - 1,
            j - 2,
          );
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(points, 3),
      );
      geometry.setIndex(faces);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshLambertMaterial({
          color: c[layer],
          flatShading: true,
          side: THREE.DoubleSide,
        }),
      );
      this.root.add(mesh);
    }
    if (!coast) {
      const grove: Block[] = [];
      for (let i = 0; i < (this.detail === "low" ? 220 : 780); i++) {
        const x = this.random() * 350 - 175,
          z = -42 - this.random() * 115;
        if (Math.abs(x) < 7 || (z > -90 && Math.abs(x) < 55)) continue;
        const h = 4 + this.random() * 16;
        grove.push([
          x,
          h / 2,
          z,
          2.5,
          h,
          2.5,
          this.time === "night" ? 0x142530 : i % 2 ? 0x2e5645 : 0x406951,
        ]);
      }
      this.batch(new THREE.ConeGeometry(1, 1, 5), grove);
    }
  }
  private skyline() {
    const night = this.time === "night",
      evening = this.time === "sunset";
    const towers: Block[] = [],
      rows = { low: 5, normal: 9, high: 14 }[this.detail];
    const colors = night
      ? [0x172339, 0x26344c, 0x121c2b]
      : evening
        ? [0x7c6872, 0xab8581, 0x635e75]
        : [0x778797, 0xcbc7bd, 0x9ba9b7, 0x6e8899, 0xb5bbbd];
    const tower = (x: number, z: number, w: number, h: number, d: number) => {
      const c = colors[Math.floor(this.random() * colors.length)];
      towers.push([x, h / 2, z, w, h, d, c]);
      this.box(x, h + 0.8, z, w * 0.5, 1.6, d * 0.45, c);
      if (this.detail !== "low") {
        this.box(x - w * 0.2, h + 2.1, z, 0.12, 4, 0.12, 0x454450);
        this.box(
          x + w * 0.3,
          h + 0.35,
          z + d * 0.32,
          w * 0.21,
          0.7,
          d * 0.19,
          night ? 0x354158 : 0xc5cac9,
        );
      }
    };
    for (let r = 0; r < rows; r++) {
      const z = -36 - r * 28;
      for (let col = -r - 4; col <= r + 4; col++) {
        const x = col * 24 + (r % 2) * 12 + this.random() * 4 - 2;
        if (
          Math.abs(x) < 12 ||
          Math.abs(x - 48) < 9 ||
          Math.abs(x + 0.16 * z) < 11 ||
          Math.abs(x + z * 0.08) < 10
        )
          continue;
        if (this.landscape === "coast" && (x < 55 || r < 2)) continue;
        if (this.landscape === "mountains" && (r > 2 || this.random() < 0.5))
          continue;
        const h =
          this.landscape === "mountains"
            ? 5 + this.random() * 9
            : r < 2
              ? 8 + this.random() * 16
              : 14 + this.random() * (35 + Math.min(95, r * 13));
        tower(x, z, 12 + this.random() * 8, h, 12 + this.random() * 7);
      }
    }
    if (this.landscape === "city") {
      for (let i = -21; i <= 21; i++) {
        tower(i * 23, -408, 19, 38 + this.random() * 122, 21);
      }
      for (const sign of [-1, 1])
        for (let i = 0; i < rows; i++) {
          tower(sign * (34 + i * 26), 7, 17, 12 + this.random() * 34, 15);
        }
      for (let i = 0; i < rows; i++) {
        this.box(
          0,
          -0.107,
          -50 - i * 28,
          620,
          0.1,
          7,
          night ? 0x1b1a29 : 0x58636e,
        );
      }
      for (const sign of [-1, 1])
        for (let i = 0; i < 28; i++) {
          const z = -28 - i * 6;
          this.box(sign * 6.6, 2.1, z, 0.14, 4.2, 0.14, 0x404754);
          this.box(
            sign * 6.6,
            4.2,
            z,
            0.5,
            0.32,
            0.45,
            night || evening ? 0xffd185 : 0xaeb5bd,
          );
          this.box(
            sign * (2 + this.random() * 2),
            0.47,
            z,
            1.9,
            0.9,
            3.6,
            i % 2 ? 0x70869b : 0xa7a5a7,
          );
          this.box(sign * 6.6, 0.025, z, 0.2, 0.04, 6, 0xa8a8a8);
        }
      this.box(0, -0.08, -200, 13, 0.09, 350, night ? 0x1b1a29 : 0x58636e);
      for (let z = -27; z > -240; z -= 6)
        this.box(0, -0.025, z, 0.13, 0.02, 3, 0xfce9b4);
      // 展望デッキと赤白のアンテナを備えた電波塔
      for (let i = 0; i < 26; i++) {
        const w = 10 * (1 - i / 26) ** 2 + 1,
          c = i % 6 < 3 ? 0xd74b32 : 0xffead6;
        for (const sign of [-1, 1])
          this.box(12 + w * sign, i * 5 + 2.5, -174, 1.3, 5.2, 1.4, c);
        this.box(12, i * 5, -174, 2 * w, 0.55, 1.3, c);
        for (const side of [-1, 1])
          for (let j = 0; j < 8; j++)
            this.box(
              12 + side * w * (j / 4 - 1),
              i * 5 + j * 0.625,
              -174,
              w * 0.28,
              0.76,
              0.8,
              c,
            );
      }
      for (const y of [81, 117])
        this.box(12, y, -174, y === 81 ? 14 : 8, 5, 8, 0xffbb76);
      for (let i = 0; i < 8; i++)
        this.box(
          12,
          132 + 4 * i,
          -174,
          1.2,
          4,
          1.2,
          i % 2 ? 0xff6743 : 0xf8ebe5,
        );
    }
    if (this.landscape === "coast") {
      this.box(
        -220,
        -0.09,
        -350,
        540,
        0.1,
        648,
        night ? 0x102d4b : evening ? 0x826b81 : 0x3288a6,
      );
      for (let i = 0; i < 420; i++) {
        const z = 30 + this.random() * 270,
          x = (this.random() - 0.5) * z * 1.9;
        this.box(
          x,
          -0.03,
          -z,
          this.random() * 6 + 0.4,
          0.008,
          0.22,
          Math.abs(x + 0.16 * z) < 0.06 * z
            ? 0xffdaa1
            : night
              ? 0x265074
              : 0x80b3bf,
        );
      }
      for (const x of [-32, 16, 34]) {
        this.box(x, 1, -96 + x, 9, 1.8, 3, 0x394c5d);
        this.box(x, 2.4, -96 + x, 4, 1, 2, 0xf8f2dd);
        this.box(x, 5, -96 + x, 0.16, 6, 0.16, 0xf8f2dd);
      }
    }
    if (this.landscape !== "city") {
      this.ridges();
    }
    const geo = new THREE.BoxGeometry();
    const material = new THREE.ShaderMaterial({
      uniforms: {
        lights: { value: night ? 0.78 : evening ? 0.45 : 0.035 },
        haze: { value: new THREE.Color(palettes[this.time][1]) },
      },
      vertexShader: `varying vec3 pos,n,c;void main(){
        vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
        pos=world.xyz;n=normal;c=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
      fragmentShader: `varying vec3 pos,n,c;uniform vec3 haze;uniform float lights;
      void main(){
        float d=distance(pos,cameraPosition);
        vec3 col=c*(.74+.26*n.y+.17*n.x);
        if(abs(n.y)<.5){
          vec2 grid=vec2((abs(n.z)>.5?pos.x:pos.z)*.52,pos.y*.31);
          vec2 uv=fract(grid);
          float lit=fract(sin(dot(floor(grid),vec2(12.47,7.13)))*5182.);
          vec3 windowColor=lit<lights?mix(vec3(.95,.55,.19),vec3(.68,.85,1.),step(.33,lit)):mix(col*.34,haze,.13+.19*uv.y);
          vec2 aa=clamp(fwidth(grid),.001,.22);vec2 win=1.-smoothstep(vec2(.41,.30)-aa,vec2(.41,.30)+aa,abs(uv-.5));float mask=win.x*win.y;
          col=mix(col,windowColor,mask);
        }
        gl_FragColor=vec4(mix(col,haze,1.-exp(-.00001156*d*d)),1.);
        #include <colorspace_fragment>
      }`,
    });
    const mesh = new THREE.InstancedMesh(geo, material, towers.length);
    towers.forEach(([x, y, z, w, h, d, c], i) => {
      mesh.setMatrixAt(
        i,
        new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z),
      );
      mesh.setColorAt(i, new THREE.Color(c));
    });
    this.root.add(mesh);
  }
  follow(camera: THREE.Camera) {
    this.sky.position.copy(camera.position);
  }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
  }
}
