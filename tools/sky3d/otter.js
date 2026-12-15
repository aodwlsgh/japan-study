// 3D 달콩이 (조개를 든 아기 수달) + 꾸미기 아이템 + 배경. 모두 오리지널 모양.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const C = {
  fur: '#80583b',
  furDark: '#6b472f',
  furLight: '#6e4a31',
  cream: '#f1e1cf',
  dark: '#2a1a12',
  pink: '#ff9a8b',
  shell: '#f58fab',
}

/** 털결: 짧은 선을 잔뜩 그린 그림을 울퉁불퉁 지도(bump)로 써서 털 느낌을 낸다 */
let FUR_BUMP = null
function furBump() {
  if (FUR_BUMP) return FUR_BUMP
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const x = c.getContext('2d')
  x.fillStyle = '#808080'
  x.fillRect(0, 0, 512, 512)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 9000; i++) {
    const px = rnd() * 512, py = rnd() * 512, len = 3 + rnd() * 6, a = Math.PI / 2 + (rnd() - 0.5) * 0.7
    const v = 90 + rnd() * 90
    x.strokeStyle = `rgb(${v},${v},${v})`
    x.lineWidth = 0.8 + rnd() * 0.9
    x.beginPath()
    x.moveTo(px, py)
    x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len)
    x.stroke()
  }
  FUR_BUMP = new THREE.CanvasTexture(c)
  FUR_BUMP.wrapS = FUR_BUMP.wrapT = THREE.RepeatWrapping
  FUR_BUMP.repeat.set(5, 5)
  return FUR_BUMP
}
const fur = (color, len = 0.075) => {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.8, sheen: 0.7, sheenColor: new THREE.Color('#cfa27c'), sheenRoughness: 0.45, bumpMap: furBump(), bumpScale: 0.4 })
  m.userData.fur = len
  return m
}
const creamM = () => {
  const m = new THREE.MeshPhysicalMaterial({ color: C.cream, roughness: 0.82, sheen: 1, sheenColor: new THREE.Color('#fff4e6'), sheenRoughness: 0.45, bumpMap: furBump(), bumpScale: 0.25 })
  m.userData.fur = 0.04
  return m
}

/* ---------- 복슬복슬 털: 얇은 껍질 여러 겹을 겹쳐 털 가닥을 만든다 (shell fur) ---------- */
const FUR_LAYERS = 18
const FUR_DENSITY = 70 // 1칸(월드 단위)에 털 가닥 수
function shellMat(base, h, len, den, face) {
  const m = base.clone()
  m.bumpMap = null
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uH = { value: h }
    sh.uniforms.uLen = { value: len }
    sh.uniforms.uDen = { value: den }
    sh.uniforms.uFace = { value: face }
    sh.vertexShader = 'uniform float uH; uniform float uLen; uniform float uFace; varying vec3 vBase; varying vec3 vONrm;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vBase = position;
        vONrm = normalize(objectNormal);
        float fl = uLen * mix(1.0, 0.1, uFace * smoothstep(0.25, 0.6, vONrm.z) * (1.0 - smoothstep(0.3, 0.55, vONrm.y)));
        transformed += vONrm * fl * uH;
        transformed.y -= fl * uH * uH * 0.35;`)
    sh.fragmentShader = `uniform float uH; uniform float uDen; varying vec3 vBase; varying vec3 vONrm;
      float furHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
` + sh.fragmentShader.replace('void main() {', `void main() {
        vec3 q = vBase * uDen;
        vec3 cell = floor(q);
        vec3 jit = vec3(furHash(cell + 17.1), furHash(cell + 31.7), furHash(cell + 5.3)) - 0.5;
        vec3 f = fract(q) - 0.5 - jit * 0.5;
        vec3 n = normalize(vONrm);
        vec3 t = f - n * dot(f, n);
        float L = 0.45 + 0.55 * furHash(cell);
        if (uH > L) discard;
        if (length(t) > 0.62 * (1.0 - uH / L)) discard;`).replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(0.7, 1.1, uH);`)
  }
  m.customProgramCacheKey = () => 'fur-shell'
  return m
}
/** 털 재질을 쓴 모든 덩어리에 털 껍질을 씌운다 */
function addFur(root) {
  const list = []
  root.traverse((m) => m.isMesh && m.material.userData && m.material.userData.fur && !m.userData.shell && list.push(m))
  for (const m of list) {
    m.geometry.computeBoundingSphere()
    const sc = (Math.abs(m.scale.x) + Math.abs(m.scale.y) + Math.abs(m.scale.z)) / 3
    if (m.geometry.boundingSphere.radius * sc < 0.1) continue // 아주 작은 점에는 털을 안 씌운다
    const base = m.material
    const len = (m.userData.furLen ?? base.userData.fur) / sc
    const root0 = base.clone()
    root0.color = base.color.clone().multiplyScalar(0.7) // 털 뿌리 쪽은 그늘져서 어둡다
    m.material = root0
    for (let i = 1; i <= FUR_LAYERS; i++) {
      const sh = new THREE.Mesh(m.geometry, shellMat(base, i / FUR_LAYERS, len, FUR_DENSITY * sc, m.userData.face ? 1 : 0))
      sh.userData.shell = true
      sh.castShadow = false
      sh.receiveShadow = true
      m.add(sh)
    }
  }
}
const gloss = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, ...extra })

const HEAD = { c: new THREE.Vector3(0, 2.86, 0.05), r: new THREE.Vector3(1.38, 1.2, 1.24) }
const TOPY = HEAD.c.y + HEAD.r.y

/** 머리 겉면의 한 점(x, y 위치)과 그 방향 */
export function onHead(x, y, lift = 0) {
  const dx = x / HEAD.r.x
  const dy = (y - HEAD.c.y) / HEAD.r.y
  const dz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy))
  const p = new THREE.Vector3(x, y, HEAD.c.z + dz * HEAD.r.z)
  const n = new THREE.Vector3(dx / HEAD.r.x, dy / HEAD.r.y, dz / HEAD.r.z).normalize()
  return { p: p.add(n.clone().multiplyScalar(lift)), n }
}
function faceTo(mesh, n) {
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
}

function sphere(g, r, mat, pos, scale = [1, 1, 1], seg = 48) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat)
  m.position.copy(pos instanceof THREE.Vector3 ? pos : new THREE.Vector3(...pos))
  m.scale.set(...scale)
  m.castShadow = m.receiveShadow = true
  g.add(m)
  return m
}

