/**
 * app.js — GoldPulse Utilities Logic
 * 1. Gold/Silver Billing + EMI/SIP Calculators
 * 2. Live Open-Meteo Weather & Air Quality Index (AQI)
 * 3. Live Multi-Sample Network Speed, Latency & Jitter Test
 * 4. Custom Vector/PNG QR Code Studio & Hardware CSPRNG Password Vault
 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);

  function toast(msg) {
    const el = $("toast-bar");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add("hidden"), 3200);
  }

  let activeAbort = null;
  function setProgress(pct, title, sub, stage = 1) {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    if (title) $("loader-title").textContent = title;
    if (sub) $("loader-sub").textContent = sub;
    $("loader-pct").textContent = `${p}%`;
    $("loader-bar").style.width = `${p}%`;
    const ring = $("loader-ring-prog");
    if (ring) ring.style.strokeDashoffset = String(377 - (377 * p) / 100);
    ["st-0", "st-1", "st-2"].forEach((id, idx) => $(id)?.classList.toggle("on", idx <= stage));
  }
  function showLoader(title, sub, pct = 0, stage = 0) {
    setProgress(pct, title, sub, stage);
    $("loader-overlay").classList.remove("hidden");
    $("btn-loader-cancel").onclick = () => {
      if (activeAbort) { try { activeAbort.abort(); } catch {} activeAbort = null; }
      hideLoader();
      toast("Operation cancelled.");
    };
  }
  function hideLoader() {
    $("loader-overlay").classList.add("hidden");
  }

  function fmtINR(n) {
    const v = Math.round(Number(n) || 0);
    return "₹" + v.toLocaleString("en-IN");
  }

  // Tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const t = btn.dataset.tab;
      document.querySelectorAll(".studio-panel").forEach((p) => p.classList.toggle("hidden", p.id !== `panel-${t}`));
      if (t === "qr") renderQrCode();
    };
  });

  // ── 1. Gold / Silver & EMI / SIP Calculators ────────────────────────────────
  function calcGold() {
    const purVal = $("gp-purity").value;
    const rate10 = Math.max(0, Number($("gp-rate").value) || 0);
    const weight = Math.max(0, Number($("gp-weight").value) || 0);
    const mType = $("gp-making-type").value;
    const mVal = Math.max(0, Number($("gp-making").value) || 0);
    const wastePct = Math.max(0, Number($("gp-wastage").value) || 0);
    const gstPct = Math.max(0, Number($("gp-gst").value) || 0);
    const oldVal = Math.max(0, Number($("gp-old").value) || 0);

    const metalBase = (rate10 / 10) * weight;
    const wastageCost = metalBase * (wastePct / 100);
    const makingCost = mType === "pct" ? metalBase * (mVal / 100) : mVal * weight;
    const subtotal = Math.max(0, metalBase + wastageCost + makingCost - oldVal);
    const gst = subtotal * (gstPct / 100);
    const total = subtotal + gst;

    $("out-gp-metal").textContent = fmtINR(metalBase);
    $("out-gp-making").textContent = fmtINR(makingCost + wastageCost);
    $("out-gp-gst").textContent = fmtINR(gst);
    $("out-gp-total").textContent = fmtINR(total);

    const shareM = total > 0 ? Math.min(96, Math.max(10, Math.round((metalBase / (metalBase + makingCost + wastageCost + gst)) * 100))) : 80;
    $("gp-bar-m").style.width = `${shareM}%`;
    $("gp-bar-extra").style.width = `${100 - shareM}%`;

    return `GoldPulse Jewellery Estimate (${purVal === "silver" ? "999 Silver" : "Gold"})\nRate/10g: ${fmtINR(rate10)} | Weight: ${weight}g\nMetal Value: ${fmtINR(metalBase)}\nMaking+Wastage: ${fmtINR(makingCost + wastageCost)}\nOld Exchange: -${fmtINR(oldVal)}\nGST (${gstPct}%): ${fmtINR(gst)}\nNet Payable: ${fmtINR(total)}`;
  }

  ["gp-purity", "gp-rate", "gp-weight", "gp-making-type", "gp-making", "gp-wastage", "gp-gst", "gp-old"].forEach((id) => {
    $(id).oninput = calcGold;
    $(id).onchange = calcGold;
  });
  document.querySelectorAll(".gp-preset").forEach((b) => {
    b.onclick = () => {
      $("gp-purity").value = b.dataset.purity;
      $("gp-rate").value = b.dataset.rate;
      calcGold();
      toast(`Preset applied: ${b.textContent}`);
    };
  });
  $("btn-gp-copy").onclick = () => {
    const txt = calcGold();
    navigator.clipboard?.writeText(txt);
    toast("Detailed Gold bill copied!");
  };
  $("btn-gp-print").onclick = () => {
    const txt = calcGold();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain" }));
    a.download = "goldpulse-invoice.txt";
    a.click();
    toast("Saved goldpulse-invoice.txt");
  };

  function calcFinance() {
    const P = Math.max(0, Number($("emi-principal").value) || 0);
    const r = Math.max(0.01, Number($("emi-rate").value) || 0) / 1200;
    const n = Math.max(1, Math.round(Number($("emi-months").value) || 1));
    const emi = (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPay = emi * n;
    const interest = Math.max(0, totalPay - P);

    $("out-emi-monthly").textContent = fmtINR(emi);
    $("out-emi-interest").textContent = fmtINR(interest);
    $("out-emi-total").textContent = fmtINR(totalPay);
    const pPct = totalPay > 0 ? Math.round((P / totalPay) * 100) : 80;
    $("emi-bar-p").style.width = `${pPct}%`;
    $("emi-bar-i").style.width = `${100 - pPct}%`;

    // SIP with optional annual step-up
    const mSip = Math.max(0, Number($("sip-monthly").value) || 0);
    const annR = Math.max(0, Number($("sip-rate").value) || 0) / 100;
    const mR = annR / 12;
    const yrs = Math.max(1, Math.min(50, Math.round(Number($("sip-years").value) || 1)));
    const step = Math.max(0, Number($("sip-step").value) || 0) / 100;

    let invested = 0, corpus = 0, curSip = mSip;
    for (let y = 0; y < yrs; y++) {
      for (let m = 0; m < 12; m++) {
        corpus = (corpus + curSip) * (1 + mR);
        invested += curSip;
      }
      curSip *= (1 + step);
    }
    $("out-sip-inv").textContent = fmtINR(invested);
    $("out-sip-gain").textContent = fmtINR(corpus - invested);
    $("out-sip-total").textContent = fmtINR(corpus);
  }
  ["emi-principal", "emi-rate", "emi-months", "sip-monthly", "sip-rate", "sip-years", "sip-step"].forEach((id) => {
    $(id).oninput = calcFinance;
  });

  // ── 2. Live Weather & AQI (Open-Meteo Zero-Key CORS API) ────────────────────
  function wmoLabel(code) {
    if (code === 0) return "Clear Sky";
    if (code <= 3) return "Partly Cloudy";
    if (code <= 48) return "Fog / Mist";
    if (code <= 67) return "Rain / Drizzle";
    if (code <= 77) return "Snow";
    if (code <= 86) return "Showers";
    return "Thunderstorm";
  }
  function aqiStatus(aqi) {
    if (aqi <= 50) return "Good · Clean Air";
    if (aqi <= 100) return "Moderate";
    if (aqi <= 150) return "Sensitive Groups Caution";
    if (aqi <= 200) return "Unhealthy";
    if (aqi <= 300) return "Very Unhealthy";
    return "Hazardous";
  }

  async function fetchWeatherCoords(lat, lon, label) {
    activeAbort = new AbortController();
    showLoader("Fetching Live Weather & AQI", `Querying Open-Meteo satellites for ${label}...`, 22, 0);
    try {
      const fUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`;
      const aUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone`;
      setProgress(55, "Receiving Telemetry", "Downloading Weather + PM2.5 / AQI streams...", 1);
      const [fRes, aRes] = await Promise.all([
        fetch(fUrl, { signal: activeAbort.signal }).then((r) => r.json()),
        fetch(aUrl, { signal: activeAbort.signal }).then((r) => r.json())
      ]);
      setProgress(92, "Rendering Dashboard", "Building 5-day forecast & AQI breakdown...", 2);

      const cur = fRes.current || {};
      const aq = aRes.current || {};
      $("w-location-label").textContent = `${label} (${Number(lat).toFixed(2)}, ${Number(lon).toFixed(2)})`;
      $("w-temp").textContent = `${cur.temperature_2m ?? "--"} °C`;
      $("w-cond").textContent = `${wmoLabel(Number(cur.weather_code || 0))} · Feels ${cur.apparent_temperature ?? "--"} °C`;
      $("w-hum").textContent = `${cur.relative_humidity_2m ?? "--"}%`;
      $("w-wind").textContent = `Wind: ${cur.wind_speed_10m ?? "--"} km/h`;

      const usAqi = Number(aq.us_aqi || 0);
      $("w-aqi").textContent = `${usAqi || "--"}`;
      $("w-aqi-badge").textContent = usAqi ? aqiStatus(usAqi) : "Unavailable";
      $("w-pm25").textContent = `${aq.pm2_5 ?? "--"} µg/m³`;
      $("w-pm10").textContent = `PM10: ${aq.pm10 ?? "--"} µg/m³`;
      $("w-no2").textContent = `${aq.nitrogen_dioxide ?? "--"} µg/m³`;
      $("w-o3").textContent = `O3: ${aq.ozone ?? "--"} µg/m³`;

      const d = fRes.daily || {};
      const row = $("w-forecast-row");
      row.innerHTML = "";
      (d.time || []).forEach((dt, idx) => {
        const hi = d.temperature_2m_max?.[idx] ?? "--";
        const lo = d.temperature_2m_min?.[idx] ?? "--";
        const rain = d.precipitation_probability_max?.[idx] ?? 0;
        const box = document.createElement("div");
        box.className = "metric-box";
        box.innerHTML = `<div class="metric-label">${dt}</div><div class="metric-val" style="font-size:16px;">${lo}° / ${hi}°C</div><div class="muted" style="margin:2px 0 0;">Rain: ${rain}%</div>`;
        row.appendChild(box);
      });
      setProgress(100, "Done", "Live Weather & AQI ready!", 2);
      hideLoader();
      toast(`Updated weather & AQI for ${label}`);
    } catch (err) {
      if (err?.name === "AbortError") return;
      hideLoader();
      toast(`Telemetry error: ${err.message}`);
    }
  }

  async function searchCityWeather(cityName) {
    const q = (cityName || $("w-city-in").value).trim();
    if (!q) { toast("Enter a city name!"); return; }
    activeAbort = new AbortController();
    showLoader("Locating City", `Searching coordinates for "${q}"...`, 12, 0);
    try {
      const g = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=en&format=json`, { signal: activeAbort.signal }).then((r) => r.json());
      const loc = g?.results?.[0];
      if (!loc) { hideLoader(); toast(`City "${q}" not found.`); return; }
      await fetchWeatherCoords(loc.latitude, loc.longitude, `${loc.name}, ${loc.country_code || ""}`);
    } catch (err) {
      if (err?.name === "AbortError") return;
      hideLoader();
      toast(`Search failed: ${err.message}`);
    }
  }

  $("btn-w-search").onclick = () => searchCityWeather();
  document.querySelectorAll(".w-quick").forEach((b) => {
    b.onclick = () => { $("w-city-in").value = b.dataset.city; searchCityWeather(b.dataset.city); };
  });
  $("btn-w-gps").onclick = () => {
    if (!navigator.geolocation) { toast("Geolocation unsupported in this browser."); return; }
    showLoader("Locating GPS", "Requesting coordinates for Air Quality Near Me...", 15, 0);
    navigator.geolocation.getCurrentPosition(
      (pos) => fetchWeatherCoords(pos.coords.latitude, pos.coords.longitude, "Your Current Location"),
      (err) => { hideLoader(); toast(`GPS denied/error: ${err.message}`); },
      { timeout: 8000 }
    );
  };

  // ── 3. Network Speed, Latency & Jitter Test ─────────────────────────────────
  const spdHistory = [];
  $("btn-spd-run").onclick = async () => {
    activeAbort = new AbortController();
    showLoader("Testing Network Latency", "Measuring 5 HTTPS RTT ping samples...", 10, 0);
    try {
      const pings = [];
      const pingUrl = "https://cdn.jsdelivr.net/npm/three@0.160.0/package.json";
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now();
        await fetch(`${pingUrl}?t=${Date.now()}_${i}`, { cache: "no-store", signal: activeAbort.signal });
        pings.push(performance.now() - t0);
        setProgress(12 + (i + 1) * 7, "Measuring Latency", `Ping #${i + 1}: ${Math.round(pings[i])} ms`, 0);
      }
      const avgPing = pings.reduce((a, b) => a + b, 0) / pings.length;
      const jitter = Math.max(...pings) - Math.min(...pings);

      setProgress(50, "Testing Download Bandwidth", "Streaming multi-chunk payload (~660 KB x 2)...", 1);
      const payloadUrl = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
      let totalBytes = 0;
      const dlStart = performance.now();
      for (let run = 0; run < 2; run++) {
        const resp = await fetch(`${payloadUrl}?b=${Date.now()}_${run}`, { cache: "no-store", signal: activeAbort.signal });
        const reader = resp.body?.getReader();
        if (reader) {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            totalBytes += value.byteLength;
            const liveElapsed = Math.max(0.05, (performance.now() - dlStart) / 1000);
            const liveMbps = ((totalBytes * 8) / (liveElapsed * 1e6)).toFixed(1);
            const pct = Math.min(96, 50 + Math.round(((run * 660000 + Math.min(660000, totalBytes)) / 1320000) * 44));
            setProgress(pct, "Testing Download Throughput", `${liveMbps} Mbps live...`, 1);
          }
        } else {
          const buf = await resp.arrayBuffer();
          totalBytes += buf.byteLength;
        }
      }
      const elapsedSec = Math.max(0.02, (performance.now() - dlStart) / 1000);
      const mbps = (totalBytes * 8) / (elapsedSec * 1e6);
      const grade = mbps >= 80 ? "4K Ultra Fiber" : mbps >= 25 ? "HD Gaming Ready" : mbps >= 8 ? "Standard Web" : "Low Bandwidth";

      $("spd-dl").textContent = `${mbps.toFixed(1)} Mbps`;
      $("spd-ping").textContent = `${Math.round(avgPing)} ms`;
      $("spd-jitter").textContent = `${Math.round(jitter)} ms`;
      $("spd-grade").textContent = grade;

      spdHistory.unshift({ time: new Date().toLocaleTimeString(), mbps: mbps.toFixed(1), ping: Math.round(avgPing), jitter: Math.round(jitter) });
      $("spd-hist-wrap").innerHTML = spdHistory.slice(0, 4).map((h) =>
        `<div class="metric-box" style="margin-top:8px;"><b>${h.time}</b> · Down: <span style="color:#fbbf24">${h.mbps} Mbps</span> · Ping: <span style="color:#22d3ee">${h.ping} ms</span> · Jitter: ${h.jitter} ms</div>`
      ).join("");

      setProgress(100, "Speed Test Complete", `${mbps.toFixed(1)} Mbps · ${Math.round(avgPing)} ms ping`, 2);
      hideLoader();
      toast(`Speed Test Done: ${mbps.toFixed(1)} Mbps`);
    } catch (err) {
      if (err?.name === "AbortError") return;
      hideLoader();
      toast(`Speed test failed: ${err.message}`);
    }
  };

  // ── 4. HD QR Code Studio & Password Vault ───────────────────────────────────
  let lastQrObj = null;
  function renderQrCode() {
    const txt = ($("qr-text").value || "https://goldpulse-tools.vercel.app/").trim();
    const fg = $("qr-fg").value || "#0f172a";
    const bg = $("qr-bg").value || "#ffffff";
    const caption = $("qr-label").value.trim();
    const canvas = $("qr-canvas");
    const ctx = canvas.getContext("2d");

    if (typeof window.qrcode !== "function") {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 14px system-ui";
      ctx.fillText("Loading QR engine...", 48, 130);
      return;
    }

    const qr = window.qrcode(0, "M");
    qr.addData(txt);
    qr.make();
    lastQrObj = qr;

    const count = qr.getModuleCount();
    const pad = 16;
    const capH = caption ? 34 : 0;
    const cell = Math.max(4, Math.floor((280 - pad * 2) / count));
    const size = cell * count + pad * 2;
    canvas.width = size;
    canvas.height = size + capH;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = fg;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(pad + c * cell, pad + r * cell, cell, cell);
        }
      }
    }
    if (caption) {
      ctx.fillStyle = fg;
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(caption.slice(0, 28), size / 2, size + 20);
    }
  }

  $("btn-qr-gen").onclick = () => { renderQrCode(); toast("QR Code updated!"); };
  ["qr-text", "qr-fg", "qr-bg", "qr-label"].forEach((id) => $(id).oninput = renderQrCode);
  $("btn-qr-png").onclick = () => {
    renderQrCode();
    $("qr-canvas").toBlob((b) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = "goldpulse-qr.png";
      a.click();
      toast("Downloaded goldpulse-qr.png!");
    }, "image/png");
  };
  $("btn-qr-svg").onclick = () => {
    renderQrCode();
    if (!lastQrObj) return;
    const fg = $("qr-fg").value || "#0f172a";
    const bg = $("qr-bg").value || "#ffffff";
    const count = lastQrObj.getModuleCount();
    const cell = 8, pad = 16, size = count * cell + pad * 2;
    let rects = `<rect width="100%" height="100%" fill="${bg}"/>`;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (lastQrObj.isDark(r, c)) rects += `<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell}" height="${cell}" fill="${fg}"/>`;
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${rects}</svg>`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    a.download = "goldpulse-qr.svg";
    a.click();
    toast("Downloaded vector goldpulse-qr.svg!");
  };

  // Cryptographic Password Generator
  function genOnePw() {
    const len = Number($("pw-len").value) || 20;
    let pool = "";
    if ($("pw-upper").checked) pool += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if ($("pw-lower").checked) pool += "abcdefghijklmnopqrstuvwxyz";
    if ($("pw-num").checked) pool += "0123456789";
    if ($("pw-sym").checked) pool += "!@#$%^&*()-_=+[]{}:?";
    if ($("pw-noambig").checked) pool = pool.replace(/[0O1lI]/g, "");
    if (!pool) pool = "abcdefghijklmnopqrstuvwxyz0123456789";

    const buf = new Uint32Array(len);
    crypto.getRandomValues(buf);
    let out = "";
    for (let i = 0; i < len; i++) out += pool[buf[i] % pool.length];
    return { out, bits: Math.round(len * Math.log2(pool.length)) };
  }
  function refreshPasswords() {
    $("pw-len-val").textContent = $("pw-len").value;
    const first = genOnePw();
    $("pw-out").value = first.out;
    $("pw-strength").textContent = `Entropy: ~${first.bits} bits (${first.bits >= 100 ? "Ultra Strong" : first.bits >= 70 ? "Strong" : "Moderate"})`;
    const batch = [];
    for (let i = 0; i < 5; i++) batch.push(genOnePw().out);
    $("pw-batch").value = batch.join("\n");
  }
  $("pw-len").oninput = refreshPasswords;
  $("btn-pw-gen").onclick = () => { refreshPasswords(); toast("Generated fresh CSPRNG keys!"); };
  $("btn-pw-copy").onclick = () => { navigator.clipboard?.writeText($("pw-out").value); toast("Password copied!"); };

  // Boot initial calculations
  calcGold();
  calcFinance();
  refreshPasswords();
})();
