// ===== Sistem akun 2 tahap + Efek Intip Karakter Terakhir pada Kata Sandi =====
const Auth = (() => {
  const K = {u:"sf_users", s:"sf_session", p:"sf_presence"};
  const COLORS = ["#ffc233","#3ee0c1","#ff9a6b","#b79bff","#6b9bff","#ff8fb1","#9be564"];
  const read = (k,d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
  const write = (k,v) => localStorage.setItem(k, JSON.stringify(v));
  const users = () => read(K.u, {});
  const current = () => users()[read(K.s, null)] || null;

  // Ikon SVG minimalis (mata terbuka & mata dicoret)
  const ICON_EYE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const ICON_EYE_OFF = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;

  async function hash(pw, salt){
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt+":"+pw));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,"0")).join("");
  }

  // Validasi Tahap 1: Email & Kata Sandi
  async function checkStep1(email, pw){
    email = email.trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Masukkan alamat email / Gmail yang valid (contoh: nama@gmail.com).";
    if(pw.length < 6) return "Kata sandi minimal 6 karakter.";
    const already = Object.values(users()).some(x => x.email === email);
    if(already) return "Email ini sudah terdaftar. Silakan masuk.";
    return null;
  }

  // Simpan Akun Lengkap setelah Tahap 2 (Nama & Username/Panggilan)
  async function completeRegister(email, pw, name, username){
    email = email.trim().toLowerCase();
    name = name.trim();
    username = username.trim().toLowerCase().replace(/^@+/, "");
    if(name.length < 2) return "Nama tampilan minimal 2 karakter.";
    if(!/^[a-z0-9_]{3,20}$/.test(username)) return "Nama panggilan (username) 3–20 karakter: huruf kecil, angka, atau _.";
    const u = users();
    if(u[username]) return "Nama panggilan (username) sudah dipakai. Coba yang lain.";
    u[username] = {
      name,
      username,
      email,
      hash: await hash(pw, email),
      color: COLORS[Object.keys(u).length % COLORS.length],
      joined: Date.now()
    };
    write(K.u, u);
    write(K.s, username);
    return null;
  }

  // Masuk bisa menggunakan Email/Gmail ATAU Username
  async function login(idInput, pw){
    idInput = idInput.trim().toLowerCase().replace(/^@+/, "");
    const all = Object.values(users());
    const u = all.find(x => x.email === idInput || x.username === idInput);
    if(!u) return "Akun tidak ditemukan. Silakan daftar terlebih dahulu.";
    const salt = u.email ? u.email : u.username;
    if(u.hash !== await hash(pw, salt)) return "Email/username atau kata sandi salah.";
    write(K.s, u.username);
    return null;
  }

  const logout = () => localStorage.removeItem(K.s);

  // Kehadiran: siapa online dan lagu apa yang sedang diputar
  const presence = () => read(K.p, {});
  const online = n => { const p = presence()[n]; return !!p && Date.now() - p.ts < 40000; };
  function beat(track, off){
    const me = current(); if(!me) return;
    const p = presence(); p[me.username] = {track: track ?? null, ts: off ? 0 : Date.now()}; write(K.p, p);
  }

  // Logika menampilkan karakter terakhir selama 1 detik sebelum berubah menjadi titik (•)
  function attachPasswordPeek(inputEl, eyeBtn){
    let realPw = "";
    let showAll = false;
    let timer = null;

    const renderMasked = (revealLast) => {
      const pos = inputEl.selectionStart ?? realPw.length;
      if(showAll || realPw.length === 0){
        inputEl.value = realPw;
      } else if(revealLast){
        inputEl.value = "•".repeat(realPw.length - 1) + realPw.slice(-1);
      } else {
        inputEl.value = "•".repeat(realPw.length);
      }
      try { inputEl.setSelectionRange(pos, pos); } catch {}
    };

    inputEl.addEventListener("input", () => {
      const val = inputEl.value;
      if(showAll){
        realPw = val;
        return;
      }
      clearTimeout(timer);
      if(val.length > realPw.length){
        const added = val.slice(realPw.length);
        realPw += added;
        renderMasked(true);
        timer = setTimeout(() => renderMasked(false), 1000);
      } else if(val.length < realPw.length){
        realPw = realPw.slice(0, val.length);
        renderMasked(false);
      } else {
        realPw = val;
        renderMasked(true);
        timer = setTimeout(() => renderMasked(false), 1000);
      }
    });

    eyeBtn.onclick = () => {
      showAll = !showAll;
      clearTimeout(timer);
      eyeBtn.innerHTML = showAll ? ICON_EYE_OFF : ICON_EYE;
      eyeBtn.title = showAll ? "Sembunyikan kata sandi" : "Tampilkan kata sandi";
      renderMasked(false);
      inputEl.focus();
    };

    return () => realPw;
  }

  function show(onDone, reason="", startMode="login"){
    const box = document.getElementById("auth");
    let mode = startMode;
    let vals = { email:"", pw:"", name:"", username:"" };
    box.hidden = false;

    const close = () => { box.hidden = true; box.innerHTML = ""; document.removeEventListener("keydown", onKey); };
    const onKey = e => { if(e.key==="Escape") close(); };
    document.addEventListener("keydown", onKey);
    box.onclick = e => { if(e.target===box) close(); };

    const draw = (err="") => {
      if(mode === "profile"){
        box.innerHTML = `<div class="auth-card" role="dialog" aria-modal="true" aria-label="Lengkapi profil">
          <button class="auth-x" id="ax" aria-label="Tutup">✕</button>
          <div class="auth-brand">☀ Sunnyfly</div>
          <p class="auth-sub">Langkah 2 dari 2 · Lengkapi profilmu</p>
          <p class="auth-why" style="border-color:var(--teal)">Akun <b>${vals.email}</b> siap! Sekarang buat nama profil dan nama panggilanmu.</p>
          <form id="af">
            <label>Nama lengkap / tampilan<input id="an" autocomplete="name" placeholder="Contoh: Shandi Pratama" required></label>
            <label>Nama panggilan (username)<input id="au" autocomplete="username" placeholder="Contoh: shann (huruf kecil, angka, _)" required></label>
            <p class="err" role="alert"></p>
            <button class="go" type="submit">Selesai & Masuk</button>
            <button type="button" id="backStep1" class="btn-ghost" style="width:100%;margin-top:8px">← Kembali ubah email</button>
          </form>
        </div>`;
        box.querySelector(".err").textContent = err;
        const n = box.querySelector("#an"), u = box.querySelector("#au");
        n.value = vals.name; u.value = vals.username;
        (err && vals.name ? u : n).focus();
        box.querySelector("#ax").onclick = close;
        box.querySelector("#backStep1").onclick = () => { mode = "register"; draw(); };
        box.querySelector("#af").onsubmit = async e => {
          e.preventDefault();
          vals.name = n.value; vals.username = u.value;
          const r = await completeRegister(vals.email, vals.pw, vals.name, vals.username);
          if(r) return draw(r);
          close(); onDone();
        };
        return;
      }

      box.innerHTML = `<div class="auth-card" role="dialog" aria-modal="true" aria-label="Masuk atau daftar">
        <button class="auth-x" id="ax" aria-label="Tutup">✕</button>
        <div class="auth-brand">☀ Sunnyfly</div>
        <p class="auth-sub">${mode==="register" ? "Langkah 1 dari 2 · Buat akun baru" : "Dengar musik bareng teman."}</p>
        ${reason ? `<p class="auth-why">${reason}</p>` : ""}
        <div class="tabs">
          <button data-m="login" class="${mode==="login"?"on":""}">Masuk</button>
          <button data-m="register" class="${mode==="register"?"on":""}">Daftar</button>
        </div>
        <form id="af">
          <label>${mode==="register" ? "Email / Gmail" : "Email / Gmail atau Username"}
            <input id="ae" type="${mode==="register"?"email":"text"}" autocomplete="email" placeholder="${mode==="register"?"nama@gmail.com":"nama@gmail.com atau username"}" required>
          </label>
          <label>Kata sandi
            <div class="pw-wrap">
              <input id="ap" type="text" autocomplete="off" placeholder="Minimal 6 karakter" required>
              <button type="button" class="pw-eye" id="pwEye" title="Tampilkan kata sandi" aria-label="Tampilkan kata sandi">${ICON_EYE}</button>
            </div>
          </label>
          <p class="err" role="alert"></p>
          <button class="go" type="submit">${mode==="login" ? "Masuk" : "Lanjut buat profil →"}</button>
        </form>
        <small class="note">Akun tersimpan di browser ini (simulasi untuk tugas kuliah).</small>
      </div>`;

      box.querySelector(".err").textContent = err;
      const ae = box.querySelector("#ae"), ap = box.querySelector("#ap"), pwEye = box.querySelector("#pwEye");
      const getRealPassword = attachPasswordPeek(ap, pwEye);

      ae.value = vals.email;
      (err && vals.email ? ap : ae).focus();
      box.querySelector("#ax").onclick = close;
      box.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
      box.querySelector("#af").onsubmit = async e => {
        e.preventDefault();
        vals.email = ae.value;
        vals.pw = getRealPassword();
        if(mode === "register"){
          const r = await checkStep1(vals.email, vals.pw);
          if(r) return draw(r);
          if(!vals.username) vals.username = vals.email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 15);
          mode = "profile";
          draw();
        } else {
          const r = await login(vals.email, vals.pw);
          if(r) return draw(r);
          close(); onDone();
        }
      };
    };
    draw();
  }

  const boot = onDone => onDone();
  return {boot, show, users, current, logout, presence, online, beat, read, write};
})();