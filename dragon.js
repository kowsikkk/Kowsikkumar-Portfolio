(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const subtract = (a, b) => a.map((v, i) => v - b[i]);
  const scale = (a, k) => a.map(v => v * k);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normal = a => scale(a, 1 / (Math.hypot(...a) || 1));
  const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };

  function seededRandom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function curve(points, t) {
    const k = Math.min(points.length - 1.00001, clamp(t) * (points.length - 1));
    const i = Math.floor(k);
    const m = k - i;
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const d = points[Math.min(points.length - 1, i + 2)];
    return b.map((v, j) => 0.5 * ((2 * v) + (-a[j] + c[j]) * m +
      (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * m * m +
      (-a[j] + 3 * v - 3 * c[j] + d[j]) * m * m * m));
  }

  function builder() {
    const data = [];
    function surface(shape, rows, columns, color, rig = 0, material = 0, flat = false) {
      const grid = [];
      for (let row = 0; row <= rows; row++) {
        const u = row / rows;
        for (let col = 0; col <= columns; col++) {
          const v = col / columns;
          const point = shape(u, v);
          const tangent = subtract(shape(clamp(u + .001), v), shape(clamp(u - .001), v));
          const bitangent = subtract(shape(u, clamp(v + .001)), shape(u, clamp(v - .001)));
          grid.push([point, normal(cross(tangent, bitangent))]);
        }
      }
      function triangle(a, b, c) {
        const face = normal(cross(subtract(b[0], a[0]), subtract(c[0], a[0])));
        for (const [point, smoothNormal] of [a, b, c]) {
          const tint = typeof color === "function" ? color(point) : color;
          data.push(...point, ...(flat ? face : smoothNormal), ...tint, rig, material);
        }
      }
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const i = row * (columns + 1) + col;
          triangle(grid[i], grid[i + columns + 1], grid[i + 1]);
          triangle(grid[i + 1], grid[i + columns + 1], grid[i + columns + 2]);
        }
      }
    }
    function ellipsoid(center, size, color, rig = 0, material = 0, resolution = 18, twist = 0, jagged = 0) {
      surface((u, v) => {
        const latitude = (u - .5) * (Math.PI - .0004);
        const azimuth = v * TAU;
        const rock = 1 + jagged * Math.sin(azimuth * 7 + latitude * 8) * Math.cos(latitude * 6);
        const x = Math.cos(latitude) * Math.cos(azimuth) * size[0] * rock;
        const y = Math.sin(latitude) * size[1] * rock;
        const z = Math.cos(latitude) * Math.sin(azimuth) * size[2] * rock;
        return add(center, [x * Math.cos(twist) - y * Math.sin(twist), x * Math.sin(twist) + y * Math.cos(twist), z]);
      }, resolution, resolution * 2, color, rig, material, jagged > 0);
    }
    function tube(points, color, rig = 0, material = 0, rows = 22, sides = 12) {
      surface((u, v) => {
        const p = curve(points, u);
        const axis = normal(subtract(curve(points, clamp(u + .001)), curve(points, clamp(u - .001))));
        const reference = Math.abs(axis[1]) > .93 ? [0, 0, 1] : [0, 1, 0];
        const side = normal(cross(axis, reference));
        const up = cross(side, axis);
        const r = Math.max(.006, p[3]);
        return add(p.slice(0, 3), add(scale(side, Math.cos(v * TAU) * r), scale(up, Math.sin(v * TAU) * r)));
      }, rows, sides, color, rig, material);
    }
    return { data, surface, ellipsoid, tube };
  }

  const scales = [.26, .105, .34];
  const darkScales = [.18, .075, .245];
  const plates = [.29, .16, .37];
  const horn = [.34, .22, .39];
  const glow = [.95, .57, 1];
  const membrane = [.37, .105, .47];
  const rock = [.115, .066, .153];

  function makeDragon() {
    const mesh = builder();
    const { ellipsoid, tube, surface } = mesh;

    // A continuous tapered spine from the hips to the underside of the jaw.
    const spine = [[0,-.18,-.95,.18],[0,-.15,-.49,.34],[0,-.09,.02,.38],
      [0,.03,.32,.41],[0,.32,.48,.32],[0,.66,.49,.235],
      [0,.94,.56,.19],[0,1.10,.78,.19]];
    surface((u,v) => {
      const [x,y,z,r] = curve(spine,u);
      const tangent = normal(subtract(curve(spine,u+.002).slice(0,3), curve(spine,u-.002).slice(0,3)));
      const bulge = Math.sin(TAU*v)*r*1.12;
      return [x+r*Math.cos(TAU*v),y+bulge*tangent[2],z-bulge*tangent[1]];
    },60,36,scales);
    // Cross sections of the skull, eye sockets, nasal bridge and hooked snout.
    const skull = [[.47,1.12,.04,.04],[.61,1.14,.26,.20],[.79,1.14,.32,.23],
      [.97,1.12,.28,.19],[1.11,1.09,.21,.14],[1.31,1.065,.165,.103],
      [1.46,1.055,.15,.095],[1.54,1.015,.065,.062],[1.56,.98,.005,.005]];
    surface((u,v) => {
      const [z,y,w,h] = curve(skull,u);
      const a = TAU*v;
      const ridge = .027*Math.cos(6*a)*Math.sin(Math.PI*u);
      return [(w+ridge)*Math.cos(a), y+h*Math.sin(a)+ridge*.65,z];
    },52,36,scales,3);
    tube([[0,1.01,.73,.145],[0,.965,1.01,.094],[0,.963,1.31,.063],[0,.99,1.51,.012]],darkScales,3);
    for (let i=0; i<13; i++) {
      const [x,y,z,r] = curve(spine,.29+i*.049);
      const reach = .15+.09*Math.sin(i*.57);
      tube([[x,y+r*.64,z-r*.52,.072],[0,y+r*.88+.05,z-r*.96,.043],
        [0,y+r*.89+reach*.68,z-r-reach,.003]],plates,0,1,9,8);
    }

    const tail = [[0,-.18,-.75,.245],[-.06,-.31,-1.10,.18],[-.31,-.52,-1.55,.14],
      [-.85,-.60,-1.90,.10],[-1.34,-.49,-1.88,.063],[-1.67,-.22,-1.62,.037],[-1.73,.15,-1.27,.005]];
    tube(tail, darkScales, 4, 0, 34);
    for (let i = 1; i < 8; i++) {
      const [x, y, z, width] = curve(tail, i / 9);
      tube([[x, y + width * .7, z, width * .47], [x - .04, y + width * 1.48, z - .11, width * .27],
        [x - .08, y + width * 1.72, z - .17, .006]], plates, 4, 1, 7, 7);
    }

    for (const side of [-1, 1]) {
      const x = v => v * side;
      const wing = side < 0 ? 1 : 2;
      ellipsoid([x(.268),1.15,.975],[.048,.059,.105],darkScales,3,0,12);
      ellipsoid([x(.295),1.15,1.00],[.028,.034,.065],glow,3,2,12);
      ellipsoid([x(.319),1.15,1.016],[.009,.033,.009],[.018,.005,.04],3,1,9);
      ellipsoid([x(.323),1.16,1.033],[.007,.009,.011],[1,.9,1],3,2,7);
      tube([[x(.18),1.14,1.16,.023],[x(.30),1.19,1.01,.04],[x(.34),1.245,.83,.063],
        [x(.36),1.32,.49,.003]],plates,3,1,18);
      tube([[x(.14),1.025,1.46,.007],[x(.17),1.006,1.32,.009],
        [x(.21),1.009,1.11,.009],[x(.29),1.04,.89,.003]],[.024,.005,.035],3,1);
      ellipsoid([x(.118),1.096,1.445],[.022,.013,.038],darkScales,3,1,9);
      tube([[x(.18),1.26,.78,.103],[x(.265),1.35,.56,.079],[x(.36),1.44,.29,.053],
        [x(.40),1.57,.105,.026],[x(.39),1.70,.045,.002]],horn,3,1,32);
      for (let i=0; i<6; i++) {
        tube([[x(.26),1.19-i*.048,.86,.052],[x(.35),1.22-i*.063,.63,.041],
          [x(.49-i*.033),1.31-i*.094,.28+i*.035,.002]],plates,3,1,12,8);
      }

      ellipsoid([x(.31), -.32, -.27], [.215, .31, .33], scales, 5, 0, 16, side * -.42);
      tube([[x(.33), -.27, -.34, .22], [x(.59), -.52, -.15, .17], [x(.60), -.74, -.37, .105],
        [x(.62), -.89, -.10, .087]], scales, 5, 0, 17);
      tube([[x(.29), .00, .44, .17], [x(.49), -.33, .47, .12], [x(.57), -.61, .59, .086],
        [x(.57), -.80, .77, .068]], scales, 5, 0, 17);
      for (const [y, z] of [[-.87, .01], [-.79, .84]]) {
        for (let i = -1; i <= 1; i++) {
          const toeX = x(.58) + i * .077;
          tube([[toeX, y, z - .06, .048], [toeX + i * .019, y - .025, z + .12, .036],
            [toeX + i * .026, y - .05, z + .19, .008]], i === 0 ? plates : horn, 5, 1, 9, 8);
        }
      }

      const root = [x(.30), .25, .23];
      const wrist = [x(1.34),1.05,.36];
      const tips = [[x(2.94),.10,-.36],[x(2.51),-.32,-.87],[x(1.90),-.40,-1.18],
        [x(1.23),-.31,-1.26],[x(.69),-.22,-1.03],[x(.23),.02,-.69],root];
      tube([[...root,.117],[x(.77),.54,.02,.082],[...wrist,.058],[x(1.37),1.21,.46,.003]],scales,wing,0,24);
      function finger(index,u) {
        const point = mix(wrist,tips[index],u);
        point[1] += (.22-index*.019)*Math.sin(Math.PI*u);
        return point;
      }
      tips.forEach((tip,i) => {
        const bones = Array.from({length:7},(_,j) => [...finger(i,j/6), (.046-.006*j)*(i===0?1.45:.8)]);
        tube(bones, i===0 ? scales : darkScales,wing,1,20,8);
      });
      for (let i=0; i<tips.length-1; i++) {
        surface((u,v) => {
          const t = .0005+.9995*u;
          const point = mix(finger(i,t),finger(i+1,t),v);
          const fold = Math.sin(Math.PI*v);
          point[1] += fold*(.20*t*t-.086*Math.sin(t*Math.PI));
          point[2] += fold*t*t*.14;
          point[0] -= side*fold*t*t*.095;
          return point;
        },22,16,membrane,wing,3);
      }
    }
    return mesh.data;
  }

  function makeShell(top) {
    const shell = builder();
    const end = angle => .07 * Math.sin(angle * 5) + .065 * Math.sin(angle * 9 + .5) +
      .042 * Math.sin(angle * 16 + 1.5) + .13;
    function shellPoint(u, v, inset = 0) {
      const a = v * TAU;
      const line = end(a);
      const lat = top ? line + (Math.PI / 2 - .0002 - line) * u
        : -.5 * Math.PI + .0002 + (line + .5 * Math.PI - .0002) * u;
      const r = Math.cos(lat) * (.81 - Math.sin(lat) * .21) * (1 - inset);
      const wobble = 1 + .022 * Math.sin(a * 9 + lat * 7) + .016 * Math.sin(a * 17 - lat * 15);
      return [Math.cos(a) * r * wobble, -.04 + Math.sin(lat) * (1.03 - inset), Math.sin(a) * r * wobble];
    }
    shell.surface(shellPoint, 28, 100, [.25, .10, .35], 0, 4);
    shell.surface((u, v) => shellPoint(u, v, .055), 17, 60, [.35, .16, .45], 0, 3);
    shell.surface((u, v) => shellPoint(top ? 0 : 1, v, u * .055), 3, 100, [.85, .41, .99], 0, 5);
    // Keep all vertices of each triangle on the same rigid shell fragment.
    for (let i=0; i<shell.data.length; i+=33) {
      const x = shell.data[i], y = shell.data[i+1], z = shell.data[i+2];
      const angle = Math.atan2(z,x) + .085*Math.sin(y*15) + .035*Math.sin(y*38);
      const sector = Math.floor((angle+Math.PI)*5/Math.PI);
      for (let j=0; j<3; j++) shell.data[i+j*11+9] = 40+sector+(top ? 12 : 0);
    }
    return shell.data;
  }

  function makeGround() {
    const mesh = builder();
    const random = seededRandom(72);
    for (let i = 0; i < 15; i++) {
      const angle = i * TAU / 15;
      const distance = random() * 1.42;
      mesh.ellipsoid([Math.cos(angle) * distance, -.925 - random() * .13, Math.sin(angle) * distance],
        [.36 + random() * .56, .14 + random() * .19, .38 + random() * .41],
        scale(rock, .75 + random() * .55), 0, 6, 12, random() * .3, .18);
    }
    return mesh.data;
  }

  function makeShellChips() {
    const mesh = builder();
    const random = seededRandom(95);
    for (let i = 0; i < 19; i++) {
      const angle = i * TAU / 19;
      const size = .026 + random() * .054;
      mesh.ellipsoid([Math.cos(angle) * .77, .12, Math.sin(angle) * .77],
        [size, size * (.65 + random()), size * .54], [.42, .17, .56], 6 + i, 1, 3, angle, .13);
    }
    return mesh.data;
  }

  const meshVertex = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    attribute float aRig;
    attribute float aMaterial;
    uniform vec3 uTranslate;
    uniform vec4 uPose;
    uniform float uGrowth;
    uniform vec3 uGait;
    uniform vec3 uFollow;
    uniform float uScale, uYaw, uPitch, uHeight, uAspect, uCenter, uTime, uWing, uFlight, uBreak;
    varying vec3 vPosition, vNormal, vColor, vLocal, aLocalNormal;
    varying float vMaterial, vBreak;

    vec2 turn(vec2 v, float a) {
      float c = cos(a), s = sin(a);
      return vec2(c*v.x - s*v.y, s*v.x + c*v.y);
    }

    void main() {
      vec3 p = aPosition, n = aNormal;
      if (aRig > .5 && aRig < 2.5) {
        float side = aRig < 1.5 ? -1. : 1.;
        float span = clamp((abs(p.x)-.3)/2.6,0.,1.);
        // The shoulder leads. The wrist folds on recovery and the membrane trails it.
        float phase = uTime*4.15 - span*.64;
        float beat = sin(phase)+.13*sin(phase*2.);
        float recovery = smoothstep(-.45,.75,cos(phase));
        float wrist = smoothstep(1.3,2.85,abs(p.x));
        float fold = (1.-uFlight)*.85 + uFlight*recovery*.42;
        vec2 hinge = vec2(side*.30,.25);
        p.xz = turn(p.xz-vec2(side*.30,.23),-side*fold*.75)+vec2(side*.30,.23);
        n.xz = turn(n.xz,-side*fold*.75);
        float bend = wrist*(.42*recovery+.10)*uFlight;
        float a = side*(uWing + mix(.05*sin(uTime*1.55),beat*.65,uFlight)-bend);
        p.xy = turn(p.xy-hinge,a)+hinge;
        n.xy = turn(n.xy,a);
        p.y += uFlight*.15*span*sin(phase-1.8-p.z*.9);
        p.z -= uFlight*.32*wrist*recovery;
      }
      // Bend the upper spine progressively and keep the skull rigid.
      bool skull = aRig > 2.5 && aRig < 3.5;
      if (skull || (aRig < .5 && uGrowth > .01 && p.y > .28 && p.z > -.1)) {
        float weight = skull ? 1. : smoothstep(.28,.97,p.y)*smoothstep(-.1,.39,p.z);
        float a = (sin(uTime*1.38)*.045 - uPose.x)*weight;
        float tilt = uPose.y*weight;
        vec2 pivot = vec2(.75,.50);
        p.yz = turn(p.yz-pivot,tilt)+pivot;
        n.yz = turn(n.yz,tilt);
        p.xz = turn(p.xz - vec2(0., .49), a) + vec2(0., .49);
        n.xz = turn(n.xz, a);
      }
      if (aRig > 3.5 && aRig < 4.5) {
        float trail = smoothstep(.76,1.85,-p.z) + .38*smoothstep(.8,1.8,-p.x);
        p.x += trail*(sin(uTime*2.4+p.z*2.3)*.17 + uFlight*(.62-uPose.z*.6));
        p.y += trail*uFlight*.29*sin(uTime*2.6+p.x);
      }
      if (aRig > 4.5 && aRig < 5.5) {
        // Four evenly spaced footfalls. The planted portion moves backward
        // at ground speed while the recovering foot lifts through an arc.
        float front = step(.30,aPosition.z);
        float side = step(0.,aPosition.x);
        float phase = fract(uGait.x + .5*side + .25*front);
        float swing = clamp((phase-.62)/.38,0.,1.);
        float travel = phase<.62 ? .5-phase/.62 : smoothstep(0.,1.,swing)-.5;
        float ankle = smoothstep(.20,.79,-p.y);
        float knee = sin(ankle*3.14159);
        float lift = sin(swing*3.14159);
        p.z += uGait.y*(travel*.52*ankle + lift*knee*mix(.13,-.11,front));
        p.y += uGait.y*lift*(.18*ankle+.065*knee);
        p.y -= uGait.z*ankle;
        float tuck = smoothstep(.12,.90,-p.y)*uFlight;
        p.y += tuck*(.36+.07*front);
        p.z -= tuck*(.41+.14*front);
      }
      if (aRig > 30.) {
        float sector = aRig - (aRig > 50. ? 52. : 40.);
        float angle = (sector+.5)*.6283185 - 3.14159;
        float drift = uPose.w*(.13+.115*fract(sector*.618));
        p.xz += vec2(cos(angle),sin(angle))*drift;
        p.y += drift*(aRig > 50. ? 1. : -.44);
      } else if (aRig > 5.5) {
        float a = (aRig - 6.) * 6.28318 / 19.;
        float drift = uBreak * (.34 + .43*fract(aRig*.38196));
        p.xz += vec2(cos(a),sin(a)) * drift;
        p.y += sin(uBreak*2.65) * (.19 + .46*fract(aRig*.61803)) - uBreak*uBreak*.49;
      }
      if (aRig>3.5 && aRig<4.5) {
        p = mix(vec3(0.,-.18,-.71),p,uGrowth);
      }
      if (aRig>.5 && aRig<2.5) {
        p = mix(vec3(sign(p.x)*.29,.25,.23),p,.24+.76*uGrowth);
      }
      aLocalNormal = aNormal;
      vLocal = aPosition;
      p = p * uScale + uTranslate;
      p.xz = turn(p.xz, -uYaw);
      p.yz = turn(p.yz, uPitch);
      n.xz = turn(n.xz, -uYaw);
      n.yz = turn(n.yz, uPitch);
      p.xy = turn(p.xy,uFollow.z);
      n.xy = turn(n.xy,uFollow.z);
      vPosition = p;
      vNormal = n;
      vColor = aColor;
      vMaterial = aMaterial;
      vBreak = uBreak;
      float depth = 8. - p.z;
      gl_Position = vec4((uHeight/uAspect) * p.x + (uCenter+uFollow.x) * depth, uHeight * p.y + uFollow.y*depth, depth*.89 - 1.65, depth);
    }
  `;

  const meshFragment = `
    precision highp float;
    uniform vec3 uLamp;
    uniform sampler2D uSkin;
    varying vec3 vPosition, vNormal, vColor, vLocal, aLocalNormal;
    varying float vMaterial, vBreak;
    float hash(vec3 p) {
      p = fract(p * .31831 + vec3(.1,.1,.1));
      p *= 17.;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    void main() {
      vec3 view = normalize(vec3(0.,0.,8.) - vPosition);
      vec3 n = normalize(vNormal);
      if (dot(n,view) < 0.) n *= -1.;
      vec3 light = uLamp-vPosition;
      vec3 L = normalize(light);
      vec3 rim = normalize(vec3(-.54,.78,-.43));
      float grain = hash(floor(vLocal*186.));
      float relief = 1.;
      bool egg = vMaterial>3.5 && vMaterial<4.5;
      if (vMaterial<.5 || egg) {
        vec3 axis = abs(n.y)>.9 ? vec3(1.,0.,0.) : vec3(0.,1.,0.);
        vec3 U = normalize(cross(n,axis)), V = cross(U,n);
        float angle = atan(vLocal.z,vLocal.x);
        vec2 uv = egg ? vec2(angle*7.,vLocal.y*14.) :
          vec2((vLocal.z+.46*vLocal.x)*18.,(vLocal.y+.35*vLocal.x)*27.);
        uv.x += floor(uv.y)*.5;
        vec2 q = fract(uv)-.5;
        q.y += q.x*q.x*.85-.12;
        float tile = length(q*vec2(1.,.85));
        float edge = smoothstep(.34,.51,tile);
        n = normalize(n + (U*q.x+V*q.y)*(.45-edge*1.4) + U*(grain-.5)*.09);
        relief = .93-.46*edge+.15*hash(vec3(floor(uv),1.));
      }
      if (vMaterial<.5) {
        vec3 coord = vLocal*vec3(1.3,1.35,1.15);
        vec3 weights = pow(abs(normalize(aLocalNormal)),vec3(4.));
        weights /= max(.001,dot(weights,vec3(1.)));
        vec3 skin = texture2D(uSkin,coord.zy).rgb*weights.x
                  + texture2D(uSkin,coord.xz).rgb*weights.y
                  + texture2D(uSkin,coord.xy).rgb*weights.z;
        relief *= clamp(.35+skin.b*2.55,.4,1.6);
      }
      float fresnel = pow(1.-clamp(dot(n,view),0.,1.),2.2);
      float key = max(dot(n,L),0.);
      float back = max(dot(n,rim),0.);
      float glint = pow(max(dot(n,normalize(L+view)),0.),41.);
      float silver = pow(max(dot(n,normalize(rim+view)),0.),19.);
      vec3 base = vColor*(.17+.58*key+.38*back)*relief;
      vec3 rgb = base + vec3(.75,.48,.98)*(glint*.65+silver*.87);
      rgb += vec3(.53,.24,.84)*fresnel*(.43+back);
      rgb += vec3(.39,.18,.51)*pow(back,4.);
      if (vMaterial>2.5 && vMaterial<3.5) {
        float vein = sin(vLocal.z*54.+sin(vLocal.x*31.)+sin(vLocal.y*17.));
        rgb += vec3(.23,.043,.26)*(.36+back)*(.85+.12*vein+.22*grain);
      }
      if (vMaterial>1.5 && vMaterial<2.5) rgb = vColor*1.27;
      if (egg) {
        float a = atan(vLocal.z,vLocal.x);
        float band = .07*sin(a*5.)+.065*sin(a*9.+.5)+.042*sin(a*16.+1.5)+.13;
        float lat = asin(clamp((vLocal.y+.04)/1.03,-1.,1.));
        float crack = 1.-smoothstep(.003,.029,abs(lat-band));
        float seam = abs(fract((a+.085*sin(vLocal.y*15.)+.035*sin(vLocal.y*38.)+3.14159)*1.59155)-.5);
        rgb += vec3(.73,.23,1.)*(crack*(.44+vBreak)+smoothstep(.47,.50,seam)*(.10+vBreak));
      }
      if (vMaterial>4.5 && vMaterial<5.5) rgb = vec3(.84,.38,1.)*(.62+vBreak);
      if (vMaterial>5.5) rgb = (base*.67 + rgb*.16)*(.55+.65*grain);
      float shadow = smoothstep(-1.36,-.82,vPosition.y);
      rgb *= .57 + .43 * shadow;
      gl_FragColor = vec4(rgb,1.);
    }
  `;

  const dustVertex = `
    attribute vec4 aSeed;
    uniform float uTime, uAspect, uCenter, uHeight, uRise, uRatio;
    varying float vLight;
    void main() {
      vec3 p = aSeed.xyz;
      p.y = mod(p.y + uTime*(.16 + aSeed.w*.2),5.6)-2.55;
      p.x += sin(uTime*.33 + aSeed.w*39.)*.29;
      p.z += sin(uTime*.22+aSeed.w*45.)*.36;
      p.y += uRise * abs(sin(aSeed.w*12.)) * .5;
      float depth = 8. - p.z;
      gl_Position = vec4(p.x*uHeight/uAspect+uCenter*depth, p.y*uHeight, depth*.89-1.65, depth);
      gl_PointSize = (1.25 + 4.6*pow(aSeed.w,12.)) * uRatio;
      vLight = (.2 + aSeed.w*.7) * (.55 + .45*sin(uTime*1.25+aSeed.w*19.));
    }
  `;

  const dustFragment = `
    precision highp float;
    varying float vLight;
    void main() {
      float g = 1.-smoothstep(.05,.5,length(gl_PointCoord-.5));
      gl_FragColor = vec4(.81,.45,1.,g*vLight);
    }
  `;

  function makeProgram(gl, sourceA, sourceB) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, sourceA], [gl.FRAGMENT_SHADER, sourceB]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  }

  function createDragonRenderer(canvas) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "low-power" });
    if (!gl) return null;

    const lit = makeProgram(gl, meshVertex, meshFragment);
    const dust = makeProgram(gl, dustVertex, dustFragment);
    const attributeMap = [["aPosition", 3, 0], ["aNormal", 3, 3], ["aColor", 3, 6], ["aRig", 1, 9], ["aMaterial", 1, 10]]
      .map(([name, size, offset]) => [gl.getAttribLocation(lit, name), size, offset * 4]);
    const uniform = (program, names) => Object.fromEntries(names.split(" ").map(name => [
      name, gl.getUniformLocation(program, name),
    ]));
    const litUniform = uniform(lit, "uTranslate uScale uYaw uPitch uHeight uAspect uCenter uTime uWing uFlight uBreak uLamp uPose uFollow uGrowth uGait");
    const dustUniform = uniform(dust, "uTime uAspect uCenter uHeight uRise uRatio");
    const seedAttribute = gl.getAttribLocation(dust, "aSeed");

    function buffer(values, stride) {
      const handle = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, handle);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
      return { handle, count: values.length / stride };
    }

    // Embedded JPEG keeps the texture available when index.html is opened locally.
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([65,39,75,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const skin = new Image();
    skin.onload = () => {
      if (gl.isContextLost()) return;
      const tile = document.createElement("canvas");
      tile.width = tile.height = 1024;
      tile.getContext("2d").drawImage(skin,0,0,1024,1024);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tile);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    };
    skin.src = window.dragonScales;
    const dragon = buffer(makeDragon(), 11);
    const top = buffer(makeShell(true), 11);
    const bottom = buffer(makeShell(false), 11);
    const ground = buffer(makeGround(), 11);
    const chips = buffer(makeShellChips(), 11);
    const random = seededRandom(41);
    const seeds = [];
    for (let i = 0; i < 330; i++) seeds.push((random() - .5) * 9, random() * 5.6, (random() - .5) * 7, random());
    const ash = buffer(seeds, 4);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    let width = 1, height = 1, ratio = 1, mobile = false;
    function resize() {
      const bounds = canvas.getBoundingClientRect();
      ratio = Math.min(window.devicePixelRatio || 1, bounds.width > 800 ? 1.5 : 1.35);
      width = Math.max(1, Math.round(bounds.width * ratio));
      height = Math.max(1, Math.round(bounds.height * ratio));
      mobile = bounds.width < 735;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    }

    function draw(mesh, offset, size, yaw, pitch) {
      gl.uniform3fv(litUniform.uTranslate, offset);
      gl.uniform1f(litUniform.uScale, size);
      gl.uniform1f(litUniform.uYaw, yaw);
      gl.uniform1f(litUniform.uPitch, pitch);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.handle);
      for (const [index, count, byteOffset] of attributeMap) {
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, count, gl.FLOAT, false, 44, byteOffset);
      }
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    let lastTime = 0, split = 0, flyX = .41, flyY = 0, heading = .53, bank = 0;
    let walkX = .41, gait = 0, pace = 0, facing = .76;
    function render(time, progress, pointer, blend = 0, frameTop = 0, frameHeight = 0) {
      if (gl.isContextLost()) return;
      const hatch = ease((progress - .22) / .79);
      const grow = ease((progress - 1.1) / .9);
      const flight = ease((progress - 2.05) / .95);
      const dt = Math.min(.1,Math.max(0,time-lastTime));
      lastTime = time;
      const center = mobile ? .015 : .41;
      const viewHeight = blend ? Math.round(frameHeight*ratio) : height;
      gl.viewport(0, blend ? height-viewHeight-Math.round(frameTop*ratio) : 0, width, viewHeight);
      const aspect = width / viewHeight;
      const lens = mobile ? Math.min(5.6,aspect*2.49) : Math.min(4.12,aspect*1.85);
      const groundY = mobile ? -.36 : -.19;
      const [px,py,tracking] = pointer;
      const dx = (px-center)*aspect*8/lens;
      const dy = -py*8/lens-groundY;
      const distance = Math.hypot(dx/.86,dy/1.04);
      const contact = tracking*(1-ease((distance-.82)/.25));
      split += (contact*(1-hatch)-split)*(1-Math.exp(-dt*9));
      const near = tracking*(1-ease((distance-.9)/2.4));
      const pitch = -.105+tracking*py*.16;
      const yaw = .60 + Math.sin(time*.42)*.12 + tracking*clamp(dx,-2,2)*.26;
      const eggYaw = .5+Math.sin(time*.4)*.36+px*tracking*3.6;
      const eggPitch = pitch + tracking*py*.48;
      const birth = .08+hatch*.35+grow*.30+flight*.21;
      const lift = flight*(.18-.104*Math.sin(time*4.15-.8));
      const walking = grow*(1-flight);
      const walkGoal = center+(clamp(px,-.73,.73)-center)*tracking;
      if (walking < .01) walkX = center;
      const gap = walkGoal-walkX;
      const eyeLevel = 8*aspect/lens;
      const stride = .52*birth/eyeLevel;
      const maxStep = stride*2.9*dt;
      const step = clamp(gap*(1-Math.exp(-dt*4)), -maxStep, maxStep);
      const direction = Math.abs(gap)>.01 ? Math.sign(gap)*1.18 : facing;
      facing += (direction-facing)*(1-Math.exp(-dt*8));
      const distanceMoved = step*clamp(1-Math.abs(direction-facing)*.65);
      walkX += distanceMoved;
      gait = (gait + Math.abs(distanceMoved)*.62/stride)%1;
      pace += (clamp(Math.abs(distanceMoved)/Math.max(.00001,maxStep))-pace)*(1-Math.exp(-dt*12));
      if (walking>.01) {
        canvas.style.setProperty("--walk-x", ((walkX+1)*50).toFixed(2)+"%");
        canvas.style.setProperty("--floor-y", ((1+(.86*birth-groundY)*lens/8)*50).toFixed(2)+"%");
      }
      const weightShift = walking*pace*.034*Math.sin(gait*TAU*2);

      // Chase in screen space so the target stays aligned at every aspect ratio.
      const idleX = center*(1-blend) + blend*.56*Math.sin(time*.48);
      const xLimit = blend*.75 + (1-blend)*(mobile ? .39 : .47);
      const desiredX = idleX + (clamp(px,-xLimit,xLimit)-idleX)*tracking;
      const desiredY = clamp(-py,-.42,.39)*tracking + blend*.32*Math.sin(time*.73)*(1-tracking);
      const vx = desiredX-flyX, vy = desiredY-flyY;
      const follow = 1-Math.exp(-dt*3.65);
      flyX += vx*follow;
      flyY += vy*follow;
      const turn = Math.abs(vx)>.024 ? Math.sign(vx)*.87 : heading;
      heading += ((tracking>.12 ? turn : .54)-heading)*follow;
      bank += (clamp(-vx*.55,-.47,.47)-bank)*follow;
      // Lead turns with the head. Look back toward the pointer as the body catches up.
      const flightLook = tracking*clamp((px-flyX)*1.9-heading*.51+px*.42,-.79,.79);
      const flightNod = tracking*clamp((py+flyY)*1.6+py*.35+.1,-.42,.49);
      const look = tracking*clamp(dx*.33,-.84,.5);
      const nod = tracking*clamp((1-dy)*.28,-.35,.4);

      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(lit);
      gl.uniform1f(litUniform.uTime, time);
      gl.uniform1f(litUniform.uAspect, aspect);
      gl.uniform1f(litUniform.uCenter, center);
      gl.uniform1f(litUniform.uHeight, lens);
      gl.uniform3f(litUniform.uFollow,0,0,0);
      gl.uniform1f(litUniform.uGrowth,grow);
      gl.uniform3f(litUniform.uGait,gait,walking*pace,weightShift);
      gl.uniform4f(litUniform.uPose,look*(1-grow)+walking*.09*Math.sin(time*2)+flight*flightLook,nod*(1-flight)+flight*flightNod,heading,split);
      gl.uniform1f(litUniform.uWing,(.48-.38*near*grow)*(1-flight)+.015*flight);
      gl.uniform1f(litUniform.uFlight, flight);
      gl.uniform1f(litUniform.uBreak, hatch+split);
      gl.uniform3fv(litUniform.uLamp,[1.2+tracking*clamp(dx,-3,3),2+tracking*clamp(dy,-2,2),2.8]);
      if (grow<.99) draw(ground,[0,groundY-grow*1.28,0],1-grow*.78,.43,-.12);

      const shellDrop = ease((progress - .97) / .85);
      if (shellDrop < .995) {
        const shellSize = 1 - shellDrop * .81;
        draw(top, [-hatch * .67 - shellDrop * .45, groundY + hatch * (.91 - shellDrop), -hatch * .19],
          shellSize, eggYaw*(1-hatch)+hatch*1.1, eggPitch*(1-hatch)-hatch*1.18);
        draw(bottom, [hatch * .10, groundY - shellDrop * .59, hatch * .21],
          shellSize, eggYaw*(1-hatch)+hatch*.28, eggPitch*(1-hatch)+hatch*.20);
      }
      if ((split>.08 || hatch > .25) && shellDrop < .93) {
        gl.uniform1f(litUniform.uBreak, split*.56+ease((progress - .38) / 1.45));
        draw(chips, [0, groundY - shellDrop * .25, 0], 1 - shellDrop * .67, yaw, pitch);
      }
      if (hatch > .03) {
        const tuck = (1-grow)*Math.sin(time*1.85)*.025 + birth*weightShift;
        gl.uniform3f(litUniform.uFollow,walking*(walkX-center)+flight*(flyX-center),flight*flyY,flight*bank);
        const retreat = Math.max(Math.abs(px),Math.abs(py))*tracking;
        const size = birth*(blend*.78+(1-blend)*(1-.19*flight*retreat));
        const rise = near*(1-grow)*.17;
        draw(dragon,[0,groundY-.13+grow*.13+tuck+lift+rise,0],size,
          yaw*(1-grow)+walking*facing+heading*flight,pitch*(1-grow)+flight*(.57-clamp(vy*.7,-.25,.25)));
      }

      for (const [index] of attributeMap) gl.disableVertexAttribArray(index);
      gl.useProgram(dust);
      gl.uniform1f(dustUniform.uTime, time);
      gl.uniform1f(dustUniform.uAspect, aspect);
      gl.uniform1f(dustUniform.uCenter, center);
      gl.uniform1f(dustUniform.uHeight, lens);
      gl.uniform1f(dustUniform.uRatio, ratio);
      gl.uniform1f(dustUniform.uRise, hatch + flight);
      gl.bindBuffer(gl.ARRAY_BUFFER, ash.handle);
      gl.enableVertexAttribArray(seedAttribute);
      gl.vertexAttribPointer(seedAttribute, 4, gl.FLOAT, false, 16, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, ash.count);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(seedAttribute);
    }

    return { render, resize };
  }

  window.createDragonRenderer = createDragonRenderer;
})();
