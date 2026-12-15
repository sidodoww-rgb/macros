// Macros : calories et macros du jour, avec l'activité ajoutée à la main.
// Valeurs par défaut de l'appli Macros (homme, 35 ans, 178 cm, 75 kg) : à changer ici.
const BASE = 1693;      // métabolisme de base, kcal (Mifflin-St Jeor)
const DEFICIT = 300;    // déficit choisi, kcal
const GOAL_P = 135;     // protéines, g (1,8 g/kg)
const FAT_SHARE = 0.28; // part des lipides dans l'objectif
const KEEP = 60;        // jours gardés dans le journal

const P = (light, dark) => ({ light, dark });
const GROUND = "#17191C", INK = "#F2F2F0", GRAY = "#F2F2F0B3", MUTED = "#F2F2F08C", ACC = "#FF5A36";
const TRACK = { color: INK, opacity: 0.16 }, DIM = { color: INK, opacity: 0.32 };
const COLORS = { p: "#FF5A36", g: "#F5B301", l: "#4C8BF5" };
const NAMES = { p: "Protéines", g: "Glucides", l: "Lipides" };

// from start.js, as they are
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// Le journal : 1 entrée par jour. k mangé, a bougé (kcal), p g l (grammes), u = pile d'annulation.
const blank = () => ({ k: 0, a: 0, p: 0, g: 0, l: 0, u: [] });
const todayOf = ctx => dayOf(ctx.now, ctx.timeZone);
const entry = (ctx, day = todayOf(ctx)) => ({ ...blank(), ...(ctx.state.log[day] || {}) });
const goalsOf = e => {
  const k = BASE + e.a - DEFICIT, l = Math.round(k * FAT_SHARE / 9);
  return { k, p: GOAL_P, l, g: Math.max(0, Math.round((k - GOAL_P * 4 - l * 9) / 4)) };
};
const n0 = x => String(Math.round(x));
function save(ctx, e) {
  const day = todayOf(ctx);
  ctx.state.log[day] = e;
  for (const key of Object.keys(ctx.state.log)) if (+key < day - KEEP) delete ctx.state.log[key];
}
function change(ctx, step) {
  const e = entry(ctx), [kind, a, b] = step;
  if (kind === "k") e.k = Math.min(99999, e.k + a);
  if (kind === "a") e.a = Math.min(9999, e.a + a);
  if (kind === "m") { e[a] = Math.min(9999, e[a] + b); e.k = Math.min(99999, e.k + b * (a === "l" ? 9 : 4)); }
  e.u = [...e.u, step].slice(-30);
  save(ctx, e);
}

// from parts.js, as it is
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const { t, second, root } = system({ ground: GROUND, ink: INK, gray: GRAY, muted: MUTED, accent: ACC });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };

// Ce qu'il reste, ou ce qui dépasse.
function left(e) {
  const goal = goalsOf(e).k, rest = goal - e.k;
  return { goal, rest, over: rest < 0, value: rest < 0 ? "+" + n0(-rest) : n0(rest), word: rest < 0 ? "en trop" : "à manger", share: goal > 0 ? Math.min(1, e.k / goal) : 1 };
}

// L'anneau : la part de l'objectif déjà mangée.
function ring(d, lw, share, ...inner) {
  return ZStack({ width: d, height: d },
    Circle({ stroke: TRACK, lineWidth: lw, padding: lw / 2 }),
    share > 0 ? Circle({ trim: [0, share], stroke: ACC, lineWidth: lw, lineCap: "round", rotation: -90, padding: lw / 2, accentable: true, privacy: true }) : null,
    inner);
}
const heroRing = (e, d) => {
  const L = left(e);
  const inner = d - 44;
  return ring(d, 11, L.share, VStack({ spacing: 0, width: inner },
    t(L.value, 28, "bold", { contentTransition: "numericText", privacy: true, accentable: true, minScale: 0.8, width: inner, textAlign: "center" }),
    second(L.word, 15, { width: inner, textAlign: "center", minScale: 0.9 })));
};

// Les barres de macros.
function macroRow(e, goals, m, w) {
  const share = goals[m] > 0 ? Math.min(1, e[m] / goals[m]) : 0;
  return VStack({ spacing: 3 },
    HStack({ spacing: 6 }, t(NAMES[m], 13, "regular", { color: GRAY, ...LEFT }), t(n0(e[m]) + " / " + n0(goals[m]) + " g", 13, "semibold", { monospacedDigit: true, privacy: true })),
    ZStack({ align: "leading", height: 5, maxWidth: "infinity", clip: "capsule" },
      Rectangle({ fill: TRACK }),
      share > 0 ? Capsule({ fill: COLORS[m], width: Math.max(5, share * w), height: 5, privacy: true }) : null));
}
const macros = (e, w) => { const goals = goalsOf(e); return VStack({ spacing: 6, width: w }, ["p", "g", "l"].map(m => macroRow(e, goals, m, w))); };