function scallop() {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  const R = 0.5
  s.moveTo(0, -0.08)
  const n = 7
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (0.12 + (0.76 * i) / n)
    const a2 = Math.PI * (0.12 + (0.76 * (i + 0.5)) / n)
    const p = [Math.cos(a) * R, Math.sin(a) * R]
    if (i === 0) s.lineTo(...p)
    else s.quadraticCurveTo(Math.cos(a - (0.38 * Math.PI) / n) * R * 1.12, Math.sin(a - (0.38 * Math.PI) / n) * R * 1.12, ...p)
    void a2
  }
  s.lineTo(0, -0.08)
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4, curveSegments: 16 })
  geo.translate(0, -0.18, 0)
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: C.shell, roughness: 0.35, clearcoat: 0.6, sheen: 0.4, sheenColor: new THREE.Color('#ffd6e2') }))
  m.castShadow = true
  g.add(m)
  const rib = new THREE.MeshPhysicalMaterial({ color: '#ffc3d3', roughness: 0.4 })
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.2 + (0.6 * i) / 5)
    const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.34, 4, 8), rib)
    c.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2 - 0.18, 0.14)
    c.rotation.z = a - Math.PI / 2
    g.add(c)
  }
  const hinge = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.1, 0.12, 2, 0.04), m.material)
  hinge.position.set(0, -0.27, 0.06)
  g.add(hinge)
  return g
}

/**
 * 화면마다 어울리는 자세.
 * yaw: 몸을 돌리는 정도(+ = 보는 사람 기준 오른쪽), head: 고개 [끄덕(x), 돌리기(y), 갸웃(z)]
 */
export const POSES = {
  front: { yaw: 0, head: [0, 0, 0], arms: 'hold' }, // 홈·마이: 정면을 보고 인사
  point: { yaw: 0.6, head: [0.05, -0.3, 0.05], arms: 'point' }, // 학습·코치: 오른쪽을 가리키며 설명
  shop: { yaw: -0.12, head: [0.02, 0.1, 0.17], arms: 'wave' }, // 상점: 고개 갸웃 + 손 흔들며 뽐내기
  cheer: { yaw: 0, head: [-0.1, 0, 0], arms: 'cheer' }, // 결과: 만세
  read: { yaw: 0, head: [0.1, 0, 0.1], arms: 'read' }, // 리뷰: 책을 펴 들고 공부 중
}
const NECK = new THREE.Vector3(0, 2.05, 0.05)
const HEAD_SCALE = 0.88 // 머리를 조금 작게 (몸이 길쭉한 수달 비율)
const NECK_LIFT = 0.55
function headPivot(inner, pose) {
  const pivot = new THREE.Group()
  pivot.position.copy(NECK)
  pivot.position.y += NECK_LIFT
  pivot.scale.setScalar(HEAD_SCALE)
  inner.position.copy(NECK).negate()
  pivot.add(inner)
  pivot.rotation.set(pose.head[0], pose.head[1], pose.head[2], 'YXZ')
  return pivot
}
function limb(g, mat, a, b, r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
  const d = B.clone().sub(A)
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, d.length() - r), 8, 24), mat)
  m.position.copy(A).add(B).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
  m.castShadow = m.receiveShadow = true
  g.add(m)
}
/** 꾸미기 아이템을 그 자세의 머리 위치에 맞춘다 */
export function posedAccessory(item, poseName = 'front', faceYaw = 0) {
  const pose = POSES[poseName]
  const g = new THREE.Group()
  if (item.userData.body) {
    g.add(item)
  } else {
    const H = new THREE.Group()
    H.add(item)
    g.add(headPivot(H, pose))
  }
  g.rotation.y = faceYaw + pose.yaw
  return g
}

function smooth(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}
/** 몸통 겉면에서 (x, y) 위치의 앞쪽 z 값 (pearBody와 같은 식) */
function bodyZ(x, y) {
  const uy = Math.max(-1, Math.min(1, (y - 1.38) / 1.34))
  const widen = 1 + 0.2 * (1 - smooth(-0.9, 0.45, uy))
  const ux = x / (1.02 * widen)
  return 0.95 * widen * Math.sqrt(Math.max(0, 1 - uy * uy - ux * ux))
}
/** 몸통: 공 하나를 아래가 통통한 서양배 모양으로 빚는다 (공 두 개를 겹치면 이음매 줄이 보여서) */
function pearBody(g, mat) {
  const geo = new THREE.SphereGeometry(1, 192, 140)
  const P = geo.attributes.position, cols = []
  const brown = new THREE.Color(C.fur), cream = new THREE.Color(C.cream), c = new THREE.Color()
  for (let i = 0; i < P.count; i++) {
    const ux = P.getX(i), uy = P.getY(i), uz = P.getZ(i)
    const widen = 1 + 0.2 * (1 - smooth(-0.9, 0.45, uy)) // 아래쪽이 더 통통
    const x = ux * 1.02 * widen, y = 1.38 + uy * 1.34, z = uz * 0.95 * widen
    P.setXYZ(i, x, y, z)
    const rx = 0.6 + 0.12 * smooth(2.6, 1.2, y)
    const d = Math.pow(x / rx, 2) + Math.pow((y - 1.6) / 1.45, 2)
    const w = (1 - smooth(0.82, 0.98, d)) * smooth(0.25, 0.5, uz)
    c.copy(brown).lerp(cream, w)
    cols.push(c.r, c.g, c.b)
  }
  geo.computeVertexNormals()
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = m.receiveShadow = true
  m.userData.furLen = 0.09
  g.add(m)
  return m
}

