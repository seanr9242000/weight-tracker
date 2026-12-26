/* Checks and tidies what the iPhone Shortcut sends. A classic script on
   globalThis, so the Edge Function and tests/scale-parse.test.html can
   both load it. Error texts never repeat what was sent. */

(() => {
  const MIN_LB = 50;
  const MAX_LB = 700;
  const MAX_AGE_MS = 48 * 3600000;
  const MAX_AHEAD_MS = 10 * 60000; // the phone's clock can run a little fast
  const TOGETHER_MS = 10 * 60000; // body fat and lean mass from the same weigh-in
  const ISO = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

  const round1 = (n) => Math.round(n * 10) / 10;

  /* "205.9029", 205.9 or "205.9 lb"; null for anything else, kg included. */
  function number(value, unit) {
    if (typeof value !== "number" && typeof value !== "string") return null;
    const m = String(value).trim().match(/^(\d+(?:\.\d+)?)\s*([a-z%]*)$/i);
    return m && (!m[2] || unit.test(m[2])) ? Number(m[1]) : null;
  }

  function time(value) {
    const m = typeof value === "string" && value.trim().match(ISO);
    const ms = m ? Date.parse(m[0].replace(/([+-]\d{2})(\d{2})$/, "$1:$2")) : NaN;
    return Number.isFinite(ms) ? { ms, day: m[1] } : null;
  }

  globalThis.parseScaleSample = (body, now) => {
    const no = (error) => ({ ok: false, error });
    if (!body || typeof body !== "object" || Array.isArray(body)) return no("send JSON");
    const pounds = /^lbs?$/i;
    const weight = number(body.weight, pounds);
    if (weight === null || weight < MIN_LB || weight > MAX_LB) return no(`weight must be ${MIN_LB} to ${MAX_LB} lb`);
    const at = time(body.measured);
    if (!at) return no("measured must be an ISO 8601 date and time with its offset");
    if (now - at.ms > MAX_AGE_MS) return no("that weight is over 48 hours old");
    if (at.ms - now > MAX_AHEAD_MS) return no("that weight is in the future");

    const together = (value) => {
      const t = time(value);
      return Boolean(t) && Math.abs(t.ms - at.ms) <= TOGETHER_MS;
    };
    let fat = together(body.bodyFatAt) ? number(body.bodyFat, /^%$/) : null;
    if (fat !== null && fat <= 1) fat *= 100; // Health keeps percentages as fractions
    if (fat !== null && (fat < 3 || fat > 75)) fat = null;
    let lean = together(body.leanMassAt) ? number(body.leanMass, pounds) : null;
    if (lean !== null && (lean < 30 || lean > weight)) lean = null;

    return {
      ok: true,
      sample: {
        measured_at: new Date(at.ms).toISOString(),
        day: at.day,
        weight_lb: round1(weight),
        body_fat_pct: fat === null ? null : round1(fat),
        lean_mass_lb: lean === null ? null : round1(lean),
      },
    };
  };
})();