// Les boutons.
const undoBtn = (e, size = 32) => Button({ action: "undo", hidden: e.u.length === 0 },
  Icon("arrow-bend-up-left", { label: "Annuler", font: 17, weight: "semibold", color: INK, width: size, height: size, border: { color: { color: INK, opacity: 0.3 }, width: 1 }, clip: "circle" }));
const iconBtn = (icon, word, label, action, args, o = {}) => Button({ action, args },
  HStack({ spacing: 6, height: 32, maxWidth: "infinity", border: { color: { color: INK, opacity: 0.25 }, width: 1 }, clip: "capsule" },
    Icon(icon, { font: 17, weight: "semibold", color: INK, label }), t(word, 13, "semibold", { padding: { trailing: 4 } })), o);
const mainAdd = () => Button({ action: "food", args: { k: 100 } },
  HStack({ spacing: 6, height: 36, maxWidth: "infinity", background: ACC, clip: "capsule" },
    Icon("fork-knife", { font: 17, weight: "semibold", color: GROUND, label: "Mangé 100 kcal" }), t("+100", 15, "semibold", { color: GROUND, padding: { trailing: 4 } })));
const chip = (word, action, args, label) => Button({ action, args },
  t(word, 13, "semibold", { label, height: 32, maxWidth: "infinity", textAlign: "center", border: { color: { color: INK, opacity: 0.25 }, width: 1 }, clip: "capsule" }));
const addRow = (name, items) => HStack({ spacing: 8, height: 32 }, t(name, 13, "regular", { color: GRAY, width: 58, frameAlign: "leading" }), items);
const controls = () => VStack({ spacing: 8 },
  addRow("Mangé", [100, 250, 500].map(k => chip("+" + k, "food", { k }, "Mangé " + k + " kcal"))),
  addRow("Bougé", [100, 250, 500].map(k => chip("+" + k, "active", { k }, "Bougé " + k + " kcal"))),
  addRow("Macros", [["p", 10], ["g", 25], ["l", 10]].map(([m, g]) => chip(m.toUpperCase() + " +" + g + " g", "macro", { m, g }, NAMES[m] + " plus " + g + " grammes"))));

// Les 7 derniers jours : kcal mangées, ligne pointillée = objectif.
function week(ctx, h) {
  const today = todayOf(ctx), days = Array.from({ length: 7 }, (_, i) => today - 6 + i);
  const data = days.map(d => { const e = entry(ctx, d); return { d, k: e.k, goal: goalsOf(e).k }; });
  const top = Math.max(1, ...data.map(x => Math.max(x.k, x.goal))) * 1.1, w = 18;
  const goalY = 1 - goalsOf(entry(ctx)).k / top;
  return VStack({ spacing: 4 },
    ZStack({ align: "bottom", height: h, maxWidth: "infinity" },
      Path({ d: [["M", 0, goalY], ["L", 1, goalY]], stroke: DIM, lineWidth: 1.5, dash: [4, 4], height: h, maxWidth: "infinity" }),
      HStack({ spacing: 0, align: "bottom" }, data.map((x, i) => [i ? Spacer({ minLength: 0 }) : null,
        ZStack({ align: "bottom", width: 30, height: h },
          Capsule({ fill: x.d === today ? ACC : x.k > 0 ? DIM : TRACK, width: w, height: Math.max(w / 2, h * x.k / top), privacy: true,
            label: sayDay(x.d, ctx.locale, { weekday: "long" }) + ", " + n0(x.k) + " kcal" }))]))),
    HStack({ spacing: 0 }, data.map((x, i) => [i ? Spacer({ minLength: 0 }) : null,
      t(sayDay(x.d, ctx.locale, { weekday: "narrow" }), 13, x.d === today ? "semibold" : "regular", { color: x.d === today ? INK : MUTED, width: 30, textAlign: "center" })])));
}

// Le calcul du jour, ligne par ligne.
function sums(e) {
  const g = goalsOf(e);
  const line = (name, v, strong) => HStack({ spacing: 8 }, t(name, 15, strong ? "semibold" : "regular", { color: strong ? INK : GRAY, ...LEFT }), t(v, 15, strong ? "semibold" : "regular", { monospacedDigit: true, privacy: true }));
  return VStack({ spacing: 8 },
    line("Métabolisme", n0(BASE) + " kcal"),
    line("Bougé", "+" + n0(e.a) + " kcal"),
    line("Déficit", "−" + n0(DEFICIT) + " kcal"),
    line("Objectif", n0(g.k) + " kcal", true),
    line("Mangé", n0(e.k) + " kcal"));
}