/** 달콩이 몸 + 얼굴. mood: normal | happy | sad */
export function otter(mood = 'normal', poseName = 'front', faceYaw = 0) {
  const pose = POSES[poseName]
  const g = new THREE.Group()
  const F = fur(C.fur), FD = fur(C.furDark), FL = fur(C.furLight), CR = creamM()
  const dark = gloss(C.dark)
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' })

  // 꼬리: 진짜 수달처럼 뿌리는 굵고 끝으로 갈수록 가늘어지는 일자 꼬리 (뒤쪽 바닥에 쭉 뻗음)
  {
    const L = 2.0
    const prof = []
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      const r = 0.36 * Math.pow(1 - t, 0.75) * (1 - Math.pow(1 - t, 14) * 0.08) + 0.045
      prof.push(new THREE.Vector2(r, t * L))
    }
    prof.unshift(new THREE.Vector2(0, -0.02))
    prof.push(new THREE.Vector2(0, L + 0.05))
    const tg = new THREE.LatheGeometry(prof, 40)
    const tail = new THREE.Mesh(tg, F)
    tail.scale.set(1, 1, 0.82)
    const dir = new THREE.Vector3(0.82, -0.12, -0.56).normalize()
    tail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    tail.position.set(0.32, 0.5, -0.5)
    tail.castShadow = tail.receiveShadow = true
    g.add(tail)
  }
  // 몸 (배 아래가 통통한 서양배 모양)
  // 배는 따로 붙이지 않고 몸 색을 부드럽게 크림색으로 물들인다 (경계가 자연스럽게)
  const BODY = fur('#ffffff')
  BODY.vertexColors = true
  pearBody(g, BODY)
  // 발 + 발바닥 점
  for (const s of [-1, 1]) {
    sphere(g, 0.34, FL, [s * 0.5, 0.18, 0.55], [1.0, 0.55, 1.32])
    for (let k = -1; k <= 1; k++) sphere(g, 0.06, fur('#5e3a24'), [s * 0.5 + k * 0.12, 0.2, 0.98], [1, 0.8, 0.6], 16)
  }
  // 머리 (목을 중심으로 돌릴 수 있게 따로 묶음)
  const H = new THREE.Group()
  {
    const geo = new THREE.SphereGeometry(1, 128, 96)
    const P = geo.attributes.position, cols = []
    const brown = new THREE.Color(C.fur), cream = new THREE.Color(C.cream), c = new THREE.Color()
    for (let i = 0; i < P.count; i++) {
      const ux = P.getX(i), uy = P.getY(i), uz = P.getZ(i)
      // 경계선: 눈 바로 밑을 지나고, 옆으로 갈수록 살짝 올라간다
      const edge = -0.1 + 0.12 * ux * ux
      const w = (1 - smooth(edge - 0.1, edge + 0.06, uy)) * smooth(-0.15, 0.3, uz)
      c.copy(brown).lerp(cream, w)
      cols.push(c.r, c.g, c.b)
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
    const HM = fur('#ffffff')
    HM.vertexColors = true
    const head = new THREE.Mesh(geo, HM)
    head.position.copy(HEAD.c)
    head.scale.set(HEAD.r.x, HEAD.r.y, HEAD.r.z)
    head.castShadow = head.receiveShadow = true
    head.userData.face = true
    head.userData.furLen = 0.085
    H.add(head)
  }
  // 귀
  for (const s of [-1, 1]) {
    // 머리 옆 위쪽에서 밖으로 톡 튀어나온 동그란 귀 (앞을 보고 서 있어서 정면에서도 잘 보인다)
    const e = onHead(s * 1.14, 3.44, 0.06)
    const look = new THREE.Vector3(s * 0.45, 0.2, 0.87).normalize()
    const ear = sphere(H, 0.27, FD, e.p, [1, 0.92, 0.5], 40)
    faceTo(ear, look)
    ear.userData.furLen = 0.03
    ear.userData.ear = true
    // 귓속: 짙은 갈색 (털 없이 매끈하게)
    const inner = sphere(H, 0.15, new THREE.MeshPhysicalMaterial({ color: '#3f271c', roughness: 0.7 }), e.p.clone().add(look.clone().multiplyScalar(0.15)).add(new THREE.Vector3(s * -0.02, -0.03, 0)), [1, 0.85, 0.3], 32)
    faceTo(inner, look)
    inner.userData.ear = true
  }
  // 얼굴 아래 크림색: 볼 두 개 + 턱
  for (const s of [-1, 1]) {
    const ch = onHead(s * 0.34, 2.5, -0.22)
    sphere(H, 0.44, CR, ch.p, [1.05, 0.82, 0.78])
    // 수염 점
    for (let k = 0; k < 3; k++) {
      const w = onHead(s * (0.38 + k * 0.1), 2.58 - (k % 2) * 0.08, 0.16)
      sphere(H, 0.022, gloss('#5a3c2c'), w.p, [1, 1, 1], 12)
    }
    // 수염: 볼에서 바깥으로 뻗은 가는 털 3가닥
    const whiskerM = new THREE.MeshPhysicalMaterial({ color: '#e9ddd0', roughness: 0.6 })
    for (let k = 0; k < 3; k++) {
      const from = onHead(s * 0.6, 2.64 - k * 0.08, 0.14).p
      const to = from.clone().add(new THREE.Vector3(s * (0.62 - k * 0.06), 0.1 - k * 0.13, -0.04 + k * 0.02))
      limb(H, whiskerM, from.toArray(), to.toArray(), 0.009)
      H.children[H.children.length - 1].castShadow = false // 가는 수염 그림자가 가슴에 줄무늬로 생기지 않게
    }
  }
  sphere(H, 0.36, CR, onHead(0, 2.34, -0.2).p, [1.1, 0.8, 0.85])
  // 코 (반짝이는 둥근 세모)
  const nz = onHead(0, 2.7, 0.08)
  const nose = sphere(H, 0.17, gloss('#3a2219'), nz.p, [1.35, 0.92, 0.85])
  faceTo(nose, nz.n)
  sphere(H, 0.04, white, nz.p.clone().add(new THREE.Vector3(-0.07, 0.05, 0.13)), [1.4, 0.8, 0.5], 12)
  // 볼 터치
  const blushM = new THREE.MeshPhysicalMaterial({ color: '#f59a9a', roughness: 0.8, transparent: true, opacity: mood === 'sad' ? 0.4 : 0.62 })
  for (const s of [-1, 1]) {
    const b = onHead(s * 0.86, 2.7, 0.06)
    const bl = sphere(H, 0.2, blushM, b.p, [1.1, 0.62, 0.22])
    faceTo(bl, b.n)
  }
  // 눈
  for (const s of [-1, 1]) {
    const e = onHead(s * 0.54, 3.0, 0.02)
    {
      const tall = mood === 'sad' ? 1.0 : 1.1
      const eye = sphere(H, 0.2, gloss('#170d08'), e.p, [0.9, tall, 0.6])
      faceTo(eye, e.n)
      const hl = e.p.clone().add(e.n.clone().multiplyScalar(0.12))
      sphere(H, 0.07, white, hl.clone().add(new THREE.Vector3(-0.06, 0.08, 0)), [1, 1, 0.5], 16)
      sphere(H, 0.032, white, hl.clone().add(new THREE.Vector3(0.07, -0.07, 0)), [1, 1, 0.5], 12)
    }
    if (mood === 'sad') {
      const br = onHead(s * 0.54, 3.27, 0.02)
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.22, 4, 8), dark)
      brow.position.copy(br.p)
      // 슬픈 눈썹: 가운데 쪽(코 쪽) 끝이 올라간 八자 모양
      brow.rotation.z = Math.PI / 2 - s * 0.35
      H.add(brow)
    }
  }
  // 입
  const m = onHead(0, 2.52, 0.04)
  if (mood === 'happy') {
    const open = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), gloss('#7a2c25'))
    open.position.copy(m.p).add(new THREE.Vector3(0, 0.03, 0))
    open.scale.set(1.15, 0.95, 0.5)
    open.rotation.x = -0.25
    H.add(open)
    sphere(H, 0.12, new THREE.MeshPhysicalMaterial({ color: '#f08a92', roughness: 0.5 }), m.p.clone().add(new THREE.Vector3(0, -0.11, 0.04)), [1.15, 0.6, 0.6], 20)

  } else if (mood === 'sad') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 12, 24, Math.PI), dark)
    arc.position.copy(m.p).add(new THREE.Vector3(0, -0.08, 0))
    faceTo(arc, m.n)
    H.add(arc)
    // 눈물
    const t = onHead(-0.56, 2.8, 0.06)
    sphere(H, 0.07, gloss('#7cc8ff', { transparent: true, opacity: 0.9 }), t.p, [0.9, 1.4, 0.7], 16)
  } else {
    for (const s of [-1, 1]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 12, 24, Math.PI), dark)
      arc.position.copy(m.p).add(new THREE.Vector3(s * 0.085, 0, 0))
      arc.rotation.z = Math.PI
      faceTo(arc, m.n)
      arc.rotateZ(Math.PI)
      H.add(arc)
    }
  }
  // 팔 + 조개 (자세에 따라 다르게). 몸이 길어져서 팔 높이를 함께 올린다
  const A = new THREE.Group()
  A.position.y = 0.42
  g.add(A)
  const arms = mood === 'sad' && pose.arms === 'point' ? 'hold' : pose.arms
  const holdArm = (side) => {
    // 좌표는 몸 기준(월드)으로 계산하고, 팔 묶음(A)이 올라간 만큼 빼서 넣는다
    const up = A.position.y
    const sy = 2.36, py = 1.8
    // 털(약 0.09) 위로 올라오게 몸 겉면보다 조금 앞에 둔다
    const shoulder = [side * 0.52, sy - up, bodyZ(0.52, sy) + 0.04]
    const elbow = [side * 0.52, 2.02 - up, bodyZ(0.52, 2.02) + 0.12]
    const paw = [side * 0.24, py - up, bodyZ(0.24, py) + 0.24]
    limb(A, F, shoulder, elbow, 0.16)
    limb(A, F, elbow, paw, 0.15)
    sphere(A, 0.17, FL, [paw[0], paw[1] - 0.01, paw[2] + 0.04], [1, 0.85, 0.85])
  }
  const raisedArm = (side, paw) => {
    const sh = [side * 0.68, 1.9, 0.32]
    limb(A, F, sh, paw, 0.2)
    const pw = sphere(A, 0.22, FL, paw, [1, 1, 1])
    pw.scale.set(1, 1.05, 0.9)
    // 손바닥 젤리 (분홍빛)
    sphere(A, 0.09, new THREE.MeshPhysicalMaterial({ color: '#d98b7a', roughness: 0.6 }), new THREE.Vector3(...paw).add(new THREE.Vector3(0, 0, 0.18)), [1, 1, 0.5], 16)
  }
  const sh = scallop()
  if (arms === 'hold') {
    holdArm(-1)
    holdArm(1)
    sh.position.set(0, 1.42, bodyZ(0, 1.84) + 0.2)
    sh.rotation.x = -0.3
  } else if (arms === 'point') {
    // 오른쪽(보는 사람 기준)을 가리키며 설명하는 손 + 다른 손은 조개
    holdArm(-1)
    raisedArm(1, [1.72, 2.3, 0.82])
    sh.position.set(-0.1, 1.42, bodyZ(0.1, 1.84) + 0.2)
    sh.rotation.set(-0.35, 0, 0.12)
  } else if (arms === 'wave') {
    // 한 손 흔들기 + 다른 손은 조개
    holdArm(1)
    raisedArm(-1, [-1.62, 2.55, 0.85])
    sh.position.set(0.1, 1.42, bodyZ(0.1, 1.84) + 0.2)
    sh.rotation.set(-0.35, 0, -0.12)
  } else if (arms === 'read') {
    // 두 손으로 펼친 책을 가슴 앞에 들고 있다 (조개 대신 책)
    const up = A.position.y
    const bk = book()
    const by = 1.82, bz = bodyZ(0, by) + 0.36
    bk.position.set(0, by - up, bz)
    bk.rotation.x = -0.42
    A.add(bk)
    for (const side of [-1, 1]) {
      const shoulder = [side * 0.55, 2.34 - up, bodyZ(0.55, 2.34) + 0.03]
      const elbow = [side * 0.68, 1.95 - up, bodyZ(0.68, 1.95) + 0.12]
      const paw = [side * 0.6, by - 0.12 - up, bz + 0.1]
      limb(A, F, shoulder, elbow, 0.16)
      limb(A, F, elbow, paw, 0.15)
      sphere(A, 0.17, FL, paw, [1, 0.9, 0.85])
    }
    sh.visible = false
  } else {
    // 만세! 조개를 높이 든다
    raisedArm(-1, [-1.62, 2.78, 0.55])
    raisedArm(1, [1.62, 2.78, 0.55])
    sh.position.set(1.86, 3.02, 0.78)
    sh.rotation.set(-0.1, -0.3, -0.55)
  }
  A.add(sh)
  g.add(headPivot(H, pose))
  addFur(g)
  g.rotation.y = faceYaw + pose.yaw
  return g
}