function top(e, d, w) {
  return HStack({ spacing: 16, height: d },
    heroRing(e, d),
    VStack({ spacing: 0, ...FULL }, macros(e, w - d - 16), Spacer({ minLength: 4 }),
      HStack({ spacing: 8 }, Spacer({ minLength: 0 }), t("Annuler", 13, "regular", { color: MUTED, hidden: e.u.length === 0 }), undoBtn(e))));
}

widget = {
  layout: 2,
  initialState: { log: {} },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    food(ctx, args) { change(ctx, ["k", +args?.k || 100]); },
    active(ctx, args) { change(ctx, ["a", +args?.k || 100]); },
    macro(ctx, args) { if (["p", "g", "l"].includes(args?.m)) change(ctx, ["m", args.m, +args.g || 10]); },
    undo(ctx) {
      const e = entry(ctx), step = e.u.pop();
      if (!step) return;
      const [kind, a, b] = step;
      if (kind === "k") e.k = Math.max(0, e.k - a);
      if (kind === "a") e.a = Math.max(0, e.a - a);
      if (kind === "m") { e[a] = Math.max(0, e[a] - b); e.k = Math.max(0, e.k - b * (a === "l" ? 9 : 4)); }
      save(ctx, e);
    },
  },
  leftOut: { small: ["active", "macro"], medium: ["active", "macro"] },
  render(ctx) {
    const e = entry(ctx), f = ctx.family, L = left(e);
    const body = VStack({ spacing: 0, ...FULL, padding: 16 });
    if (f === "small") {
      return VStack({ ...root, design: "rounded", spacing: 0 },
        t(L.over ? "Kcal en trop" : "Kcal à manger", 15, "regular", { color: GRAY, ...LEFT }),
        HStack({ spacing: 8 }, t(L.value, 28, "bold", { contentTransition: "numericText", privacy: true, accentable: true, ...LEFT }), ring(30, 6, L.share)),
        t("objectif " + n0(L.goal), 13, "regular", { color: MUTED, ...LEFT, privacy: true }),
        Spacer({ minLength: 8 }),
        HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 } }, undoBtn(e, 36), mainAdd()));
    }
    if (f === "medium") {
      return HStack({ ...root, design: "rounded", spacing: 14 },
        heroRing(e, 122),
        VStack({ spacing: 0, ...FULL }, macros(e, ctx.width - 40 - 122 - 14), Spacer({ minLength: 6 }),
          HStack({ spacing: 8, margin: { trailing: -4, bottom: -4 } }, undoBtn(e),
            iconBtn("fork-knife", "+100 kcal", "Mangé 100 kcal", "food", { k: 100 }))));
    }
    if (f === "extraWide") {
      return HStack({ ...root, design: "rounded", spacing: 32 },
        VStack({ spacing: 0, ...FULL }, top(e, 120, (ctx.width - 40 - 32) / 2), Spacer({ minLength: 16 }), controls()),
        VStack({ spacing: 0, ...FULL }, week(ctx, 88), Spacer({ minLength: 16 }), sums(e)));
    }
    const xl = f === "extraLarge";
    return VStack({ ...root, design: "rounded", spacing: 0 },
      top(e, 120, ctx.width - 40), Spacer({ minLength: 12 }),
      week(ctx, xl ? 60 : 36), Spacer({ minLength: 12 }),
      xl ? [sums(e), Spacer({ minLength: 12 })] : null,
      controls());
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const e = entry(ctx), L = left(e); return Gauge({ value: L.share, min: 0, max: 1, valueLabel: L.value, label: "kcal", style: "circularCapacity", privacy: true }); },
    rectangular: ctx => { const e = entry(ctx), L = left(e); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text("Macros", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(L.value + " kcal " + L.word, { font: 15, lineLimit: 1, minScale: 0.6, privacy: true }),
      Text("P " + n0(e.p) + " · G " + n0(e.g) + " · L " + n0(e.l), { font: 15, lineLimit: 1, minScale: 0.6, privacy: true, color: "secondary" })); },
    inline: ctx => { const L = left(entry(ctx)); return Text(L.value + " kcal " + L.word, { lineLimit: 1, privacy: true }); },
  },
  control: ctx => ({ title: "Mangé +100", value: left(entry(ctx)).value + " kcal", icon: "fork-knife", action: "food", args: { k: 100 }, privacy: true }),
};