/** 펼친 책: 주황 표지 + 글줄이 보이는 흰 종이 두 쪽 */
function book() {
  const g = new THREE.Group()
  const coverM = new THREE.MeshPhysicalMaterial({ color: '#f08a3c', roughness: 0.5, clearcoat: 0.3 })
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 320
  const x = c.getContext('2d')
  x.fillStyle = '#fbf6ec'
  x.fillRect(0, 0, 256, 320)
  x.fillStyle = '#f08a3c'
  x.font = 'bold 54px sans-serif'
  x.fillText('ABC', 40, 78)
  x.fillStyle = '#c9bfae'
  for (let i = 0; i < 7; i++) x.fillRect(36, 112 + i * 28, 150 + ((i * 37) % 40), 9)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const pageM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: tex, roughness: 0.85 })
  const paperSide = new THREE.MeshPhysicalMaterial({ color: '#f3ecdf', roughness: 0.9 })
  for (const s of [-1, 1]) {
    const half = new THREE.Group()
    const cover = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.86, 0.05, 3, 0.02), coverM)
    cover.position.set(s * 0.33, 0, -0.04)
    half.add(cover)
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.07), [paperSide, paperSide, paperSide, paperSide, pageM, paperSide])
    pages.position.set(s * 0.31, 0, 0.02)
    half.add(pages)
    half.rotation.y = -s * 0.22 // 가운데가 살짝 접힌 V 모양
    g.add(half)
  }
  g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true))
  return g
}

/** 목 둘레: 높이 y에서 몸(또는 턱)의 가로·앞뒤 반지름 */
function neckRing(y) {
  const uy = Math.max(-1, Math.min(1, (y - 1.38) / 1.34))
  const widen = 1 + 0.2 * (1 - smooth(-0.9, 0.45, uy))
  const k = Math.sqrt(Math.max(0, 1 - uy * uy))
  return { rx: 1.02 * widen * k, rz: 0.95 * widen * k }
}
/** 뜨개질 무늬(골지) 울퉁불퉁 지도 */
function knitBump(vertical = true) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')
  for (let i = 0; i < 128; i++) {
    const v = 128 + 90 * Math.sin((i / 128) * Math.PI * 2 * 8)
    x.fillStyle = `rgb(${v},${v},${v})`
    if (vertical) x.fillRect(i, 0, 1, 128)
    else x.fillRect(0, i, 128, 1)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
const wool = (color, vertical = true, rep = [6, 2]) => {
  const b = knitBump(vertical)
  b.repeat.set(...rep)
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, sheen: 0.35, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35), sheenRoughness: 0.7, bumpMap: b, bumpScale: 1.2 })
}

/* ---------------- 꾸미기 아이템 ---------------- */
/** 빨간 털모자 (방울 달린 겨울 뜨개 모자) — 머리를 이마까지 폭 덮는다 */
function beanie() {
  const g = new THREE.Group()
  const POLAR = Math.PI * 0.36, SX = 1.07, SY = 1.1, SZ = 1.08, TILT = 0.08
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 40, 0, Math.PI * 2, 0, POLAR), wool('#b9262f', true, [16, 3]))
  dome.scale.set(HEAD.r.x * SX, HEAD.r.y * SY * 1.12, HEAD.r.z * SZ)
  dome.position.copy(HEAD.c)
  dome.rotation.x = TILT
  g.add(dome)
  // 접어 올린 흰 테두리 (모자 아래 끝을 빙 두른다)
  const edge = (a) => {
    const sp = Math.sin(POLAR), cp = Math.cos(POLAR)
    const v = new THREE.Vector3(Math.sin(a) * sp * HEAD.r.x * SX, cp * HEAD.r.y * SY * 1.12, Math.cos(a) * sp * HEAD.r.z * SZ)
    v.applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT)
    return v.add(HEAD.c)
  }
  const pts = []
  for (let i = 0; i < 64; i++) pts.push(edge((i / 64) * Math.PI * 2))
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, 0.14, 20, true), wool('#f3ebdf', true, [40, 1])))
  // 복슬복슬 방울
  const top = new THREE.Vector3(0, HEAD.r.y * SY * 1.12, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT).add(HEAD.c)
  const pom = sphere(g, 0.26, fur('#fbf6ee', 0.09), top.add(new THREE.Vector3(0, 0.15, -0.02)), [1, 1, 1], 40)
  pom.userData.furLen = 0.09
  addFur(g)
  g.traverse((m) => m.isMesh && !m.userData.shell && (m.castShadow = true))
  return g
}
/** 합격 머리띠: 이마에 두르는 흰 띠 + 빨간 PASS 글씨 */
function passBand() {
  const g = new THREE.Group()
  const FUR = 0.06, H2 = 0.14
  const bandM = new THREE.MeshPhysicalMaterial({ color: '#fbf8f2', roughness: 0.75, sheen: 0.4, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide })
  // 머리 둘레를 따라 가는 넓은 띠 (앞은 이마, 뒤는 조금 높게)
  const pos = [], idx = []
  const N = 96
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2
    const yc = 3.36 + 0.3 * (1 - Math.cos(a)) / 2
    for (const dy of [-H2, H2]) {
      const y = yc + dy
      const k = Math.sqrt(Math.max(0, 1 - ((y - HEAD.c.y) / HEAD.r.y) ** 2))
      const v = new THREE.Vector3(Math.sin(a) * HEAD.r.x * k, y, HEAD.c.z + Math.cos(a) * HEAD.r.z * k)
      v.add(headNormal(v).multiplyScalar(FUR))
      pos.push(v.x, v.y, v.z)
    }
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  g.add(new THREE.Mesh(geo, bandM))
  // 앞 이마의 PASS 글씨
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 96
  const x = c.getContext('2d')
  x.fillStyle = '#e23b3b'
  x.font = 'bold 72px sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText('PASS', 128, 52)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const e = onHead(0, 3.36, FUR + 0.012)
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.29), new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, roughness: 0.6 }))
  label.position.copy(e.p)
  faceTo(label, e.n)
  g.add(label)
  return g
}

/** 목에 거는 아이템은 머리가 아니라 몸에 붙는다 (userData.body) */
const NECK_Y = 2.3
/** 빨간 나비넥타이 */
function bowTie() {
  const g = new THREE.Group()
  const m = new THREE.MeshPhysicalMaterial({ color: '#cf2f3d', roughness: 0.4, sheen: 0.4, sheenColor: new THREE.Color('#ff8a94'), clearcoat: 0.3 })
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 32), m)
    wing.rotation.z = s * Math.PI / 2
    wing.scale.set(1, 1, 0.55)
    wing.position.x = s * 0.16
    g.add(wing)
  }
  sphere(g, 0.09, m, [0, 0, 0.03], [1, 1.1, 0.8], 24)
  const y = NECK_Y - 0.02
  g.position.set(0, y, bodyZ(0, y) + 0.13)
  g.scale.setScalar(1.3)
  g.rotation.x = -0.25
  g.traverse((o) => o.isMesh && (o.castShadow = true))
  g.userData.body = true
  return g
}
/** 남색 줄무늬 넥타이 (토익 면접 준비!) */
function necktie() {
  const g = new THREE.Group()
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')
  x.fillStyle = '#2f4a7a'
  x.fillRect(0, 0, 128, 128)
  x.strokeStyle = '#f2c14e'
  x.lineWidth = 9
  for (let i = -128; i < 256; i += 40) {
    x.beginPath()
    x.moveTo(i, 128)
    x.lineTo(i + 128, 0)
    x.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 2)
  const m = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color('#9fb6e6') })
  // 넥타이 날: 위는 좁고 아래로 넓어지다가 뾰족
  const sh = new THREE.Shape()
  sh.moveTo(-0.06, 0)
  sh.lineTo(0.06, 0)
  sh.lineTo(0.15, -0.72)
  sh.lineTo(0, -0.86)
  sh.lineTo(-0.15, -0.72)
  sh.closePath()
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), m)
  const y0 = NECK_Y - 0.12
  const z0 = bodyZ(0, y0) + 0.13, z1 = bodyZ(0, y0 - 0.8) + 0.13
  blade.position.set(0, y0, z0)
  blade.rotation.x = -Math.atan2(z1 - z0, 0.8)
  g.add(blade)
  const knot = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.18, 0.12, 3, 0.05), m)
  knot.position.set(0, NECK_Y, bodyZ(0, NECK_Y) + 0.14)
  g.add(knot)
  // 하얀 셔츠 깃
  const collarM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.6 })
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 3), collarM)
    col.position.set(s * 0.17, NECK_Y + 0.02, bodyZ(0.17, NECK_Y) + 0.12)
    col.rotation.set(-0.3, 0, s * 2.5)
    col.scale.set(1, 1, 0.35)
    g.add(col)
  }
  g.traverse((o) => o.isMesh && (o.castShadow = true))
  g.userData.body = true
  return g
}
/** 초록 줄무늬 목도리 */
function scarf() {
  const g = new THREE.Group()
  const red = wool('#2f7a5c', false, [24, 1])
  const y = NECK_Y + 0.08
  const r = neckRing(y)
  const pts = []
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2
    pts.push(new THREE.Vector3(Math.sin(a) * (r.rx + 0.09), y + 0.03 * Math.cos(2 * a), Math.cos(a) * (r.rz + 0.09)))
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, 0.2, 24, true), red))
  // 앞으로 늘어진 목도리 끝 + 흰 줄무늬 + 술
  const tailM = wool('#2f7a5c', false, [3, 4])
  const tail = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.62, 0.08, 3, 0.04), tailM)
  const ty = y - 0.36
  tail.position.set(-0.5, ty, bodyZ(0.5, ty) + 0.17)
  tail.rotation.set(-0.3, -0.35, 0.1)
  g.add(tail)
  const stripeM = new THREE.MeshPhysicalMaterial({ color: '#f6efe4', roughness: 0.9, sheen: 0.6 })
  for (const k of [0, 1]) {
    const st = new THREE.Mesh(new RoundedBoxGeometry(0.31, 0.06, 0.085, 2, 0.02), stripeM)
    st.position.set(0, -0.12 - k * 0.12, 0)
    tail.add(st)
  }
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.08, 4, 8), stripeM)
    f.position.set(-0.11 + i * 0.055, -0.36, 0)
    tail.add(f)
  }
  g.traverse((o) => o.isMesh && (o.castShadow = true))
  g.userData.body = true
  return g
}

function flowerPin() {
  const g = new THREE.Group()
  const petal = new THREE.MeshPhysicalMaterial({ color: '#ffe07a', roughness: 0.45, sheen: 0.5, sheenColor: new THREE.Color('#fff6c8') })
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    sphere(g, 0.17, petal, [Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0], [1, 1, 0.42], 24)
  }
  sphere(g, 0.12, gloss('#f28c28'), [0, 0, 0.06], [1, 1, 0.6], 24)
  const e = onHead(-0.8, 3.66, 0.05)
  g.position.copy(e.p)
  g.scale.setScalar(1.35)
  faceTo(g, e.n)
  return g
}
function ribbon() {
  const g = new THREE.Group()
  const m = new THREE.MeshPhysicalMaterial({ color: '#ff8fb4', roughness: 0.35, sheen: 1, sheenColor: new THREE.Color('#ffd0e0') })
  for (const s of [-1, 1]) {
    const lobe = sphere(g, 0.26, m, [s * 0.27, 0, 0], [1.25, 0.85, 0.45], 32)
    lobe.rotation.z = s * 0.25
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 12), m)
    tail.position.set(s * 0.1, -0.22, 0)
    tail.rotation.z = s * 0.5
    g.add(tail)
  }
  sphere(g, 0.12, gloss('#e0527f'), [0, 0, 0.05], [1, 1, 0.8], 24)
  const e = onHead(0.8, 3.68, 0.08)
  g.position.copy(e.p)
  faceTo(g, e.n)
  g.rotateZ(-0.35)
  return g
}
/** 머리 윗부분을 감싸는 모자 몸통 (머리보다 조금 크게, 앞쪽이 살짝 내려오게) */
const SKULL = { polar: Math.PI * 0.35, scale: [1.07, 1.12, 1.08], tilt: 0.04 }
function skullCap(mat) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 36, 0, Math.PI * 2, 0, SKULL.polar), mat)
  dome.scale.set(HEAD.r.x * SKULL.scale[0], HEAD.r.y * SKULL.scale[1], HEAD.r.z * SKULL.scale[2])
  dome.position.copy(HEAD.c)
  dome.rotation.x = SKULL.tilt
  dome.castShadow = true
  return dome
}
/** 모자 둘레 위의 점 (각도 a: 0 = 앞, π/2 = 오른쪽) */
function skullEdge(a, out = 0) {
  const sp = Math.sin(SKULL.polar), cp = Math.cos(SKULL.polar)
  const v = new THREE.Vector3(Math.sin(a) * sp * (HEAD.r.x * SKULL.scale[0] + out), cp * HEAD.r.y * SKULL.scale[1], Math.cos(a) * sp * (HEAD.r.z * SKULL.scale[2] + out))
  v.applyAxisAngle(new THREE.Vector3(1, 0, 0), SKULL.tilt)
  return v.add(HEAD.c)
}
/** 머리(타원 공) 겉면의 바깥 방향 */
function headNormal(v) {
  return new THREE.Vector3((v.x) / HEAD.r.x ** 2, (v.y - HEAD.c.y) / HEAD.r.y ** 2, (v.z - HEAD.c.z) / HEAD.r.z ** 2).normalize()
}
/** 듣기 헤드폰 (토익 듣기 공부용!) — 진짜로 쓴 것처럼 머리에 얹히고 귀를 덮는다 */
function headphones() {
  const g = new THREE.Group()
  const FUR = 0.07 // 머리 털 두께만큼 띄운다 (털을 살짝 누르며 얹힘)
  const shellM = new THREE.MeshPhysicalMaterial({ color: '#7fcfbd', roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.25 })
  const bandM = new THREE.MeshPhysicalMaterial({ color: '#f3eee6', roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 })
  const padM = new THREE.MeshPhysicalMaterial({ color: '#e9dccb', roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color('#fff6ea') })
  const metalM = new THREE.MeshPhysicalMaterial({ color: '#d9dde2', roughness: 0.25, metalness: 0.8 })
  // 귀덮개: 귀가 있는 자리(머리 옆 위쪽) 겉면에 붙여, 머리 바깥쪽을 보게 세운다
  const tops = []
  for (const s of [-1, 1]) {
    const e = onHead(s * 1.16, 3.36, 0)
    // 귀덮개는 옆을 보게 세운다 (진짜 헤드폰처럼 머리띠가 위에서 곧게 내려온다)
    const n = headNormal(e.p)
    n.y *= 0.3
    n.z *= 0.6
    n.normalize()
    e.p.add(headNormal(e.p).multiplyScalar(0.04))
    const cup = new THREE.Group()
    // 귀에 닿는 쿠션 (털을 살짝 누른다)
    const pad = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.1, 20, 48), padM)
    pad.position.z = FUR + 0.06
    cup.add(pad)
    const padFace = new THREE.Mesh(new THREE.CircleGeometry(0.3, 40), padM)
    padFace.position.z = FUR + 0.05
    cup.add(padFace)
    // 바깥 껍데기
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.2, 48), shellM)
    body.rotation.x = Math.PI / 2
    body.position.z = FUR + 0.24
    cup.add(body)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), shellM)
    cap.scale.set(1, 0.28, 1)
    cap.rotation.x = Math.PI / 2
    cap.position.z = FUR + 0.33
    cup.add(cap)
    sphere(cup, 0.11, bandM, [0, 0, FUR + 0.42], [1, 1, 0.35], 24)
    cup.position.copy(e.p)
    cup.scale.setScalar(0.88)
    faceTo(cup, n)
    g.add(cup)
    // 귀덮개 위쪽 끝 (머리띠가 내려와 이어지는 곳)
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cup.quaternion)
    tops.push({ s, top: e.p.clone().add(n.clone().multiplyScalar((FUR + 0.22) * 0.88)).add(up.multiplyScalar(0.32)) })
  }
  // 머리띠: 머리 꼭대기를 따라 털 위에 딱 붙어 넘어간다 (정수리 조금 뒤쪽)
  const zb = HEAD.c.z - 0.12
  const k = Math.sqrt(1 - ((zb - HEAD.c.z) / HEAD.r.z) ** 2)
  const ax = HEAD.r.x * k, ay = HEAD.r.y * k
  const pts = []
  const phi0 = 0.78
  for (let i = 0; i <= 40; i++) {
    const ph = -phi0 + (2 * phi0 * i) / 40
    const v = new THREE.Vector3(ax * Math.sin(ph), HEAD.c.y + ay * Math.cos(ph), zb)
    pts.push(v.add(headNormal(v).multiplyScalar(FUR + 0.07)))
  }
  const band = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.07, 16), bandM)
  g.add(band)
  // 머리띠 안쪽 쿠션 (머리에 닿는 부분)
  const padPts = pts.slice(8, 33).map((v) => v.clone().add(headNormal(v).multiplyScalar(-0.07)))
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(padPts), 40, 0.05, 12), padM))
  // 머리띠 끝 → 귀덮개 위쪽을 잇는 금속 고리
  for (const { s, top } of tops) {
    const end = s < 0 ? pts[0] : pts[pts.length - 1]
    const d = top.clone().sub(end)
    const yoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, Math.max(0.01, d.length()), 6, 12), metalM)
    yoke.position.copy(end).add(top).multiplyScalar(0.5)
    yoke.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    g.add(yoke)
  }
  g.traverse((m) => m.isMesh && (m.castShadow = true))
  return g
}
function gradCap() {
  const g = new THREE.Group()
  const black = gloss('#2b2f3a', { roughness: 0.5, clearcoat: 0.25 })
  g.add(skullCap(black))
  // 모자 둘레 띠
  const band = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => skullEdge((i / 48) * Math.PI * 2, 0.02)), true), 96, 0.05, 8, true), black)
  g.add(band)
  // 네모 판 (위에서 보면 다이아몬드)
  const topY = HEAD.c.y + HEAD.r.y * SKULL.scale[1] - 0.02
  const board = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.1, 2.3, 2, 0.04), black)
  board.position.set(0, topY + 0.08, 0.02)
  board.rotation.set(0.3, 0, 0)
  board.rotateY(Math.PI / 4)
  board.castShadow = true
  g.add(board)
  const gold = gloss('#ffc531', { metalness: 0.3, roughness: 0.3 })
  sphere(g, 0.09, gold, [0, topY + 0.16, 0.02], [1, 0.55, 1], 16)
  // 술: 가운데 단추 → 오른쪽 모서리 → 아래로
  const corner = new THREE.Vector3(1.55, topY + 0.06, 0.12)
  const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, topY + 0.16, 0.02), new THREE.Vector3(0.8, topY + 0.16, 0.06), corner, corner.clone().add(new THREE.Vector3(0.04, -0.5, 0.02))]), 32, 0.028, 8), gold)
  g.add(cord)
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 16), gold)
  tassel.position.copy(corner).add(new THREE.Vector3(0.04, -0.66, 0.02))
  g.add(tassel)
  g.traverse((m) => m.isMesh && (m.castShadow = true))
  return g
}
function crown() {
  const g = new THREE.Group()
  const gold = new THREE.MeshPhysicalMaterial({ color: '#ffcb2e', metalness: 0.55, roughness: 0.22, clearcoat: 0.6, emissive: '#ff9d00', emissiveIntensity: 0.08 })
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.7, 0.34, 48, 1, true), gold)
  band.material.side = THREE.DoubleSide
  g.add(band)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 20), gold)
    spike.position.set(Math.sin(a) * 0.6, 0.34, Math.cos(a) * 0.6)
    g.add(spike)
    sphere(g, 0.065, gold, [Math.sin(a) * 0.6, 0.56, Math.cos(a) * 0.6], [1, 1, 1], 16)
  }
  const gems = ['#ff4f7b', '#3fa9ff', '#3fd37a']
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * 0.75
    sphere(g, 0.085, gloss(gems[i]), [Math.sin(a) * 0.65, 0, Math.cos(a) * 0.65], [1, 1, 0.6], 20)
  }
  g.position.set(0.05, TOPY - 0.06, -0.02)
  g.rotation.set(-0.12, 0, -0.12)
  g.traverse((m) => m.isMesh && (m.castShadow = true))
  return g
}
function heartShape(s) {
  const h = new THREE.Shape()
  h.moveTo(0, -0.18 * s)
  h.bezierCurveTo(-0.32 * s, 0.02 * s, -0.22 * s, 0.26 * s, 0, 0.12 * s)
  h.bezierCurveTo(0.22 * s, 0.26 * s, 0.32 * s, 0.02 * s, 0, -0.18 * s)
  return h
}
function glasses(kind) {
  const g = new THREE.Group()
  const frameM =
    kind === 'heart' ? gloss('#e0527f') : kind === 'sun' ? gloss('#1c1c22', { roughness: 0.25 }) : gloss('#7a4a2a', { roughness: 0.3 })
  const lensM =
    kind === 'sun'
      ? gloss('#20242c', { transparent: true, opacity: 0.92, roughness: 0.05 })
      : gloss(kind === 'heart' ? '#ff9cc0' : '#cfe9ff', { transparent: true, opacity: kind === 'heart' ? 0.6 : 0.28, roughness: 0.05 })
  const pts = []
  for (const s of [-1, 1]) {
    const e = onHead(s * 0.5, 3.0, 0.16)
    pts.push(e)
    const lg = new THREE.Group()
    if (kind === 'round') {
      lg.add(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 16, 48), frameM))
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.26, 48), lensM)
      lg.add(lens)
    } else if (kind === 'heart') {
      const sh = heartShape(1.35)
      const ring = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.04, bevelSegments: 3 }), frameM)
      lg.add(ring)
      const lens = new THREE.Mesh(new THREE.ShapeGeometry(heartShape(1.2)), lensM)
      lens.position.z = 0.09
      lg.add(lens)
    } else {
      const r = new THREE.Shape()
      const w = 0.34, h = 0.24, rad = 0.1
      r.moveTo(-w + rad, -h)
      r.lineTo(w - rad, -h)
      r.quadraticCurveTo(w, -h, w, -h + rad)
      r.lineTo(w, h - rad * 0.3)
      r.lineTo(-w, h - rad * 0.3)
      r.lineTo(-w, -h + rad)
      r.quadraticCurveTo(-w, -h, -w + rad, -h)
      lg.add(new THREE.Mesh(new THREE.ExtrudeGeometry(r, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }), lensM))
      const top = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.08, 0.1, 2, 0.03), frameM)
      top.position.set(0, h, 0.03)
      lg.add(top)
    }
    lg.position.copy(e.p)
    faceTo(lg, e.n)
    g.add(lg)
  }
  const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.2, 4, 8), frameM)
  bridge.position.copy(pts[0].p).add(pts[1].p).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.02, 0.06))
  bridge.rotation.z = Math.PI / 2
  g.add(bridge)
  g.traverse((m) => m.isMesh && (m.castShadow = true))
  return g
}

export const ACCESSORIES = {
  'hat-flower': flowerPin,
  'hat-ribbon': ribbon,
  'hat-phones': headphones,
  'hat-grad': gradCap,
  'hat-crown': crown,
  'glasses-round': () => glasses('round'),
  'glasses-heart': () => glasses('heart'),
  'glasses-sun': () => glasses('sun'),
  'hat-beanie': beanie,
  'hat-pass': passBand,
  'neck-bow': bowTie,
  'neck-tie': necktie,
  'neck-scarf': scarf,
}

/* ---------------- 배경 (동그란 창 안에 보이는 작은 풍경) ---------------- */
function gradientPlane(stops, w = 20, h = 20) {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 256
  const x = c.getContext('2d')
  const gr = x.createLinearGradient(0, 0, 0, 256)
  stops.forEach(([o, col]) => gr.addColorStop(o, col))
  x.fillStyle = gr
  x.fillRect(0, 0, 16, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }))
  return m
}
function puff(g, x, y, z, s, color = '#ffffff', emissive = '#eaf4ff') {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, emissive, emissiveIntensity: 0.35 })
  for (const [dx, dy, r] of [[0, 0, 0.6], [0.6, -0.1, 0.45], [-0.6, -0.12, 0.45], [0.25, 0.3, 0.42]]) sphere(g, r * s, m, [x + dx * s, y + dy * s, z], [1, 0.85, 0.8], 24)
}
function waves(g, colors, y) {
  for (let i = -6; i <= 6; i++)
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.5, 1.05, 2, 0.12), new THREE.MeshStandardMaterial({ color: colors[(i + k + 12) % colors.length], roughness: 0.3 }))
      b.position.set(i * 1.0, y - k * 0.35 + Math.sin(i * 1.3 + k) * 0.08, 1 - k * 1.2)
      b.receiveShadow = true
      g.add(b)
    }
}
export const BACKGROUNDS = {
  'bg-sea': () => {
    const g = new THREE.Group()
    const sky = gradientPlane([[0, '#7cc6ff'], [0.6, '#cdeeff'], [1, '#e9f8ff']])
    sky.position.z = -6
    g.add(sky)
    waves(g, ['#3fa3f0', '#56b6f7', '#2f8fdf', '#6cc6ff'], -2.6)
    sphere(g, 0.7, new THREE.MeshBasicMaterial({ color: '#fff1a8' }), [2.6, 2.6, -5])
    puff(g, -2.4, 1.6, -4, 1.2)
    puff(g, 1.4, 0.6, -4.5, 0.8)
    return g
  },
  'bg-sunset': () => {
    const g = new THREE.Group()
    const sky = gradientPlane([[0, '#ff9e7a'], [0.45, '#ffc58a'], [0.75, '#ffe1b0'], [1, '#ffd0a0']])
    sky.position.z = -6
    g.add(sky)
    sphere(g, 1.3, new THREE.MeshBasicMaterial({ color: '#ff7a3d' }), [1.2, -1.3, -5.5])
    waves(g, ['#c26a8f', '#d9808f', '#b25d86', '#e29a8f'], -2.6)
    puff(g, -2.3, 1.8, -4, 1.1, '#ffd9c2', '#ffb08a')
    puff(g, 2.4, 2.4, -4.5, 0.8, '#ffd9c2', '#ffb08a')
    return g
  },
  'bg-sakura': () => {
    const g = new THREE.Group()
    const sky = gradientPlane([[0, '#ffd3e4'], [0.7, '#ffeef5'], [1, '#fff7fa']])
    sky.position.z = -6
    g.add(sky)
    const grass = new THREE.Mesh(new RoundedBoxGeometry(14, 1, 4, 2, 0.2), new THREE.MeshStandardMaterial({ color: '#9fdc74', roughness: 0.8 }))
    grass.position.set(0, -3.1, -0.5)
    g.add(grass)
    const pinks = ['#ffb3cf', '#ff9cc0', '#ffc6da', '#ff8fb6']
    for (const [x, s] of [[-2.9, 1.1], [3.0, 1.0]]) {
      const tr = new THREE.Mesh(new RoundedBoxGeometry(0.35 * s, 2.6 * s, 0.35 * s, 2, 0.08), new THREE.MeshStandardMaterial({ color: '#7b4f2c' }))
      tr.position.set(x, -1.6, -2)
      g.add(tr)
      for (let i = 0; i < 7; i++) {
        const b = new THREE.Mesh(new RoundedBoxGeometry(1.2 * s, 1.0 * s, 1.2 * s, 3, 0.25), new THREE.MeshStandardMaterial({ color: pinks[i % 4], roughness: 0.7 }))
        b.position.set(x + Math.cos(i * 1.7) * 0.9 * s, 0.3 + Math.sin(i * 2.3) * 0.5 * s + (i % 3) * 0.3, -2 + Math.sin(i) * 0.5)
        g.add(b)
      }
    }
    const pm = new THREE.MeshStandardMaterial({ color: '#ff9cc0', roughness: 0.6 })
    for (let i = 0; i < 18; i++) {
      const p = sphere(g, 0.09, pm, [Math.sin(i * 7.3) * 3.6, Math.cos(i * 3.1) * 2.6, -1 + Math.sin(i) * 0.5], [1, 0.5, 0.25], 12)
      p.rotation.z = i
    }
    return g
  },
  'bg-night': () => {
    const g = new THREE.Group()
    const sky = gradientPlane([[0, '#18234f'], [0.6, '#2a3766'], [1, '#3d4c86']])
    sky.position.z = -6
    g.add(sky)
    const moon = sphere(g, 0.9, new THREE.MeshStandardMaterial({ color: '#fff3b8', emissive: '#ffe680', emissiveIntensity: 0.55, roughness: 0.9 }), [2.4, 2.4, -4.5])
    void moon
    for (const [x, y, r] of [[2.1, 2.6, 0.18], [2.7, 2.2, 0.12], [2.3, 2.1, 0.08]]) sphere(g, r, new THREE.MeshStandardMaterial({ color: '#f0d98a', emissive: '#e8c860', emissiveIntensity: 0.4 }), [x, y, -3.75], [1, 1, 0.3], 16)
    const starM = new THREE.MeshBasicMaterial({ color: '#fff7c8' })
    for (let i = 0; i < 26; i++) {
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.06 + (i % 3) * 0.03), starM)
      st.position.set(Math.sin(i * 12.9898) * 3.8, Math.cos(i * 78.233) * 3.4, -4)
      g.add(st)
    }
    puff(g, -2.6, -1.8, -3, 1.0, '#53608f', '#3a4675')
    puff(g, 2.4, -2.6, -3, 1.2, '#53608f', '#3a4675')
    return g
  },
}
