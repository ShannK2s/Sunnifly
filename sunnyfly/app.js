// ====== DATA OTOMATIS dari songs.js ======
const GRADS = ["#ff9a6b,#ff5d8f","#3ee0c1,#2b6cff","#ffd36b,#ff7a59","#7c6cff,#3ee0c1","#ff5d8f,#7c6cff","#6bffb0,#1fa2ff","#b06bff,#ff5d8f","#ffb86b,#ff5d8f"];
const grad = s => { let h=0; for(const ch of s) h=(h*31+ch.charCodeAt(0))>>>0; return `linear-gradient(135deg,${GRADS[h%GRADS.length]})`; };
const TRACKS = SONGS.map((s,i) => ({...s, id:i, key:s.artist+"|"+s.title, g:grad(s.title)}));
const byKey = Object.fromEntries(TRACKS.map(t => [t.key, t]));
const coverCss = t => t.cover ? `url('${t.cover}'),${t.g}` : t.g;
const GENRES = [...new Set(TRACKS.map(t => t.genre))];
const NON_TRENDING_TITLES = ["sunset di tanah anarki"];
const isTrendingTrack = t =>
  t.trending !== false &&
  !NON_TRENDING_TITLES.includes(t.title.trim().toLowerCase());
const ARTISTS = [...new Set(TRACKS.map(t => t.artist))]
  .map(name => {
    const artistTracks = TRACKS.filter(t => t.artist === name);
    const hasPhoto = Boolean(ARTIST_PHOTOS[name]);
    return {
      name,
      g: grad(name),
      photo: hasPhoto ? ARTIST_PHOTOS[name] : "",
      hasPhoto,
      count: artistTracks.length
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
const COLORS = ["#ffc233","#3ee0c1","#ff9a6b","#b79bff","#6b9bff"];
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $ = id => document.getElementById(id), audio = $("audio");
const rd = Auth.read, wr = Auth.write;
const timeAgo = ts => { const m = Math.floor((Date.now()-ts)/60000); return m<1?"Baru saja":m<60?m+"m lalu":m<1440?Math.floor(m/60)+"j lalu":Math.floor(m/1440)+"h lalu"; };
const fmt = s => isNaN(s) ? "0:00" : Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");

// Helper Render Avatar
function renderAvatar(u, extraClass = "", extraStyle = "", extraAttr = ""){
  const name = (u && u.name) ? u.name : "?";
  const color = (u && u.color) ? u.color : "#ffc233";
  const photo = u && u.photo ? u.photo : "";
  const cls = ["avatar", extraClass, photo ? "has-photo" : ""].filter(Boolean).join(" ");
  const inner = photo ? `<img src="${photo}" alt="${esc(name)}">` : esc(name[0].toUpperCase());
  return `<div class="${cls}" style="--c:${color};${extraStyle}" ${extraAttr}>${inner}</div>`;
}

// Modal Crop & Zoom Interaktif untuk Foto Profil
function openAvatarCropModal(file){
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const m = $("socialModal");
      m.hidden = false;
      m.innerHTML = `<div class="auth-card spacious">
        <button class="auth-x" id="smClose">✕</button>
        <div class="auth-brand" style="font-size:24px">Atur Foto Profil</div>
        <p class="auth-sub">Geser foto untuk mengatur posisi, lalu atur perbesaran.</p>
        <div class="crop-stage" id="cropStage">
          <img id="cropImg" src="${ev.target.result}" alt="Preview Crop">
        </div>
        <label>Perbesaran (Zoom): <span id="zoomValText" style="color:var(--teal);font-weight:700">1.0x</span>
          <input type="range" id="cropZoom" min="1" max="3" step="0.05" value="1">
        </label>
        <button class="go" id="saveCropBtn">Simpan Foto Profil</button>
      </div>`;

      const stageSize = 220;
      const baseScale = Math.max(stageSize / img.width, stageSize / img.height);
      let zoom = 1;
      let offsetX = (stageSize - img.width * baseScale) / 2;
      let offsetY = (stageSize - img.height * baseScale) / 2;

      const stage = $("cropStage"), cropImg = $("cropImg"), zoomInp = $("cropZoom"), zoomTxt = $("zoomValText");

      const clampAndApply = () => {
        const curScale = baseScale * zoom;
        const dispW = img.width * curScale;
        const dispH = img.height * curScale;
        offsetX = Math.min(0, Math.max(stageSize - dispW, offsetX));
        offsetY = Math.min(0, Math.max(stageSize - dispH, offsetY));
        cropImg.style.width = dispW + "px";
        cropImg.style.height = dispH + "px";
        cropImg.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
      };

      clampAndApply();

      zoomInp.oninput = () => {
        const oldScale = baseScale * zoom;
        const cx = (stageSize / 2 - offsetX) / oldScale;
        const cy = (stageSize / 2 - offsetY) / oldScale;
        zoom = Number(zoomInp.value);
        zoomTxt.textContent = zoom.toFixed(1) + "x";
        const newScale = baseScale * zoom;
        offsetX = stageSize / 2 - cx * newScale;
        offsetY = stageSize / 2 - cy * newScale;
        clampAndApply();
      };

      let dragging = false, startX = 0, startY = 0;
      stage.onpointerdown = e => {
        dragging = true;
        startX = e.clientX - offsetX;
        startY = e.clientY - offsetY;
        stage.setPointerCapture(e.pointerId);
      };
      stage.onpointermove = e => {
        if(!dragging) return;
        offsetX = e.clientX - startX;
        offsetY = e.clientY - startY;
        clampAndApply();
      };
      stage.onpointerup = () => { dragging = false; };
      stage.onpointercancel = () => { dragging = false; };

      $("smClose").onclick = () => closeSocialModal(false);
      $("saveCropBtn").onclick = () => {
        const outSize = 256;
        const ratio = outSize / stageSize;
        const curScale = baseScale * zoom;
        const canvas = document.createElement("canvas");
        canvas.width = outSize;
        canvas.height = outSize;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(
          img,
          offsetX * ratio,
          offsetY * ratio,
          img.width * curScale * ratio,
          img.height * curScale * ratio
        );
        const u = Auth.users();
        u[me.username].photo = canvas.toDataURL("image/jpeg", 0.88);
        wr("sf_users", u);
        loadUser();
        closeSocialModal(false);
        render();
      };
    };
    img.onerror = () => alert("Gagal membaca file gambar. Coba pilih file lain.");
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

// ====== INDEXEDDB UNTUK MEDIA STORY (FOTO & VIDEO) ======
const MediaDB = (() => {
  const open = () => new Promise((res, rej) => {
    const req = indexedDB.open("SunnyflyMediaDB", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("media");
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
  return {
    async save(id, blob){
      const db = await open();
      return new Promise((res, rej) => {
        const tx = db.transaction("media", "readwrite");
        tx.objectStore("media").put(blob, id);
        tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
      });
    },
    async getUrl(id){
      if(!id) return null;
      const db = await open();
      return new Promise(res => {
        const tx = db.transaction("media", "readonly");
        const req = tx.objectStore("media").get(id);
        req.onsuccess = () => res(req.result ? URL.createObjectURL(req.result) : null);
        req.onerror = () => res(null);
      });
    },
    async del(id){
      if(!id) return;
      const db = await open();
      const tx = db.transaction("media", "readwrite");
      tx.objectStore("media").delete(id);
    }
  };
})();

// ====== PREMIUM & WEB AUDIO SOUND MIXER ======
const isPremiumUser = u => Boolean(u && u.isPremium);
const hasPremium = () => Boolean(me && isPremiumUser(me));

let adCountdownTimer = null;
let adInProgress = false;
let pendingPlayArgs = null;

let audioCtx = null, mediaSourceNode = null, vocalFilter = null, drumFilter = null, bassFilter = null, trebleFilter = null;
const soundSettings = { vocal: 0, drum: 0, bass: 0, treble: 0 };

function initAudioMixer(){
  if(audioCtx || !audio) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if(!Ctx) return;
  try {
    audioCtx = new Ctx();
    mediaSourceNode = audioCtx.createMediaElementSource(audio);

    // Fokus rentang frekuensi vokal (mid-high presence)
    vocalFilter = audioCtx.createBiquadFilter();
    vocalFilter.type = "peaking";
    vocalFilter.frequency.value = 1800;
    vocalFilter.Q.value = 1.1;
    vocalFilter.gain.value = soundSettings.vocal;

    // Fokus punch drum / perkusi (low-mid)
    drumFilter = audioCtx.createBiquadFilter();
    drumFilter.type = "peaking";
    drumFilter.frequency.value = 140;
    drumFilter.Q.value = 1.4;
    drumFilter.gain.value = soundSettings.drum;

    // Sub / Bass
    bassFilter = audioCtx.createBiquadFilter();
    bassFilter.type = "lowshelf";
    bassFilter.frequency.value = 90;
    bassFilter.gain.value = soundSettings.bass;

    // Treble / Air
    trebleFilter = audioCtx.createBiquadFilter();
    trebleFilter.type = "highshelf";
    trebleFilter.frequency.value = 5500;
    trebleFilter.gain.value = soundSettings.treble;

    mediaSourceNode.connect(bassFilter);
    bassFilter.connect(drumFilter);
    drumFilter.connect(vocalFilter);
    vocalFilter.connect(trebleFilter);
    trebleFilter.connect(audioCtx.destination);
  } catch(_) {}
}

function applySoundSettingsToNodes(){
  const active = hasPremium();
  if(vocalFilter) vocalFilter.gain.value = active ? soundSettings.vocal : 0;
  if(drumFilter) drumFilter.gain.value = active ? soundSettings.drum : 0;
  if(bassFilter) bassFilter.gain.value = active ? soundSettings.bass : 0;
  if(trebleFilter) trebleFilter.gain.value = active ? soundSettings.treble : 0;
}

function setUserPremiumStatus(statusVal){
  if(!me) return;
  const users = Auth.users();
  if(!users[me.username]) return;
  users[me.username].isPremium = Boolean(statusVal);
  wr("sf_users", users);
  loadUser();
  applySoundSettingsToNodes();
  render();
}

function openPremiumUpgradeModal(reasonText = "Nikmati kontrol sound (Vokal, Drum, Bass, Treble) dan bebas iklan selamanya."){
  requireLogin("Masuk dulu untuk mengaktifkan akun Sunnyfly Premium.", () => {
    const m = $("socialModal");
    m.hidden = false;
    const isP = hasPremium();
    m.innerHTML = `<div class="auth-card spacious ad-card">
      <button class="auth-x" id="smClose">✕</button>
      <div class="ad-pill">☀ SUNNYFLY PREMIUM</div>
      <div class="auth-brand" style="font-size:24px">${isP ? "Status Premium Aktif" : "Upgrade ke Premium"}</div>
      <p class="auth-sub">${esc(reasonText)}</p>
      <div class="ad-banner-box" style="text-align:left">
        <strong>Keuntungan Member Premium:</strong>
        <p>• <b>Atur Sound (Vokal, Drum, Bass, Treble):</b> Atur karakter suara lagu langsung dari pemutar.<br>
        • <b>Bebas Iklan:</b> Tidak ada jeda iklan 15 detik setiap 5 pemutaran.<br>
        • <b>Badge Eksklusif:</b> Tanda <b>PREMIUM</b> pada profil akunmu.</p>
      </div>
      ${isP
        ? `<button type="button" class="btn-ghost" id="btnCancelPrem" style="width:100%;color:var(--coral)">Nonaktifkan Status Premium</button>`
        : `<button type="button" class="go" id="btnActivatePrem">Aktifkan Sunnyfly Premium Sekarang</button>`}
    </div>`;

    $("smClose").onclick = () => closeSocialModal(false);
    if($("btnActivatePrem")){
      $("btnActivatePrem").onclick = () => {
        setUserPremiumStatus(true);
        closeSocialModal(false);
      };
    }
    if($("btnCancelPrem")){
      $("btnCancelPrem").onclick = () => {
        setUserPremiumStatus(false);
        closeSocialModal(false);
      };
    }
  });
}

function openSoundMixerModal(){
  if(!hasPremium()){
    openPremiumUpgradeModal("Fitur Atur Sound (Vokal, Drum, Bass, Treble) khusus untuk pengguna Sunnyfly Premium.");
    return;
  }
  initAudioMixer();
  if(audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(()=>{});
  applySoundSettingsToNodes();

  const m = $("socialModal");
  m.hidden = false;
  m.innerHTML = `<div class="auth-card spacious mixer-card">
    <button class="auth-x" id="smClose">✕</button>
    <div style="display:flex;align-items:center;gap:8px">
      <div class="auth-brand" style="font-size:22px">Atur Sound</div>
      <span class="badge-premium">PREMIUM</span>
    </div>
    <p class="auth-sub">Sesuaikan penekanan Vokal, Drum, Bass, dan Treble secara real-time.</p>
    <div class="mixer-grid">
      <div class="mixer-item">
        <div class="mixer-item-top"><span>Vokal</span><span id="valVocal">${soundSettings.vocal > 0 ? "+" : ""}${soundSettings.vocal} dB</span></div>
        <input type="range" id="rngVocal" min="-12" max="12" step="1" value="${soundSettings.vocal}">
      </div>
      <div class="mixer-item">
        <div class="mixer-item-top"><span>Drum</span><span id="valDrum">${soundSettings.drum > 0 ? "+" : ""}${soundSettings.drum} dB</span></div>
        <input type="range" id="rngDrum" min="-12" max="12" step="1" value="${soundSettings.drum}">
      </div>
      <div class="mixer-item">
        <div class="mixer-item-top"><span>Bass</span><span id="valBass">${soundSettings.bass > 0 ? "+" : ""}${soundSettings.bass} dB</span></div>
        <input type="range" id="rngBass" min="-12" max="12" step="1" value="${soundSettings.bass}">
      </div>
      <div class="mixer-item">
        <div class="mixer-item-top"><span>Treble</span><span id="valTreble">${soundSettings.treble > 0 ? "+" : ""}${soundSettings.treble} dB</span></div>
        <input type="range" id="rngTreble" min="-12" max="12" step="1" value="${soundSettings.treble}">
      </div>
    </div>
    <button type="button" class="btn-ghost" id="btnResetSound" style="width:100%">Reset ke Default (0 dB)</button>
  </div>`;

  const bindBand = (rngId, valId, key) => {
    const rng = $(rngId), lbl = $(valId);
    rng.oninput = () => {
      const v = Number(rng.value);
      soundSettings[key] = v;
      lbl.textContent = (v > 0 ? "+" : "") + v + " dB";
      applySoundSettingsToNodes();
    };
  };
  bindBand("rngVocal", "valVocal", "vocal");
  bindBand("rngDrum", "valDrum", "drum");
  bindBand("rngBass", "valBass", "bass");
  bindBand("rngTreble", "valTreble", "treble");

  $("btnResetSound").onclick = () => {
    soundSettings.vocal = 0; soundSettings.drum = 0; soundSettings.bass = 0; soundSettings.treble = 0;
    applySoundSettingsToNodes();
    openSoundMixerModal();
  };
  $("smClose").onclick = () => closeSocialModal(false);
}

function getPlayCounterKey(){
  return "sf_play_cnt_" + (me ? me.username : "guest");
}

function openAdBreakModal(onFinish){
  if(adInProgress) return;
  adInProgress = true;
  audio.pause();
  if(adCountdownTimer){ clearInterval(adCountdownTimer); adCountdownTimer = null; }

  let remaining = 15;
  const m = $("socialModal");
  m.hidden = false;
  m.innerHTML = `<div class="auth-card spacious ad-card">
    <div class="ad-pill">IKLAN JEDA · SETIAP 5 PEMUTARAN</div>
    <div class="auth-brand" style="font-size:22px">Jeda Iklan Sebentar</div>
    <p class="auth-sub">Pemutaran lagu berikutnya akan dimulai otomatis setelah 15 detik.</p>
    <div class="ad-timer-ring" id="adTimerNum">${remaining}s</div>
    <div class="ad-banner-box">
      <strong>Mau Dengar Tanpa Iklan & Atur Sound?</strong>
      <p>Upgrade ke <b>Sunnyfly Premium</b> untuk menghilangkan iklan jeda 15 detik dan membuka fitur Vokal, Drum, Bass, & Treble.</p>
      <button type="button" class="btn-sun" id="btnAdUpgrade" style="margin-top:10px;padding:8px 16px;font-size:12.5px">Lihat Paket Premium</button>
    </div>
  </div>`;

  if($("btnAdUpgrade")){
    $("btnAdUpgrade").onclick = () => {
      clearInterval(adCountdownTimer);
      adCountdownTimer = null;
      adInProgress = false;
      pendingPlayArgs = null;
      m.hidden = true;
      m.innerHTML = "";
      openPremiumUpgradeModal();
    };
  }

  adCountdownTimer = setInterval(() => {
    remaining -= 1;
    const numEl = $("adTimerNum");
    if(numEl) numEl.textContent = Math.max(0, remaining) + "s";
    if(remaining <= 0){
      clearInterval(adCountdownTimer);
      adCountdownTimer = null;
      adInProgress = false;
      m.hidden = true;
      m.innerHTML = "";
      if(typeof onFinish === "function") onFinish();
    }
  }, 1000);
}

// ====== STATE ======
let me = null, view = {type:"home"}, query = "", current = null, queue = [], liked = new Set(), synced = true, userTab = "all";
let clipEndTime = null, previewAudio = null, feedSelectedTrack = "", storyAutoTimer = null, noteClipTimer = null;
const likedKey = () => "sf_liked_"+me.username;
const chatKey = gk => "sf_chat_"+gk, npKey = gk => "sf_np_"+gk;

// ====== KOMPONEN PEMILIH LAGU VISUAL ======
function renderVisualSongPicker(prefix, selectedId, allowNone = true){
  const selTrack = selectedId !== "" && selectedId != null ? TRACKS[Number(selectedId)] : null;
  return `<div class="song-picker" id="${prefix}Wrap">
    <button type="button" class="song-picker-btn" id="${prefix}Btn">
      <div class="cover" style="${selTrack ? `background-image:${coverCss(selTrack)}` : ""}">${selTrack ? "" : "♪"}</div>
      <div class="sp-info">
        <strong>${selTrack ? esc(selTrack.title) : "Pilih Lagu..."}</strong>
        <small>${selTrack ? esc(selTrack.artist) : "Klik untuk memilih lagu dengan cover album"}</small>
      </div>
      <span style="font-size:12px;color:var(--sun);font-weight:700">${selTrack ? "Ganti" : "Pilih"}</span>
    </button>
    <div class="song-picker-list" id="${prefix}List" hidden>
      <input type="text" class="song-picker-search" id="${prefix}Search" placeholder="Cari judul lagu atau artis...">
      ${allowNone ? `<button type="button" class="song-opt ${!selTrack?"on":""}" data-pick="">
        <div class="cover" style="background:var(--panel)">✕</div>
        <div><strong>Tanpa lagu</strong><small>Kosongkan pilihan lagu</small></div>
      </button>` : ""}
      ${TRACKS.map(t => `<button type="button" class="song-opt ${selTrack&&selTrack.id===t.id?"on":""}" data-pick="${t.id}" data-search="${esc((t.title+" "+t.artist).toLowerCase())}">
        <div class="cover" style="background-image:${coverCss(t)}"></div>
        <div><strong>${esc(t.title)}</strong><small>${esc(t.artist)} · ${esc(t.genre)}</small></div>
      </button>`).join("")}
    </div>
  </div>`;
}

function bindVisualSongPicker(prefix, initialId, onChange){
  let currentVal = initialId !== "" && initialId != null ? String(initialId) : "";
  const btn = $(`${prefix}Btn`), list = $(`${prefix}List`), search = $(`${prefix}Search`);
  btn.onclick = () => {
    list.hidden = !list.hidden;
    if(!list.hidden) search.focus();
  };
  search.oninput = () => {
    const q = search.value.trim().toLowerCase();
    list.querySelectorAll("[data-search]").forEach(opt => {
      opt.style.display = opt.dataset.search.includes(q) ? "flex" : "none";
    });
  };
  list.querySelectorAll("[data-pick]").forEach(opt => {
    opt.onclick = () => {
      currentVal = opt.dataset.pick;
      list.querySelectorAll(".song-opt").forEach(x => x.classList.remove("on"));
      opt.classList.add("on");
      const t = currentVal !== "" ? TRACKS[Number(currentVal)] : null;
      const cov = btn.querySelector(".cover");
      cov.style.backgroundImage = t ? coverCss(t) : "";
      cov.textContent = t ? "" : "♪";
      btn.querySelector("strong").textContent = t ? t.title : "Pilih Lagu...";
      btn.querySelector("small").textContent = t ? t.artist : "Klik untuk memilih lagu dengan cover album";
      btn.querySelector("span").textContent = t ? "Ganti" : "Pilih";
      list.hidden = true;
      if(onChange) onChange(currentVal);
    };
  });
  return () => currentVal;
}

// ====== SOSIAL: FOLLOWER, TEMAN (MUTUAL FOLLBACK) & DIRECT MESSAGE (DM) ======
const getFollows = () => rd("sf_follows", []);
const isFollowing = (from, to) => getFollows().some(f => f.from===from && f.to===to);
const isFriend = (u1, u2) => u1!==u2 && isFollowing(u1, u2) && isFollowing(u2, u1);
const followerCount = u => getFollows().filter(f => f.to===u).length;
const followingCount = u => getFollows().filter(f => f.from===u).length;
const getMyFriends = () => {
  if(!me) return [];
  return Object.values(Auth.users()).filter(u => u.username !== me.username && isFriend(me.username, u.username));
};

const dmRoomKey = (u1, u2) => "sf_dm_" + [u1, u2].sort().join("__");
const getDmMessages = (u1, u2) => rd(dmRoomKey(u1, u2), []);
function sendDmMessage(toUser, text, trackId = null){
  if(!me || !isFriend(me.username, toUser)) return;
  const cleanText = (text || "").trim();
  if(!cleanText && trackId == null) return;
  const key = dmRoomKey(me.username, toUser);
  const msgs = rd(key, []);
  msgs.push({
    u: me.username,
    name: me.name,
    text: cleanText.slice(0, 500),
    trackId: trackId != null ? Number(trackId) : null,
    t: Date.now()
  });
  wr(key, msgs.slice(-150));
}

function toggleFollow(target){
  requireLogin("Masuk dulu untuk mengikuti pengguna lain.", () => {
    if(target === me.username) return;
    let fs = getFollows();
    fs = isFollowing(me.username, target) ? fs.filter(f => !(f.from===me.username && f.to===target)) : [...fs, {from:me.username, to:target, ts:Date.now()}];
    wr("sf_follows", fs); render();
  });
}

function openFollowListModal(uname, mode){
  const allU = Auth.users();
  const targetUser = allU[uname];
  if(!targetUser) return;
  const fs = getFollows();
  const usernames = mode === "followers"
    ? fs.filter(f => f.to === uname).map(f => f.from)
    : fs.filter(f => f.from === uname).map(f => f.to);

  const listUsers = usernames.map(id => allU[id]).filter(Boolean);
  const title = mode === "followers" ? `Pengikut ${targetUser.name}` : `Diikuti oleh ${targetUser.name}`;

  const m = $("socialModal");
  m.hidden = false;
  m.innerHTML = `<div class="auth-card spacious">
    <button class="auth-x" id="smClose">✕</button>
    <div class="auth-brand" style="font-size:22px">${esc(title)}</div>
    <p class="auth-sub">${listUsers.length} pengguna</p>
    <div class="follow-modal-list">
      ${listUsers.length ? listUsers.map(u => {
        const isMe = me && me.username === u.username;
        const fol = me && isFollowing(me.username, u.username);
        const mut = me && isFriend(me.username, u.username);
        return `<div class="follow-row">
          ${renderAvatar(u, "sm", "cursor:pointer", `data-fl-prof="${esc(u.username)}"`)}
          <div class="follow-row-info" data-fl-prof="${esc(u.username)}">
            <strong>${esc(u.name)} ${mut ? `<span class="badge-friend" style="margin-left:4px">Teman</span>` : ""}</strong>
            <small>@${esc(u.username)}</small>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            ${mut ? `<button type="button" class="btn-sun" data-fl-dm="${esc(u.username)}" style="padding:6px 12px;font-size:12px">💬 Pesan</button>` : ""}
            ${!isMe ? `<button type="button" class="btn-follow ${fol?"following":""}" data-fl-act="${esc(u.username)}" style="width:auto;margin-top:0;padding:6px 14px;font-size:12px">${fol ? "Mengikuti" : "＋ Ikuti"}</button>` : ""}
          </div>
        </div>`;
      }).join("") : `<p class="empty" style="padding:24px 0;text-align:center">Belum ada pengguna di daftar ini.</p>`}
    </div>
  </div>`;

  $("smClose").onclick = () => closeSocialModal(false);
  m.querySelectorAll("[data-fl-prof]").forEach(el => {
    el.onclick = () => {
      const target = el.dataset.flProf;
      closeSocialModal(false);
      go({type:"profile", username: target});
    };
  });
  m.querySelectorAll("[data-fl-dm]").forEach(btn => {
    btn.onclick = () => {
      const target = btn.dataset.flDm;
      closeSocialModal(false);
      go({type:"messages", withUser: target});
    };
  });
  m.querySelectorAll("[data-fl-act]").forEach(btn => {
    btn.onclick = () => {
      toggleFollow(btn.dataset.flAct);
      openFollowListModal(uname, mode);
    };
  });
}

const DAY_MS = 86400000;
const getNotes = () => {
  const all = rd("sf_notes", {}), valid = {};
  for(const [u, n] of Object.entries(all)) if(n && Date.now()-n.ts < DAY_MS) valid[u] = n;
  return valid;
};
const getStories = () => rd("sf_stories", []).filter(s => Date.now()-s.ts < DAY_MS);
const getPosts = () => rd("sf_posts", []);

function closeSocialModal(pauseClipAudio = false){
  if(previewAudio){ previewAudio.pause(); previewAudio = null; }
  if(storyAutoTimer){ clearInterval(storyAutoTimer); storyAutoTimer = null; }
  if(noteClipTimer){ clearInterval(noteClipTimer); noteClipTimer = null; }
  if(pauseClipAudio){
    clipEndTime = null;
    audio.pause();
  }
  const m = $("socialModal"); m.hidden = true; m.innerHTML = "";
}

// Modal Buat / Edit Catatan Musik
function openNoteModal(){
  requireLogin("Masuk dulu untuk membuat catatan musik 24 jam.", () => {
    const m = $("socialModal"), myNote = getNotes()[me.username];
    let selectedTrackId = myNote && myNote.trackId != null ? String(myNote.trackId) : "";
    let startSec = myNote && myNote.startSec != null ? myNote.startSec : 0;
    let trackDur = 180;

    m.hidden = false;
    m.innerHTML = `<div class="auth-card spacious">
      <button class="auth-x" id="smClose">✕</button>
      <div class="auth-brand" style="font-size:24px">Catatan Musik</div>
      <p class="auth-sub">Bagikan status singkat & potongan lagu 30 detik (bertahan 24 jam).</p>
      <label>Pilih Lagu
        ${renderVisualSongPicker("noteSp", selectedTrackId, true)}
      </label>
      <div class="clip-box" id="clipBox" style="margin-bottom:0" ${selectedTrackId===""?"hidden":""}>
        <div class="clip-head">
          <span>Mulai di Menit / Detik:</span>
          <span id="clipRangeText">${fmt(startSec)} – ${fmt(startSec+30)} (30d)</span>
        </div>
        <input type="range" id="clipSlider" min="0" max="150" value="${startSec}">
        <button type="button" class="btn-ghost" id="btnPreviewClip" style="width:100%;padding:7px 12px;font-size:13px">▶ Dengar Pratinjau Bagian Ini</button>
      </div>
      <label>Catatan / Status Singkat
        <input id="noteInp" maxlength="100" placeholder="Tulis apa yang kamu pikirkan..." value="${myNote?esc(myNote.text):""}">
      </label>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px">
        <button class="go" id="saveNoteBtn">Bagikan Catatan</button>
        ${myNote ? `<button class="btn-ghost" id="delNoteBtn" style="width:100%;color:var(--coral)">Hapus Catatan</button>` : ""}
      </div>
    </div>`;

    const slider = $("clipSlider"), rangeTxt = $("clipRangeText"), clipBox = $("clipBox"), prevBtn = $("btnPreviewClip");

    const loadTrackDuration = (tid) => {
      if(previewAudio){ previewAudio.pause(); previewAudio = null; prevBtn.textContent = "▶ Dengar Pratinjau Bagian Ini"; }
      if(tid === ""){ clipBox.hidden = true; return; }
      clipBox.hidden = false;
      const t = TRACKS[Number(tid)];
      const temp = new Audio(t.file);
      temp.addEventListener("loadedmetadata", () => {
        trackDur = Math.max(30, Math.floor(temp.duration || 180));
        slider.max = Math.max(0, trackDur - 30);
        if(startSec > Number(slider.max)) startSec = 0;
        slider.value = startSec;
        rangeTxt.textContent = `${fmt(startSec)} – ${fmt(Math.min(trackDur, startSec+30))} (30d)`;
      }, {once:true});
    };

    const getPickedTrack = bindVisualSongPicker("noteSp", selectedTrackId, (newTid) => {
      selectedTrackId = newTid;
      startSec = 0;
      loadTrackDuration(newTid);
    });

    slider.oninput = () => {
      startSec = Number(slider.value);
      rangeTxt.textContent = `${fmt(startSec)} – ${fmt(Math.min(trackDur, startSec+30))} (30d)`;
      if(previewAudio && !previewAudio.paused) previewAudio.currentTime = startSec;
    };

    prevBtn.onclick = () => {
      const tid = getPickedTrack();
      if(tid === "") return;
      if(previewAudio && !previewAudio.paused){
        previewAudio.pause();
        prevBtn.textContent = "▶ Dengar Pratinjau Bagian Ini";
        return;
      }
      const t = TRACKS[Number(tid)];
      audio.pause();
      previewAudio = new Audio(t.file);
      previewAudio.currentTime = startSec;
      previewAudio.play().catch(()=>{});
      prevBtn.textContent = "⏸ Hentikan Pratinjau";
      previewAudio.ontimeupdate = () => {
        if(previewAudio && previewAudio.currentTime >= startSec + 30){
          previewAudio.pause();
          prevBtn.textContent = "▶ Dengar Pratinjau Bagian Ini";
        }
      };
    };

    if(selectedTrackId !== "") loadTrackDuration(selectedTrackId);

    $("smClose").onclick = () => closeSocialModal(false);
    $("saveNoteBtn").onclick = () => {
      const text = $("noteInp").value.trim(); if(!text) return $("noteInp").focus();
      const tid = getPickedTrack();
      const notes = getNotes();
      notes[me.username] = {
        text,
        trackId: tid !== "" ? Number(tid) : null,
        startSec: tid !== "" ? startSec : 0,
        ts: Date.now()
      };
      wr("sf_notes", notes); closeSocialModal(false); render();
    };
    if($("delNoteBtn")) $("delNoteBtn").onclick = () => {
      const notes = getNotes(); delete notes[me.username]; wr("sf_notes", notes); closeSocialModal(false); render();
    };
  });
}

// Modal Full View Saat Kartu Catatan Diklik
function openViewNoteModal(uname){
  const n = getNotes()[uname];
  if(!n) return;
  if(noteClipTimer){ clearInterval(noteClipTimer); noteClipTimer = null; }
  const allU = Auth.users();
  const u = allU[uname] || { name: uname, color: "#ffc233" };
  const t = n.trackId != null ? TRACKS[n.trackId] : null;
  const startSec = n.startSec || 0;
  const canDm = me && isFriend(me.username, uname);

  if(t) playClip(t, startSec, 30);

  const m = $("socialModal");
  m.hidden = false;
  m.innerHTML = `<div class="auth-card spacious note-view-card">
    <button class="auth-x" id="smClose" title="Tutup">✕</button>
    <div class="note-view-head" id="noteUserLink" style="cursor:pointer;padding-right:36px" title="Lihat profil ${esc(u.name)}">
      ${renderAvatar(u)}
      <div style="min-width:0;flex:1">
        <strong style="display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(u.name)}</strong>
        <div style="font-size:12px;color:var(--muted)">@${esc(uname)} · ${timeAgo(n.ts)}</div>
      </div>
    </div>

    <div class="note-quote-box">
      “${esc(n.text)}”
    </div>

    ${t ? `<div class="note-player-card">
      <div class="note-player-top">
        <div class="cover" style="background-image:${coverCss(t)}"></div>
        <div class="note-player-meta">
          <strong>${esc(t.title)}</strong>
          <small>
            <span id="noteClipStatus">${esc(t.artist)} · ${fmt(startSec)} – ${fmt(startSec+30)}</span>
          </small>
        </div>
        <button type="button" class="btn-ghost" id="replayNoteClip" style="padding:7px 14px;font-size:12px;flex:none">↻ Ulang</button>
      </div>
      <div class="note-clip-bar"><div class="note-clip-fill" id="noteClipFill"></div></div>
    </div>` : ""}

    ${canDm ? `<button type="button" class="btn-sun" id="btnReplyNoteDm" style="width:100%">💬 Balas Catatan via Pesan</button>` : ""}
    ${me && me.username === uname ? `<button type="button" class="btn-sun" id="btnEditMyNote" style="width:100%">✎ Edit Catatan Saya</button>` : ""}
  </div>`;

  if(t){
    const fill = $("noteClipFill"), statusTxt = $("noteClipStatus"), replayBtn = $("replayNoteClip");
    noteClipTimer = setInterval(() => {
      if(!audio.src || audio.paused){
        if(replayBtn) replayBtn.textContent = "▶ Putar";
        return;
      }
      if(replayBtn) replayBtn.textContent = "↻ Ulang";
      const elapsed = Math.max(0, audio.currentTime - startSec);
      const pct = Math.min(100, (elapsed / 30) * 100);
      if(fill) fill.style.width = pct + "%";
      if(statusTxt) statusTxt.textContent = `${esc(t.artist)} · ${Math.max(0, Math.ceil(30 - elapsed))}d tersisa`;
    }, 100);

    replayBtn.onclick = () => {
      if(fill) fill.style.width = "0%";
      playClip(t, startSec, 30);
    };
  }

  $("smClose").onclick = () => closeSocialModal(true);
  $("noteUserLink").onclick = () => { closeSocialModal(true); go({type:"profile", username:uname}); };
  if($("btnReplyNoteDm")) $("btnReplyNoteDm").onclick = () => { closeSocialModal(true); go({type:"messages", withUser:uname}); };
  if($("btnEditMyNote")) $("btnEditMyNote").onclick = () => { closeSocialModal(true); openNoteModal(); };
}

// Modal Buat Story
function openCreateStoryModal(){
  requireLogin("Masuk dulu untuk membuat Story foto atau video.", () => {
    const initialTid = current ? String(current.id) : "";
    let startSec = 0;
    let trackDur = 180;

    const m = $("socialModal"); m.hidden = false;
    m.innerHTML = `<div class="auth-card spacious">
      <button class="auth-x" id="smClose">✕</button>
      <div class="auth-brand" style="font-size:24px">Buat Story</div>
      <p class="auth-sub">Dengan lagu tampil 30 detik, tanpa lagu tampil 10 detik.</p>

      <div>
        <label style="margin-bottom:8px">1. Foto atau Video (opsional)</label>
        <label class="upload-zone" for="stFile">
          <strong style="color:var(--text);font-size:14px" id="stFileLabel">＋ Pilih Foto atau Video dari Perangkat</strong>
          <small style="color:var(--muted);font-size:12px">Mendukung JPG, PNG, WEBP, atau MP4</small>
        </label>
        <input type="file" id="stFile" accept="image/*,video/*" hidden>
        <div id="stPreviewBox"></div>
      </div>

      <label>2. Musik Latar (opsional — 30 detik)
        ${renderVisualSongPicker("storySp", initialTid, true)}
      </label>

      <div class="clip-box" id="stClipBox" style="margin-bottom:0" ${initialTid===""?"hidden":""}>
        <div class="clip-head">
          <span>Bagian Lagu (30 detik):</span>
          <span id="stClipRangeText">0:00 – 0:30</span>
        </div>
        <input type="range" id="stClipSlider" min="0" max="150" value="0">
        <button type="button" class="btn-ghost" id="btnStPreviewClip" style="width:100%;padding:7px 12px;font-size:13px">▶ Dengar Pratinjau Bagian Ini</button>
      </div>

      <label>3. Caption Story
        <input id="stText" maxlength="100" placeholder="Tulis caption singkat untuk story-mu...">
      </label>

      <button class="go" id="saveStBtn" style="margin-top:4px">Posting Story</button>
    </div>`;

    const stClipBox = $("stClipBox"), stSlider = $("stClipSlider"), stRangeTxt = $("stClipRangeText"), stPrevBtn = $("btnStPreviewClip");

    const loadStTrackDuration = (tid) => {
      if(previewAudio){ previewAudio.pause(); previewAudio = null; stPrevBtn.textContent = "▶ Dengar Pratinjau Bagian Ini"; }
      if(tid === ""){ stClipBox.hidden = true; return; }
      stClipBox.hidden = false;
      const t = TRACKS[Number(tid)];
      const temp = new Audio(t.file);
      temp.addEventListener("loadedmetadata", () => {
        trackDur = Math.max(30, Math.floor(temp.duration || 180));
        stSlider.max = Math.max(0, trackDur - 30);
        if(startSec > Number(stSlider.max)) startSec = 0;
        stSlider.value = startSec;
        stRangeTxt.textContent = `${fmt(startSec)} – ${fmt(Math.min(trackDur, startSec+30))}`;
      }, {once:true});
    };

    const getPickedTrack = bindVisualSongPicker("storySp", initialTid, (newTid) => {
      startSec = 0;
      loadStTrackDuration(newTid);
    });

    stSlider.oninput = () => {
      startSec = Number(stSlider.value);
      stRangeTxt.textContent = `${fmt(startSec)} – ${fmt(Math.min(trackDur, startSec+30))}`;
      if(previewAudio && !previewAudio.paused) previewAudio.currentTime = startSec;
    };

    stPrevBtn.onclick = () => {
      const tid = getPickedTrack();
      if(tid === "") return;
      if(previewAudio && !previewAudio.paused){
        previewAudio.pause();
        stPrevBtn.textContent = "▶ Dengar Pratinjau Bagian Ini";
        return;
      }
      const t = TRACKS[Number(tid)];
      audio.pause();
      previewAudio = new Audio(t.file);
      previewAudio.currentTime = startSec;
      previewAudio.play().catch(()=>{});
      stPrevBtn.textContent = "⏸ Hentikan Pratinjau";
      previewAudio.ontimeupdate = () => {
        if(previewAudio && previewAudio.currentTime >= startSec + 30){
          previewAudio.pause();
          stPrevBtn.textContent = "▶ Dengar Pratinjau Bagian Ini";
        }
      };
    };

    if(initialTid !== "") loadStTrackDuration(initialTid);

    const fileInp = $("stFile"), previewBox = $("stPreviewBox"), fileLabel = $("stFileLabel");
    fileInp.onchange = () => {
      const f = fileInp.files[0];
      if(!f){ previewBox.innerHTML = ""; fileLabel.textContent = "＋ Pilih Foto atau Video dari Perangkat"; return; }
      fileLabel.textContent = "✓ " + f.name;
      const url = URL.createObjectURL(f);
      previewBox.innerHTML = f.type.startsWith("video/")
        ? `<video class="upload-preview" src="${url}" muted autoplay loop playsinline></video>`
        : `<img class="upload-preview" src="${url}" alt="Pratinjau">`;
    };

    $("smClose").onclick = () => closeSocialModal(false);
    $("saveStBtn").onclick = async () => {
      const file = fileInp.files[0];
      const trackVal = getPickedTrack();
      const text = $("stText").value.trim();
      if(!file && trackVal === "" && !text) return alert("Pilih foto/video, lagu, atau tulis caption terlebih dahulu.");

      const id = Date.now().toString(36);
      let mediaId = null, mediaType = null;
      if(file){
        mediaId = "st_" + id;
        mediaType = file.type.startsWith("video/") ? "video" : "image";
        await MediaDB.save(mediaId, file);
      }
      const stories = getStories();
      stories.unshift({
        id,
        u: me.username,
        name: me.name,
        c: me.color,
        mediaId,
        mediaType,
        trackId: trackVal !== "" ? Number(trackVal) : null,
        startSec: trackVal !== "" ? startSec : 0,
        text,
        g: GRADS[stories.length % GRADS.length],
        ts: Date.now()
      });
      wr("sf_stories", stories); closeSocialModal(false); render();
    };
  });
}

// Viewer Multi-Story per Pengguna
async function openUserStoriesModal(username, startIndex = 0){
  const userStories = getStories()
    .filter(s => s.u === username)
    .sort((a, b) => a.ts - b.ts);

  if(!userStories.length){
    closeSocialModal(true);
    render();
    return;
  }

  const idx = Math.max(0, Math.min(startIndex, userStories.length - 1));
  const story = userStories[idx];

  if(storyAutoTimer){ clearInterval(storyAutoTimer); storyAutoTimer = null; }
  const allU = Auth.users();
  const u = allU[story.u] || { name: story.name, color: story.c };
  const t = story.trackId != null ? TRACKS[story.trackId] : null;
  const startSec = story.startSec || 0;
  const durationSec = t ? 30 : 10;

  if(t){
    playClip(t, startSec, 30);
  } else {
    clipEndTime = null;
    audio.pause();
  }

  const mediaUrl = story.mediaId ? await MediaDB.getUrl(story.mediaId) : null;
  const m = $("socialModal");
  m.hidden = false;
  m.innerHTML = `<div class="story-viewer" style="position:relative;background:linear-gradient(135deg,${story.g})">
    <div>
      <div class="story-segs">
        ${userStories.map((_, i) => `
          <div class="story-seg" data-seg-idx="${i}">
            <div class="story-seg-fill" id="storySeg_${i}" style="width:${i < idx ? "100%" : "0%"}"></div>
          </div>
        `).join("")}
      </div>
      <div class="story-viewer-head">
        ${renderAvatar(u, "sm")}
        <strong>${esc(u.name)}</strong>
        <small style="opacity:.8">${timeAgo(story.ts)} · ${idx + 1}/${userStories.length}</small>
        <button id="smClose" style="margin-left:auto;font-weight:700;padding:4px 8px">✕</button>
      </div>
    </div>

    ${idx > 0 ? `<button type="button" class="story-nav-btn prev" id="stPrevBtn" title="Story sebelumnya">‹</button>` : ""}
    ${idx < userStories.length - 1 ? `<button type="button" class="story-nav-btn next" id="stNextBtn" title="Story berikutnya">›</button>` : ""}

    <div class="story-viewer-body">
      ${mediaUrl ? (story.mediaType === "video"
        ? `<video class="story-media" id="storyVideoEl" src="${mediaUrl}" autoplay playsinline></video>`
        : `<img class="story-media" src="${mediaUrl}" alt="Story">`) : ""}
      ${!mediaUrl && t ? `<div class="cover" style="background-image:${coverCss(t)}"></div>` : ""}
      ${t ? `<div style="font-size:13px;font-weight:700;color:#2a1f00;margin-bottom:6px">♪ ${esc(t.title)} — ${esc(t.artist)} (${fmt(startSec)})</div>` : ""}
      ${story.text ? `<p style="font-size:16px;font-weight:700;color:#1b1300">${esc(story.text)}</p>` : ""}
    </div>

    ${me && me.username === story.u
      ? `<button id="delStBtn" style="background:rgba(0,0,0,.55);color:#fff;padding:8px;border-radius:999px;font-size:13px">Hapus Story Ini (${idx + 1}/${userStories.length})</button>`
      : `<div></div>`}
  </div>`;

  const vidEl = $("storyVideoEl");
  if(vidEl && t) vidEl.muted = true;

  const activeFill = $(`storySeg_${idx}`);
  const startedAt = Date.now();
  const totalMs = durationSec * 1000;

  storyAutoTimer = setInterval(() => {
    const elapsed = Date.now() - startedAt;
    const pct = Math.min(100, (elapsed / totalMs) * 100);
    if(activeFill) activeFill.style.width = pct + "%";
    if(elapsed >= totalMs){
      if(idx + 1 < userStories.length){
        openUserStoriesModal(username, idx + 1);
      } else {
        closeSocialModal(true);
      }
    }
  }, 50);

  $("smClose").onclick = () => closeSocialModal(true);
  if($("stPrevBtn")) $("stPrevBtn").onclick = () => openUserStoriesModal(username, idx - 1);
  if($("stNextBtn")) $("stNextBtn").onclick = () => openUserStoriesModal(username, idx + 1);
  m.querySelectorAll("[data-seg-idx]").forEach(seg => {
    seg.onclick = () => openUserStoriesModal(username, Number(seg.dataset.segIdx));
  });

  if($("delStBtn")) $("delStBtn").onclick = async () => {
    if(story.mediaId) await MediaDB.del(story.mediaId);
    const remaining = getStories().filter(s => s.id !== story.id);
    wr("sf_stories", remaining);
    render();
    const leftForUser = remaining.filter(s => s.u === username);
    if(leftForUser.length){
      openUserStoriesModal(username, Math.min(idx, leftForUser.length - 1));
    } else {
      closeSocialModal(true);
    }
  };
}

// Modal Edit Profil
function openEditProfileModal(){
  if(!me) return;
  const m = $("socialModal"); m.hidden = false;
  m.innerHTML = `<div class="auth-card spacious">
    <button class="auth-x" id="smClose">✕</button>
    <div class="auth-brand" style="font-size:24px">Edit Profil</div>
    <p class="auth-sub">@${esc(me.username)}</p>
    <label>Nama Tampilan<input id="epName" maxlength="30" value="${esc(me.name)}"></label>
    <label>Bio Singkat<textarea id="epBio" maxlength="120" rows="3" placeholder="Tulis bio musikmu...">${esc(me.bio || "")}</textarea></label>
    <button class="go" id="saveEpBtn">Simpan Perubahan</button>
    ${me.photo ? `<button type="button" class="btn-ghost" id="delPhotoBtn" style="width:100%;color:var(--coral)">Hapus Foto Profil</button>` : ""}
  </div>`;
  $("smClose").onclick = () => closeSocialModal(false);
  $("saveEpBtn").onclick = () => {
    const newName = $("epName").value.trim();
    if(newName.length < 2) return $("epName").focus();
    const u = Auth.users();
    u[me.username].name = newName;
    u[me.username].bio = $("epBio").value.trim();
    wr("sf_users", u);
    loadUser(); closeSocialModal(false); render();
  };
  if($("delPhotoBtn")) $("delPhotoBtn").onclick = () => {
    const u = Auth.users();
    delete u[me.username].photo;
    wr("sf_users", u);
    loadUser(); closeSocialModal(false); render();
  };
}

// ====== GRUP ======
const customGroups = () => rd("sf_groups", []);
const allGroups = () => [
  ...GENRES.map((g,i)=>({gk:"genre:"+g, name:g, genre:g, color:COLORS[i%COLORS.length], custom:false})),
  ...customGroups().map(x=>({gk:"g:"+x.id, id:x.id, name:x.name, custom:true, color:x.color, owner:x.owner, ownerName:x.ownerName, members:x.members}))];
const grp = gk => allGroups().find(g => g.gk===gk);
const isMem = g => !g.custom || g.members.includes(me.username);

// ====== TAMPILAN ======
const trackRow = t => `<li class="track ${current&&current.id===t.id?"on":""}" data-id="${t.id}">
  <div class="cover" style="background-image:${coverCss(t)}"></div>
  <div><div class="t-title">${esc(t.title)}</div><div class="t-artist">${esc(t.artist)}</div></div>
  <span class="t-genre">${esc(t.genre)}</span><span class="heart">${liked.has(t.key)?"♥":""}</span>
  <button class="addpl" data-add="${esc(t.key)}" title="Simpan ke playlist" aria-label="Simpan ke playlist">＋</button></li>`;
const trackList = list => list.length ? `<ol>${list.map(trackRow).join("")}</ol>` : `<p class="empty">Belum ada lagu di sini.</p>`;
const artistCard = a => `<button class="card artist" data-artist="${esc(a.name)}">
  <div class="cover" style="background-image:${a.photo?`url('${a.photo}'),`:""}${a.g}">${a.photo?"":esc(a.name[0])}</div>
  <strong>${esc(a.name)}</strong><small>${a.count} lagu</small></button>`;
const emptyLib = `<div class="empty big"><strong>Belum ada lagu.</strong><p>Tambahkan lagu lewat file <code>songs.js</code>. Cara mudah: buka <code>tambah-lagu.html</code>, isi formulir, lalu salin hasilnya.</p></div>`;

function status(u){
  if(!Auth.online(u.username)) return {on:false,text:"Offline"};
  const p = Auth.presence()[u.username], t = p && p.track!=null ? TRACKS[p.track] : null;
  return {on:true,text:t?"♪ "+t.title:"Online"};
}

const allUsersSorted = () => Object.values(Auth.users())
  .sort((a,b) => status(b).on-status(a).on || a.name.localeCompare(b.name));

const sortedUsers = () => allUsersSorted().filter(u => !me || u.username !== me.username);

function groupBar(g){
  const np = rd(npKey(g.gk), null), t = np && np.playing ? TRACKS[np.track] : null;
  let h = `<div class="gbar">`;
  if(!isMem(g)) h += `<button class="go-sm" id="joinBtn">Gabung grup</button><span class="np">Gabung dulu untuk dengar bareng dan ikut ngobrol.</span>`;
  else {
    h += `<label class="sync"><input type="checkbox" id="syncChk" ${synced?"checked":""}> Dengar bareng</label>`;
    if(t) h += `<span class="np">♪ ${esc(np.by)} memutar “${esc(t.title)}”</span>` +
      ((!current||current.id!==np.track||audio.paused) && synced ? `<button class="go-sm" id="joinNp">Ikut dengar</button>` : "");
    else h += `<span class="np">Belum ada yang memutar lagu. Putar satu, anggota lain akan ikut mendengar.</span>`;
  }
  if(g.custom && g.owner===me.username) h += `<button class="del" id="delGroup">Hapus grup</button>`;
  return h + `</div>`;
}

// ====== TAMPILAN DIRECT MESSAGE (DM ANTAR TEMAN MUTUAL) ======
function renderMessagesView(selectedUser){
  const friends = getMyFriends();
  setHead("Pesan Teman", "Mengobrol dan berbagi lagu dengan teman yang saling follow (mutual).");

  if(!friends.length){
    return `<div class="empty big">
      <strong>Belum ada teman mutual untuk dikirimi pesan.</strong>
      <p>Ikuti pengguna lain di menu <b>Teman</b> dan tunggu sampai mereka mengikuti balik (follback) agar kalian bisa saling berkirim pesan!</p>
      <button class="go-sm" id="goFindFriends" style="margin-top:12px">Cari Teman Sekarang</button>
    </div>`;
  }

  const activeFriend = (selectedUser && friends.find(f => f.username === selectedUser)) || friends[0];
  view.withUser = activeFriend.username;
  const msgs = getDmMessages(me.username, activeFriend.username);
  const st = status(activeFriend);

  return `<div class="dm-layout">
    <div class="dm-sidebar">
      <div class="dm-sidebar-head">Teman Mutual (${friends.length})</div>
      <div class="dm-list">
        ${friends.map(f => {
          const hist = getDmMessages(me.username, f.username);
          const last = hist[hist.length - 1];
          const preview = last ? (last.text || "♪ Mengirim lagu") : "Mulai obrolan baru...";
          const isOn = f.username === activeFriend.username;
          return `<button type="button" class="dm-item ${isOn?"on":""}" data-dm-pick="${esc(f.username)}">
            ${renderAvatar(f, "sm")}
            <div class="dm-item-info">
              <strong>${esc(f.name)}</strong>
              <small>${esc(preview)}</small>
            </div>
          </button>`;
        }).join("")}
      </div>
    </div>

    <div class="dm-main">
      <div class="dm-head">
        ${renderAvatar(activeFriend, "sm", "cursor:pointer", `data-profile="${esc(activeFriend.username)}"`)}
        <div style="flex:1;min-width:0;cursor:pointer" data-profile="${esc(activeFriend.username)}">
          <strong style="display:block;font-size:15px">${esc(activeFriend.name)}</strong>
          <small style="color:${st.on?"var(--teal)":"var(--muted)"};font-size:12px">${esc(st.text)}</small>
        </div>
        <button type="button" class="btn-ghost" data-profile="${esc(activeFriend.username)}" style="padding:6px 12px;font-size:12px">Profil</button>
      </div>

      <div class="dm-msgs" id="dmMsgsBox">
        ${msgs.length ? msgs.map(m => {
          const isMine = m.u === me.username;
          const tr = m.trackId != null ? TRACKS[m.trackId] : null;
          const timeStr = new Date(m.t).toLocaleTimeString("id-ID", {hour:"2-digit", minute:"2-digit"});
          return `<div class="dm-bubble-row ${isMine?"me":"them"}">
            <div class="dm-bubble">
              ${m.text ? `<div>${esc(m.text)}</div>` : ""}
              ${tr ? `<div class="chat-track-card" data-id="${tr.id}">
                <div class="cover" style="background-image:${coverCss(tr)}"></div>
                <div style="min-width:0;flex:1">
                  <strong style="display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(tr.title)}</strong>
                  <small style="color:var(--muted);font-size:11px">${esc(tr.artist)}</small>
                </div>
                <span style="color:var(--sun);font-size:12px;font-weight:700">▶</span>
              </div>` : ""}
            </div>
            <span class="dm-time">${timeStr}</span>
          </div>`;
        }).join("") : `<p class="empty" style="margin:auto;text-align:center">Belum ada pesan dengan ${esc(activeFriend.name)}.<br>Sapa atau kirim lagu favoritmu!</p>`}
      </div>

      <div class="dm-input-bar">
        ${current ? `<button type="button" class="btn-ghost" id="btnDmShareSong" title="Kirim lagu yang sedang diputar" style="padding:8px 12px;font-size:12px;flex:none">♪ Kirim Lagu</button>` : ""}
        <input id="dmInp" maxlength="500" placeholder="Tulis pesan ke ${esc(activeFriend.name)}...">
        <button type="button" class="go-sm" id="btnDmSend">Kirim</button>
      </div>
    </div>
  </div>`;
}

function renderStoriesAndNotes(){
  const stories = getStories(), notes = getNotes(), allU = Auth.users();

  const groupedStories = [];
  const seenUsers = new Set();
  for(const s of stories){
    if(!seenUsers.has(s.u)){
      seenUsers.add(s.u);
      const count = stories.filter(x => x.u === s.u).length;
      groupedStories.push({ ...s, count });
    }
  }

  let h = `<div class="stories-row">
    <button class="story-item" id="btnAddStory"><div class="story-ring add"><span style="font-size:24px;color:var(--sun)">＋</span></div><small>Buat Story</small></button>
    ${groupedStories.map(s => {
      const u = allU[s.u] || { name: s.name, color: s.c };
      return `<button class="story-item" data-story-user="${esc(s.u)}" title="${s.count} story aktif">
        <div class="story-ring">${renderAvatar(u)}</div>
        <small>${esc(u.name)}</small>
      </button>`;
    }).join("")}
  </div>`;

  const noteEntries = Object.entries(notes);
  h += `<div class="notes-row">
    <div class="note-card add-note" id="btnAddNote"><strong>＋ Catatan</strong><small>Klip 30d & status</small></div>
    ${noteEntries.map(([uname, n]) => {
      const u = allU[uname] || { name: uname, color: "#ffc233" };
      const t = n.trackId!=null ? TRACKS[n.trackId] : null;
      const startSec = n.startSec || 0;
      return `<div class="note-card" data-view-note="${esc(uname)}" title="Klik untuk melihat catatan penuh">
        ${t ? `<div class="note-song-marquee"><span>♪ ${esc(t.title)} — ${esc(t.artist)} (${fmt(startSec)})</span></div>` : `<div class="note-song-marquee" style="color:var(--muted)"><span>Catatan 24 jam</span></div>`}
        <div class="note-bubble">“${esc(n.text)}”</div>
        <div class="note-user">${renderAvatar(u)}<span>${esc(u.name)} · ${timeAgo(n.ts)}</span></div>
      </div>`;
    }).join("")}
  </div>`;
  return h;
}

function renderPostCard(p, allU){
  const u = allU[p.u] || { name: p.name, color: p.c || "#ffc233" };
  const t = p.trackId!=null ? TRACKS[p.trackId] : null;
  const isLiked = me && (p.likes || []).includes(me.username);
  const friendBadge = me && isFriend(me.username, p.u) ? `<span class="badge-friend">Teman</span>` : "";
  return `<article class="post-card">
    <div class="post-head">
      ${renderAvatar(u, "sm", "cursor:pointer", `data-profile="${esc(p.u)}"`)}
      <div style="cursor:pointer" data-profile="${esc(p.u)}"><strong>${esc(u.name)}</strong> ${friendBadge}<div style="font-size:12px;color:var(--muted)">@${esc(p.u)}</div></div>
      <time>${timeAgo(p.ts)}</time>
    </div>
    <div class="post-text">${esc(p.text)}</div>
    ${t ? `<div class="post-track" data-id="${t.id}">
      <div class="cover" style="background-image:${coverCss(t)}"></div>
      <div><strong>${esc(t.title)}</strong><div style="font-size:12px;color:var(--muted)">${esc(t.artist)}</div></div>
      <span style="margin-left:auto;color:var(--sun);font-size:12px">▶ Putar</span>
    </div>` : ""}
    <div class="post-actions">
      <button class="${isLiked?"liked":""}" data-like-post="${esc(p.id)}">♥ ${(p.likes||[]).length} Suka</button>
      <span>💬 ${(p.comments||[]).length} Komentar</span>
      ${me && me.username===p.u ? `<button class="del" data-del-post="${esc(p.id)}">Hapus</button>` : ""}
    </div>
    <div class="post-comments">
      ${(p.comments||[]).map(c => `<div><b>${esc(c.name)}:</b> ${esc(c.text)}</div>`).join("")}
      <form class="comment-form" data-cform="${esc(p.id)}">
        <input maxlength="200" placeholder="Tulis komentar...">
        <button>Kirim</button>
      </form>
    </div>
  </article>`;
}

function render(){
  const g = view.type==="group" ? grp(view.gk) : null;
  if(view.type==="group" && !g) return go({type:"home"});
  $("app").classList.toggle("in-group", !!g);
  document.querySelectorAll(".nav").forEach(b=>b.classList.remove("on"));
  $("navHome").classList.toggle("on", view.type==="home");
  $("navFeed").classList.toggle("on", view.type==="feed");
  $("navMessages").classList.toggle("on", view.type==="messages");
  $("navLiked").classList.toggle("on", view.type==="liked");
  $("navUsers").classList.toggle("on", view.type==="users");
  document.querySelectorAll(".chan").forEach(b=>b.classList.remove("on"));
  if(g) document.querySelector(`[data-gk="${g.gk}"]`)?.classList.add("on");
  if(view.type==="pl") document.querySelector(`[data-pl="${view.id}"]`)?.classList.add("on");

  const c = $("content");
  if(!TRACKS.length && !["users","feed","profile","messages"].includes(view.type)){
    setHead("Beranda","Musikmu, satu tempat."); c.innerHTML = emptyLib; return;
  }

  if(view.type==="search"){
    const q = query.toLowerCase();
    const list = TRACKS.filter(t => t.title.toLowerCase().includes(q)||t.artist.toLowerCase().includes(q)||t.genre.toLowerCase().includes(q));
    queue = list; setHead(`Hasil "${query}"`, `${list.length} lagu ditemukan`);
    c.innerHTML = trackList(list);
  } else if(view.type==="home"){
    queue = TRACKS;
    setHead("Beranda", me ? `Halo, ${me.name}!` : "Dengarkan musik atau masuk untuk ikut ngobrol.");

    const trendingTracks = TRACKS.filter(isTrendingTrack);
    const displayTrending = trendingTracks.length ? trendingTracks : TRACKS;

    const featuredArtists = ARTISTS.filter(a => a.hasPhoto);
    const displayArtists = featuredArtists.length ? featuredArtists : ARTISTS;

    c.innerHTML = renderStoriesAndNotes() +
      `<div class="sp-sec-head">
        <h2>Trending songs</h2>
        <button type="button" class="sp-show-all" id="showAllSongs">Show all</button>
      </div>
      <div class="sp-carousel-wrap">
        <button type="button" class="sp-scroll-btn prev" data-scroll-target="trendingCarousel" data-dir="-1" title="Geser kiri" hidden>‹</button>
        <div class="sp-carousel" id="trendingCarousel">
          ${displayTrending.map(t => `
            <div class="sp-song-card ${current && current.id === t.id ? "on" : ""}" data-id="${t.id}">
              <div class="sp-song-cover" style="background-image:${coverCss(t)}">
                <div class="sp-play-fab">${current && current.id === t.id && !audio.paused ? "⏸" : "▶"}</div>
              </div>
              <div class="sp-song-title">${esc(t.title)}</div>
              <div class="sp-song-artist">${esc(t.artist)}</div>
            </div>
          `).join("")}
        </div>
        <button type="button" class="sp-scroll-btn next" data-scroll-target="trendingCarousel" data-dir="1" title="Geser kanan">›</button>
      </div>

      <div class="sp-sec-head">
        <h2>Popular artists</h2>
        <button type="button" class="sp-show-all" id="showAllArtists">Show all</button>
      </div>
      <div class="sp-carousel-wrap">
        <button type="button" class="sp-scroll-btn prev" data-scroll-target="artistsCarousel" data-dir="-1" title="Geser kiri" hidden>‹</button>
        <div class="sp-carousel" id="artistsCarousel">
          ${displayArtists.map(a => `
            <div class="sp-artist-card" data-artist="${esc(a.name)}">
              <div class="sp-artist-pic" style="background-image:${a.photo ? `url('${a.photo}'),` : ""}${a.g}">${a.photo ? "" : esc(a.name[0])}</div>
              <div class="sp-artist-name">${esc(a.name)}</div>
              <div class="sp-artist-sub">Artis</div>
            </div>
          `).join("")}
        </div>
        <button type="button" class="sp-scroll-btn next" data-scroll-target="artistsCarousel" data-dir="1" title="Geser kanan">›</button>
      </div>

      <div class="sp-sec-head"><h2>Ruang genre</h2></div>
      <div class="row">${GENRES.map(gn => {
        const cnt = TRACKS.filter(t => t.genre === gn).length;
        return `<button class="card" data-gk="genre:${esc(gn)}"><div class="cover" style="background:${grad(gn)}">#</div><strong>${esc(gn)}</strong><small>${cnt} lagu</small></button>`;
      }).join("")}</div>`;
  } else if(view.type==="feed"){
    const posts = getPosts(), allU = Auth.users();
    setHead("Linimasa", "Story 24 jam, catatan lagu, & postingan komunitas.");
    c.innerHTML = `<div class="feed-wrap">
      ${renderStoriesAndNotes()}
      <div class="post-box">
        <textarea id="postText" maxlength="400" placeholder="Bagikan cerita atau rekomendasi lagumu hari ini..."></textarea>
        <div style="margin-top:8px">
          ${renderVisualSongPicker("feedSp", feedSelectedTrack, true)}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:10px">
          <button class="go-sm" id="btnSubmitPost">Posting</button>
        </div>
      </div>
      ${posts.length ? posts.map(p => renderPostCard(p, allU)).join("") : `<p class="empty">Belum ada postingan. Jadilah yang pertama berbagi!</p>`}
    </div>`;
  } else if(view.type==="messages"){
    c.innerHTML = renderMessagesView(view.withUser);
  } else if(view.type==="liked"){
    const list = TRACKS.filter(t => liked.has(t.key)); queue = list;
    setHead("Lagu Disukai", `${list.length} lagu`); c.innerHTML = trackList(list);
  } else if(view.type==="users"){
    const allOtherUsers = sortedUsers();
    const list = allOtherUsers.filter(u => {
      if(userTab==="online") return status(u).on;
      if(userTab==="friends") return me && isFriend(me.username, u.username);
      if(userTab==="following") return me && isFollowing(me.username, u.username);
      return true;
    });
    const onlineCnt = allOtherUsers.filter(u => status(u).on).length;
    setHead("Teman & Pengguna", `${allOtherUsers.length} pengguna lain · ${onlineCnt} online`);
    c.innerHTML = `<div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">
      <button class="${userTab==="all"?"go-sm":"btn-ghost"}" data-utab="all">Semua (${allOtherUsers.length})</button>
      <button class="${userTab==="online"?"go-sm":"btn-ghost"}" data-utab="online">Online (${onlineCnt})</button>
      <button class="${userTab==="friends"?"go-sm":"btn-ghost"}" data-utab="friends">Teman Mutual</button>
      <button class="${userTab==="following"?"go-sm":"btn-ghost"}" data-utab="following">Mengikuti</button>
    </div>` +
    (list.length ? `<div class="people">${list.map(u => {
      const s = status(u);
      const fol = me && isFollowing(me.username, u.username);
      const mut = me && isFriend(me.username, u.username);
      return `<div class="person">
        ${renderAvatar(u, "big " + (s.on?"":"off"), "cursor:pointer", `data-profile="${esc(u.username)}"`)}
        <strong style="cursor:pointer" data-profile="${esc(u.username)}">${esc(u.name)}</strong>
        <small>@${esc(u.username)}</small>
        ${mut ? `<span class="badge-friend">✓ Teman</span>` : ""}
        <div class="follow-stats"><span><b>${followerCount(u.username)}</b> pengikut</span><span><b>${followingCount(u.username)}</b> mengikuti</span></div>
        <span class="stat ${s.on?"on":""}">${esc(s.text)}</span>
        <div style="display:flex;gap:6px;width:100%;margin-top:6px">
          <button class="btn-follow ${fol?"following":""}" data-follow="${esc(u.username)}" style="margin-top:0">${fol ? "Mengikuti" : "＋ Ikuti"}</button>
          ${mut ? `<button class="btn-ghost" data-dm-open="${esc(u.username)}" title="Kirim pesan" style="padding:7px 12px;font-size:12.5px">💬</button>` : ""}
        </div>
      </div>`;
    }).join("")}</div>` : `<p class="empty">Tidak ada pengguna pada kategori ini.</p>`);
  } else if(view.type==="profile"){
    const u = Auth.users()[view.username]; if(!u) return go({type:"users"});
    const isMe = me && me.username === u.username;
    const fol = me && isFollowing(me.username, u.username);
    const mut = me && isFriend(me.username, u.username);
    const userPosts = getPosts().filter(p => p.u === u.username);
    const allU = Auth.users();
    setHead(u.name, `@${u.username}`);
    c.innerHTML = `<div class="profile-card">
      <div class="profile-avatar-wrap">
        ${renderAvatar(u, "big", "width:86px;height:86px;font-size:34px;margin:0")}
        ${isMe ? `<button type="button" class="avatar-pen-btn" id="btnPickAvatar" title="Ubah foto profil">✎</button><input type="file" id="avatarFileInp" accept="image/*" hidden>` : ""}
      </div>
      <div class="profile-meta">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h2 style="font:800 24px 'Bricolage Grotesque',sans-serif">${esc(u.name)}</h2>
          ${mut ? `<span class="badge-friend">✓ Teman Mutual</span>` : ""}
        </div>
        <small style="color:var(--muted)">@${esc(u.username)} · ${esc(status(u).text)}</small>
        <p class="profile-bio">${u.bio ? esc(u.bio) : `<span style="color:var(--muted)">Belum ada bio.</span>`}</p>
        <div class="profile-counts">
          <span class="count-link" data-open-fl="followers" data-fl-user="${esc(u.username)}"><b>${followerCount(u.username)}</b> Pengikut</span>
          <span class="count-link" data-open-fl="following" data-fl-user="${esc(u.username)}"><b>${followingCount(u.username)}</b> Mengikuti</span>
          <span><b>${userPosts.length}</b> Postingan</span>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${isMe
          ? `<button class="btn-ghost" id="btnEditProfile">✎ Edit Profil</button>`
          : `<button class="btn-follow ${fol?"following":""}" data-follow="${esc(u.username)}" style="width:auto;padding:9px 20px">${fol ? "Mengikuti" : "＋ Ikuti"}</button>
             ${mut ? `<button class="btn-sun" data-dm-open="${esc(u.username)}">💬 Kirim Pesan</button>` : ""}`}
      </div>
    </div>
    <h2 class="sec-h">Postingan ${esc(u.name)}</h2>
    <div class="feed-wrap">${userPosts.length ? userPosts.map(p => renderPostCard(p, allU)).join("") : `<p class="empty">Belum ada postingan.</p>`}</div>`;
  } else if(view.type==="artist"){
    const list = TRACKS.filter(t => t.artist===view.name); queue = list;
    const a = ARTISTS.find(x => x.name===view.name) || {g:grad(view.name),photo:""};
    setHead(view.name, `${list.length} lagu`);
    c.innerHTML = `<div class="hero"><div class="cover" style="background-image:${a.photo?`url('${a.photo}'),`:""}${a.g}">${a.photo?"":esc(view.name[0])}</div></div>` + trackList(list);
  } else if(view.type==="pl"){
    const pl = playlists().find(p => p.id===view.id); if(!pl) return go({type:"home"});
    const list = pl.songs.map(k => byKey[k]).filter(Boolean); queue = list;
    setHead(pl.name, `${list.length} lagu`); c.innerHTML = trackList(list);
  } else if(g){
    const list = g.custom ? TRACKS : TRACKS.filter(t => t.genre===g.genre); queue = list;
    setHead((g.custom?"":"")+g.name, g.custom ? `Dibuat oleh ${g.ownerName} · ${g.members.length} anggota` : `Grup genre · ${list.length} lagu`);
    c.innerHTML = groupBar(g) + trackList(list);
    renderRightRail(g);
  }

  // Bind Event Handler Konten
  c.querySelectorAll("[data-id]").forEach(el => el.onclick = e => { if(!e.target.closest(".addpl")) play(TRACKS[+el.dataset.id], true); });
  c.querySelectorAll("[data-add]").forEach(b => b.onclick = e => { e.stopPropagation(); openPlMenu(b, b.dataset.add); });
  c.querySelectorAll("[data-artist]").forEach(b => b.onclick = () => go({type:"artist", name:b.dataset.artist}));
  c.querySelectorAll("[data-gk]").forEach(b => b.onclick = () => go({type:"group", gk:b.dataset.gk}));
  c.querySelectorAll("[data-follow]").forEach(b => b.onclick = () => toggleFollow(b.dataset.follow));
  c.querySelectorAll("[data-profile]").forEach(el => el.onclick = () => go({type:"profile", username:el.dataset.profile}));
  c.querySelectorAll("[data-utab]").forEach(b => b.onclick = () => { userTab = b.dataset.utab; render(); });
  c.querySelectorAll("[data-open-fl]").forEach(el => el.onclick = () => openFollowListModal(el.dataset.flUser, el.dataset.openFl));

  c.querySelectorAll(".sp-carousel-wrap").forEach(wrap => {
    const rail = wrap.querySelector(".sp-carousel");
    const prevBtn = wrap.querySelector(".sp-scroll-btn.prev");
    const nextBtn = wrap.querySelector(".sp-scroll-btn.next");
    if(!rail) return;

    const updateArrows = () => {
      const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
      if(prevBtn) prevBtn.hidden = rail.scrollLeft <= 2;
      if(nextBtn) nextBtn.hidden = maxScroll <= 2 || rail.scrollLeft >= maxScroll - 2;
    };

    wrap.querySelectorAll("[data-scroll-target]").forEach(btn => {
      btn.onclick = () => {
        const dir = Number(btn.dataset.dir || 1);
        rail.scrollBy({ left: dir * 420, behavior: "smooth" });
      };
    });

    rail.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows, { passive: true });
    requestAnimationFrame(updateArrows);
  });

  if($("showAllSongs")) $("showAllSongs").onclick = () => {
    const rail = $("trendingCarousel");
    const sortedTracks = TRACKS
      .filter(isTrendingTrack)
      .sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }));
    rail.innerHTML = sortedTracks.map(t => `
      <div class="sp-song-card ${current && current.id === t.id ? "on" : ""}" data-id="${t.id}">
        <div class="sp-song-cover" style="background-image:${coverCss(t)}">
          <div class="sp-play-fab">${current && current.id === t.id && !audio.paused ? "⏸" : "▶"}</div>
        </div>
        <div class="sp-song-title">${esc(t.title)}</div>
        <div class="sp-song-artist">${esc(t.artist)}</div>
      </div>
    `).join("");
    rail.classList.add("sp-grid-expanded");
    rail.querySelectorAll("[data-id]").forEach(el => el.onclick = e => {
      if(!e.target.closest(".addpl")) play(TRACKS[+el.dataset.id], true);
    });
    rail.parentElement.querySelectorAll(".sp-scroll-btn").forEach(b => b.hidden = true);
    $("showAllSongs").style.display = "none";
  };

  if($("showAllArtists")) $("showAllArtists").onclick = () => {
    const rail = $("artistsCarousel");
    const sortedAllArtists = [...ARTISTS].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
    rail.innerHTML = sortedAllArtists.map(a => `
      <div class="sp-artist-card" data-artist="${esc(a.name)}">
        <div class="sp-artist-pic" style="background-image:${a.photo ? `url('${a.photo}'),` : ""}${a.g}">${a.photo ? "" : esc(a.name[0])}</div>
        <div class="sp-artist-name">${esc(a.name)}</div>
        <div class="sp-artist-sub">Artis</div>
      </div>
    `).join("");
    rail.classList.add("sp-grid-expanded");
    rail.querySelectorAll("[data-artist]").forEach(b => b.onclick = () => go({type:"artist", name:b.dataset.artist}));
    rail.parentElement.querySelectorAll(".sp-scroll-btn").forEach(b => b.hidden = true);
    $("showAllArtists").style.display = "none";
  };
if($("btnManagePrem")) $("btnManagePrem").onclick = () => openPremiumUpgradeModal();
  // DM Events
  c.querySelectorAll("[data-dm-open]").forEach(b => b.onclick = () => go({type:"messages", withUser:b.dataset.dmOpen}));
  c.querySelectorAll("[data-dm-pick]").forEach(b => b.onclick = () => go({type:"messages", withUser:b.dataset.dmPick}));
  if($("goFindFriends")) $("goFindFriends").onclick = () => go({type:"users"});
  if($("btnDmSend")){
    const sendDmAction = () => {
      const inp = $("dmInp");
      const val = inp.value.trim();
      if(!val || !view.withUser) return;
      sendDmMessage(view.withUser, val, null);
      inp.value = "";
      render();
    };
    $("btnDmSend").onclick = sendDmAction;
    $("dmInp").onkeydown = e => { if(e.key === "Enter") sendDmAction(); };
  }
  if($("btnDmShareSong")){
    $("btnDmShareSong").onclick = () => {
      if(!current || !view.withUser) return;
      sendDmMessage(view.withUser, `Dengerin lagu ini yuk: ${current.title}`, current.id);
      render();
    };
  }
  const dmBox = $("dmMsgsBox");
  if(dmBox) dmBox.scrollTop = dmBox.scrollHeight;

  if($("btnPickAvatar")){
    $("btnPickAvatar").onclick = () => $("avatarFileInp").click();
    $("avatarFileInp").onchange = () => {
      const f = $("avatarFileInp").files[0];
      if(f) openAvatarCropModal(f);
    };
  }
  if($("btnEditProfile")) $("btnEditProfile").onclick = openEditProfileModal;
  if($("btnAddNote")) $("btnAddNote").onclick = openNoteModal;
  if($("btnAddStory")) $("btnAddStory").onclick = openCreateStoryModal;
  c.querySelectorAll("[data-view-note]").forEach(el => el.onclick = () => openViewNoteModal(el.dataset.viewNote));
  c.querySelectorAll("[data-story-user]").forEach(b => {
    b.onclick = () => openUserStoriesModal(b.dataset.storyUser, 0);
  });

  if($("feedSpWrap")){
    bindVisualSongPicker("feedSp", feedSelectedTrack, (val) => { feedSelectedTrack = val; });
  }
  if($("btnSubmitPost")) $("btnSubmitPost").onclick = () => {
    requireLogin("Masuk dulu untuk membuat postingan.", () => {
      const text = $("postText").value.trim();
      if(!text && feedSelectedTrack === "") return $("postText").focus();
      const posts = getPosts();
      posts.unshift({
        id: Date.now().toString(36),
        u: me.username,
        name: me.name,
        c: me.color,
        text,
        trackId: feedSelectedTrack !== "" ? Number(feedSelectedTrack) : null,
        likes: [],
        comments: [],
        ts: Date.now()
      });
      feedSelectedTrack = "";
      wr("sf_posts", posts); render();
    });
  };
  c.querySelectorAll("[data-like-post]").forEach(b => b.onclick = () => {
    requireLogin("Masuk dulu untuk menyukai postingan.", () => {
      const posts = getPosts(), p = posts.find(x => x.id===b.dataset.likePost); if(!p) return;
      p.likes = p.likes || [];
      p.likes = p.likes.includes(me.username) ? p.likes.filter(u=>u!==me.username) : [...p.likes, me.username];
      wr("sf_posts", posts); render();
    });
  });
  c.querySelectorAll("[data-del-post]").forEach(b => b.onclick = () => {
    wr("sf_posts", getPosts().filter(x => x.id!==b.dataset.delPost)); render();
  });
  c.querySelectorAll("[data-cform]").forEach(f => f.onsubmit = e => {
    e.preventDefault();
    requireLogin("Masuk dulu untuk berkomentar.", () => {
      const inp = f.querySelector("input"), text = inp.value.trim(); if(!text) return;
      const posts = getPosts(), p = posts.find(x => x.id===f.dataset.cform); if(!p) return;
      p.comments = [...(p.comments||[]), {u:me.username, name:me.name, text, ts:Date.now()}];
      wr("sf_posts", posts); render();
    });
  });

  if($("joinBtn")) $("joinBtn").onclick = () => joinGroup(g.id);
  if($("syncChk")) $("syncChk").onchange = e => { synced = e.target.checked; if(synced) pullGroup(g); };
  if($("joinNp")) $("joinNp").onclick = () => pullGroup(g, true);
  if($("delGroup")) $("delGroup").onclick = () => deleteGroup(g.id);
}

function setHead(t, s){ $("title").textContent = t; $("subtitle").textContent = s; }

function renderRightRail(g){
  const list = g.custom ? g.members.map(u=>Auth.users()[u]).filter(Boolean) : allUsersSorted();
  const allU = Auth.users();
  $("members").innerHTML = list.map(u => { const s = status(u);
    return `<li style="cursor:pointer" data-rm-prof="${esc(u.username)}">
      ${renderAvatar(u, "sm " + (s.on?"":"off"))}
      <div><b>${esc(u.name)}</b><small>${esc(s.text)}</small></div>
    </li>`; }).join("");
  $("members").querySelectorAll("[data-rm-prof]").forEach(el => {
    el.onclick = () => go({type:"profile", username: el.dataset.rmProf});
  });

  const msgs = rd(chatKey(g.gk), []), box = $("chat"), atBottom = box.scrollHeight-box.scrollTop-box.clientHeight < 60;
  box.innerHTML = msgs.length ? msgs.map(m => {
    const sender = allU[m.u] || { name: m.name, color: m.c };
    const tr = m.trackId != null ? TRACKS[m.trackId] : null;
    return `<div class="m">
      ${renderAvatar(sender, "sm", "cursor:pointer", `data-chat-prof="${esc(m.u)}"`)}
      <div style="flex:1;min-width:0">
        <div><b style="cursor:pointer" data-chat-prof="${esc(m.u)}">${esc(sender.name)}</b> <time>${new Date(m.t).toTimeString().slice(0,5)}</time></div>
        ${m.text ? `<p>${esc(m.text)}</p>` : ""}
        ${tr ? `<div class="chat-track-card" data-chat-track="${tr.id}">
          <div class="cover" style="background-image:${coverCss(tr)}"></div>
          <div style="min-width:0;flex:1">
            <strong style="display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(tr.title)}</strong>
            <small style="color:var(--muted);font-size:11px">${esc(tr.artist)}</small>
          </div>
          <span style="color:var(--sun);font-size:12px;font-weight:700">▶</span>
        </div>` : ""}
      </div>
    </div>`;
  }).join("") : `<p class="empty">Belum ada pesan. Sapa temanmu!</p>`;

  box.querySelectorAll("[data-chat-prof]").forEach(el => {
    el.onclick = () => go({type:"profile", username: el.dataset.chatProf});
  });
  box.querySelectorAll("[data-chat-track]").forEach(el => {
    el.onclick = () => play(TRACKS[Number(el.dataset.chatTrack)], true);
  });

  if(atBottom) box.scrollTop = box.scrollHeight;
  $("msg").disabled = $("send").disabled = !isMem(g);
  if($("shareGroupSong")) $("shareGroupSong").disabled = !isMem(g) || !current;
  $("msg").placeholder = isMem(g) ? "Kirim pesan ke grup..." : "Gabung grup untuk ikut ngobrol";
}

function go(next){
  if(["liked","users","messages"].includes(next.type) && !me) return requireLogin("Masuk dulu untuk membuka halaman ini.", ()=>go(next));
  view = next; render();
}

// ====== PEMUTAR ======
function executePlayNow(t, broadcast){
  if(!t) return;
  initAudioMixer();
  if(audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(()=>{});
  applySoundSettingsToNodes();
  clipEndTime = null;
  current = t;
  audio.src = t.file;
  audio.play().catch(()=>{});
  updatePlayerUi(t);
  if(broadcast && view.type==="group" && isMem(grp(view.gk)))
    wr(npKey(view.gk), {track:t.id, pos:0, at:Date.now(), playing:true, by:me.name});
}

function play(t, broadcast){
  if(!t || adInProgress) return;

  if(!hasPremium()){
    const key = getPlayCounterKey();
    const nextCount = Number(rd(key, 0)) + 1;
    wr(key, nextCount);
    if(nextCount % 5 === 0){
      pendingPlayArgs = [t, broadcast];
      openAdBreakModal(() => {
        const args = pendingPlayArgs;
        pendingPlayArgs = null;
        if(args) executePlayNow(args[0], args[1]);
      });
      return;
    }
  }

  executePlayNow(t, broadcast);
}

function ensureSoundMixerButton(){
  if($("btnSoundMixer")) return;
  const likeBtn = $("likeBtn");
  if(!likeBtn || !likeBtn.parentElement) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "btnSoundMixer";
  btn.className = "btn-ghost";
  btn.style.cssText = "padding:6px 10px;font-size:12px;margin-right:4px";
  btn.title = "Atur Sound (Vokal, Drum, Bass, Treble)";
  btn.textContent = hasPremium() ? "🎛 Sound" : "🔒 Sound";
  btn.onclick = () => openSoundMixerModal();
  likeBtn.parentElement.insertBefore(btn, likeBtn);
}
ensureSoundMixerButton();

function playClip(t, startSec = 0, durationSec = 30){
  if(!t) return;
  current = t;
  clipEndTime = startSec + durationSec;
  audio.src = t.file;
  const onReady = () => {
    audio.currentTime = Math.min(startSec, Math.max(0, (audio.duration || 180) - 1));
    audio.play().catch(()=>{});
  };
  if(audio.readyState >= 1) onReady();
  else audio.addEventListener("loadedmetadata", onReady, {once:true});
  updatePlayerUi(t);
}

function updatePlayerUi(t){
  $("pTitle").textContent = t.title; $("pArtist").textContent = t.artist;
  $("pCover").style.backgroundImage = coverCss(t);
  syncLike(); Auth.beat(t.id); render(); renderNowPlayingModal();
}

function pullGroup(g, force){
  if(!g || !synced || !isMem(g)) return;
  const np = rd(npKey(g.gk), null);
  if(!np || !np.playing){ if(current && !audio.paused) audio.pause(); return; }
  const t = TRACKS[np.track]; if(!t) return;
  const pos = np.pos + (Date.now()-np.at)/1000;
  if(!current || current.id!==t.id){ play(t, false); audio.addEventListener("loadedmetadata", ()=>{audio.currentTime=pos;}, {once:true}); }
  else { if(audio.paused || force) audio.play().catch(()=>{}); if(Math.abs(audio.currentTime-pos)>2.5) audio.currentTime = pos; }
}

const syncPlay = () => $("play").textContent = audio.paused ? "▶" : "⏸";
$("play").onclick = () => { if(!current) return play(queue[0]||TRACKS[0], true); audio.paused ? audio.play() : audio.pause(); };
$("next").onclick = () => { if(queue.length) play(queue[(queue.findIndex(t=>t.id===current?.id)+1)%queue.length], true); };
$("prev").onclick = () => { if(queue.length) play(queue[(queue.findIndex(t=>t.id===current?.id)-1+queue.length)%queue.length], true); };
audio.onplay = () => { syncPlay(); broadcastPause(true); renderNowPlayingModal(); };
audio.onpause = () => { syncPlay(); broadcastPause(false); renderNowPlayingModal(); };
audio.onended = () => {
  if(clipEndTime != null){
    clipEndTime = null;
    return;
  }
  $("next").click();
};
audio.ontimeupdate = () => {
  if(clipEndTime != null && audio.currentTime >= clipEndTime){
    clipEndTime = null;
    audio.pause();
    return;
  }
  $("cur").textContent = fmt(audio.currentTime);
  $("dur").textContent = fmt(audio.duration);
  $("seek").value = audio.duration ? (audio.currentTime/audio.duration)*100 : 0;
  updateNowPlayingProgress();
};
$("seek").oninput = () => { if(audio.duration) audio.currentTime = ($("seek").value/100)*audio.duration; };
$("volume").oninput = e => audio.volume = e.target.value; audio.volume = 0.7;

function broadcastPause(playing){
  if(view.type!=="group" || !current || !isMem(grp(view.gk))) return;
  const np = rd(npKey(view.gk), null);
  if(np && np.track===current.id) wr(npKey(view.gk), {...np, pos:audio.currentTime, at:Date.now(), playing});
}

// ====== SUKA & PLAYLIST ======
function playlists(){
  if(!me) return;
  const list = rd("sf_pl_" + me.username, []);
  const box = $("myPlaylists") || $("playlistList") || document.querySelector("[data-my-playlists]");
  if(!box) return;
  if(!Array.isArray(list) || !list.length){
    box.innerHTML = `<div class="muted" style="font-size:12px;padding:4px 6px">Belum ada playlist. Tekan + untuk buat.</div>`;
    return;
  }
  box.innerHTML = list.map((pl, idx) =>
    `<button type="button" class="chan${view.type === "playlist" && view.idx === idx ? " on" : ""}" data-pl-idx="${idx}">🎵 <span>${esc(pl.name || "Playlist")}</span></button>`
  ).join("");
  box.querySelectorAll("[data-pl-idx]").forEach(btn => {
    btn.onclick = () => {
      view = { type: "playlist", idx: Number(btn.dataset.plIdx) };
      render();
      renderSide();
    };
  });
}

function syncLike(){
  const on = current && liked.has(current.key);
  $("likeBtn").textContent = on ? "♥" : "♡"; $("likeBtn").classList.toggle("on", !!on);
  $("likedCount").textContent = liked.size || "";
  $("feedCount").textContent = getPosts().length || "";
  $("dmCount").textContent = getMyFriends().length || "";
  $("userCount").textContent = sortedUsers().length || "";
  ensureSoundMixerButton();
if($("btnSoundMixer")) $("btnSoundMixer").textContent = hasPremium() ? "🎛 Sound" : "🔒 Sound";
}
$("likeBtn").onclick = () => {
  if(!current) return;
  requireLogin("Masuk dulu untuk menyukai lagu.", () => {
    liked.has(current.key) ? liked.delete(current.key) : liked.add(current.key);
    wr(likedKey(), [...liked]); syncLike(); render();
  });
};

function toggleSongInPl(id, key){
  const list = playlists(), pl = list.find(p => p.id===id); if(!pl) return;
  pl.songs = pl.songs.includes(key) ? pl.songs.filter(x=>x!==key) : [...pl.songs, key];
  savePlaylists(list); if(view.type==="pl" && view.id===id) render();
}

function openPlMenu(btn, key){
  requireLogin("Masuk dulu untuk menyimpan lagu ke playlist.", () => {
    closeMenu();
    const r = btn.getBoundingClientRect(), m = document.createElement("div");
    m.className = "plmenu"; m.style.top = Math.min(window.innerHeight-240, r.bottom+6)+"px"; m.style.right = (window.innerWidth-r.right)+"px";
    const list = playlists();
    m.innerHTML = (list.length ? list.map(p => `<button data-p="${p.id}">${p.songs.includes(key)?"✓ ":"＋ "}${esc(p.name)}</button>`).join("") : `<div class="hint">Belum ada playlist</div>`) +
      `<div class="newpl"><input placeholder="Playlist baru..." maxlength="30"><button>Buat</button></div>`;
    document.body.appendChild(m);
    m.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { toggleSongInPl(b.dataset.p, key); closeMenu(); });
    m.querySelector(".newpl button").onclick = () => {
      const name = m.querySelector("input").value.trim(); if(!name) return;
      savePlaylists([...playlists(), {id:Date.now().toString(36), name, songs:[key]}]); closeMenu();
    };
    setTimeout(() => document.addEventListener("click", closeMenu, {once:true}), 0);
  });
}
const closeMenu = () => document.querySelector(".plmenu")?.remove();

// ====== SIDEBAR, GRUP BUATAN, & OBROLAN GRUP ======
function renderSide(){
  $("plList").innerHTML = playlists().map(p => `<li><button class="chan" data-pl="${p.id}"><span class="dot pl">♪</span><span class="lbl">${esc(p.name)}</span><b>${p.songs.length}</b></button></li>`).join("") || `<li class="hint">Tekan + untuk buat playlist</li>`;
  $("groupList").innerHTML = allGroups().filter(g=>!g.custom).map(g => `<li><button class="chan" data-gk="${esc(g.gk)}"><span class="dot" style="--c:${g.color}">#</span><span class="lbl">${esc(g.name)}</span></button></li>`).join("");
  $("myGroups").innerHTML = allGroups().filter(g=>g.custom).map(g => `<li><button class="chan" data-gk="${g.gk}"><span class="dot" style="--c:${g.color}">${esc(g.name[0].toUpperCase())}</span><span class="lbl">${esc(g.name)}</span><b>${g.members.length}</b></button></li>`).join("") || `<li class="hint">Tekan + untuk buat grup</li>`;
  $("plList").querySelectorAll("[data-pl]").forEach(b => b.onclick = () => go({type:"pl", id:b.dataset.pl}));
  document.querySelectorAll("#groupList [data-gk], #myGroups [data-gk]").forEach(b => b.onclick = () => go({type:"group", gk:b.dataset.gk}));
}

$("addPl").onclick = () => requireLogin("Masuk dulu untuk membuat playlist.", () => { $("newPl").hidden = !$("newPl").hidden; $("plName").focus(); });
$("plOk").onclick = () => { const n = $("plName").value.trim(); if(!n) return; savePlaylists([...playlists(), {id:Date.now().toString(36), name:n, songs:[]}]); $("plName").value=""; $("newPl").hidden=true; };
$("addGroup").onclick = () => requireLogin("Masuk dulu untuk membuat grup.", () => { $("newGroup").hidden = !$("newGroup").hidden; $("ngName").focus(); });
$("ngOk").onclick = () => {
  const n = $("ngName").value.trim(); if(!n) return;
  const g = {id:Date.now().toString(36), name:n, color:COLORS[customGroups().length%COLORS.length], owner:me.username, ownerName:me.name, members:[me.username]};
  wr("sf_groups", [...customGroups(), g]); $("ngName").value=""; $("newGroup").hidden=true; renderSide(); go({type:"group", gk:"g:"+g.id});
};

function joinGroup(id){
  requireLogin("Masuk dulu untuk bergabung ke grup.", () => {
    const list = customGroups(), g = list.find(x => x.id===id);
    if(g && !g.members.includes(me.username)){ g.members.push(me.username); wr("sf_groups", list); }
    render(); renderSide();
  });
}
function deleteGroup(id){ wr("sf_groups", customGroups().filter(x=>x.id!==id)); renderSide(); go({type:"home"}); }

function sendChat(){
  if(view.type!=="group" || !isMem(grp(view.gk))) return;
  const text = $("msg").value.trim(); if(!text) return;
  const msgs = rd(chatKey(view.gk), []);
  msgs.push({u:me.username, name:me.name, c:me.color, text:text.slice(0,500), t:Date.now()});
  wr(chatKey(view.gk), msgs.slice(-100)); $("msg").value = ""; renderRightRail(grp(view.gk));
}
$("send").onclick = sendChat; $("msg").onkeydown = e => { if(e.key==="Enter") sendChat(); };
if($("shareGroupSong")){
  $("shareGroupSong").onclick = () => {
    if(view.type!=="group" || !isMem(grp(view.gk)) || !current) return;
    const msgs = rd(chatKey(view.gk), []);
    msgs.push({
      u: me.username,
      name: me.name,
      c: me.color,
      text: `Membagikan lagu: ${current.title}`,
      trackId: current.id,
      t: Date.now()
    });
    wr(chatKey(view.gk), msgs.slice(-100));
    renderRightRail(grp(view.gk));
  };
}

// ====== NAVIGASI & PENCARIAN ======
$("navHome").onclick = () => go({type:"home"});
$("navFeed").onclick = () => go({type:"feed"});
$("navMessages").onclick = () => go({type:"messages"});
$("navLiked").onclick = () => go({type:"liked"});
$("navUsers").onclick = () => go({type:"users"});
(() => {
  const searchInp = $("search");
  if(!searchInp) return;

  searchInp.style.backgroundImage = "none";
  searchInp.style.paddingLeft = "40px";

  let wrap = searchInp.closest(".sf-search-wrap");
  if(!wrap){
    wrap = document.createElement("div");
    wrap.className = "sf-search-wrap";
    searchInp.parentElement.insertBefore(wrap, searchInp);
    wrap.appendChild(searchInp);

    const ico = document.createElement("span");
    ico.className = "sf-search-ico";
    ico.textContent = "⌕";
    wrap.insertBefore(ico, searchInp);

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "sf-search-clear";
    clearBtn.title = "Bersihkan pencarian";
    clearBtn.textContent = "✕";
    clearBtn.style.display = "none";
    wrap.appendChild(clearBtn);

    clearBtn.onclick = () => {
      searchInp.value = "";
      query = "";
      clearBtn.style.display = "none";
      view = { type: "home" };
      render();
      searchInp.focus();
    };
  }

  const toggleClear = () => {
    const btn = wrap.querySelector(".sf-search-clear");
    if(btn) btn.style.display = searchInp.value.trim() ? "grid" : "none";
  };

  searchInp.oninput = e => {
    query = e.target.value.trim();
    toggleClear();
    view = query ? { type: "search" } : { type: "home" };
    render();
  };

  toggleClear();

  document.addEventListener("keydown", e => {
    const tag = document.activeElement?.tagName;
    if(e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA"){
      e.preventDefault();
      searchInp.focus();
    } else if(e.key === "Escape" && document.activeElement === searchInp){
      searchInp.value = "";
      query = "";
      toggleClear();
      view = { type: "home" };
      render();
      searchInp.blur();
    }
  });
})();

// ====== AKUN ======
function loadUser(){
  me = Auth.current();
  liked = me ? new Set(rd(likedKey(), [])) : new Set();
  $("authBar").innerHTML = me
  ? `<button class="chip clickable" id="myProfileBtn" title="Lihat profil saya">${renderAvatar(me, "sm")}<span>${esc(me.name)}</span>${hasPremium() ? `<span class="badge-premium">PREMIUM</span>` : ""}</button>${!hasPremium() ? `<button class="btn-sun" id="topPremBtn" style="padding:7px 12px;font-size:12.5px">☀ Premium</button>` : ""}<button class="btn-ghost" id="outBtn">Keluar</button>`
  : `<button class="btn-ghost" id="inBtn">Masuk</button><button class="btn-sun" id="upBtn">Daftar</button>`;
if($("topPremBtn")) $("topPremBtn").onclick = () => openPremiumUpgradeModal();
  if(me){
    $("outBtn").onclick = () => { Auth.beat(null); Auth.logout(); loadUser(); render(); };
    $("myProfileBtn").onclick = () => go({type:"profile", username:me.username});
  } else {
    $("inBtn").onclick = () => Auth.open("login", onAuthed);
    $("upBtn").onclick = () => Auth.open("register", onAuthed);
  }
  syncLike(); renderSide();
}
function onAuthed(){ loadUser(); render(); }
function requireLogin(msg, next){ me ? next() : Auth.open("login", ()=>{ onAuthed(); next(); }, msg); }

// ====== REALTIME LINTAS TAB ======
window.addEventListener("storage", e => {
  if(!e.key) return;
  if(e.key==="sf_presence" || e.key==="sf_users" || e.key==="sf_follows"){
    loadUser();
    if(["users","profile","messages"].includes(view.type)) render();
    if(view.type==="group") renderRightRail(grp(view.gk));
  }
  if(e.key.startsWith("sf_dm_") && view.type==="messages") render();
  if(e.key==="sf_groups"){ renderSide(); if(view.type==="group") render(); }
  if(e.key==="sf_posts" && ["feed","profile"].includes(view.type)) render();
  if((e.key==="sf_notes" || e.key==="sf_stories") && ["home","feed"].includes(view.type)) render();
  if(view.type==="group" && e.key===chatKey(view.gk)) renderRightRail(grp(view.gk));
  if(view.type==="group" && e.key===npKey(view.gk)){ pullGroup(grp(view.gk)); render(); }
});
setInterval(() => {
  Auth.beat(current && !audio.paused ? current.id : null);
  syncLike();
  if(["users","profile"].includes(view.type)) render();
  if(view.type==="group") renderRightRail(grp(view.gk));
}, 15000);

// ====== NOW PLAYING LAYAR PENUH ======
let npOpen = false;
function renderNowPlayingModal(){
  const m = $("npModal");
  if(!npOpen || !current){ m.hidden = true; return; }
  m.hidden = false;
  m.innerHTML = `<div class="np-head">
      <div style="font:800 18px 'Bricolage Grotesque',sans-serif;color:var(--sun)">☀ Sedang Diputar</div>
      <button class="np-close" id="npClose">✕ Tutup</button>
    </div>
    <div class="np-body">
      <div class="np-left">
        <div class="np-cover" style="background-image:${coverCss(current)}"></div>
        <div class="np-title">${esc(current.title)}</div>
        <div class="np-artist">${esc(current.artist)} · ${esc(current.genre)}</div>
      </div>
    </div>`;
  $("npClose").onclick = () => { npOpen = false; m.hidden = true; };
}
function updateNowPlayingProgress(){}
$("openNowPlaying").onclick = () => { if(!current) return; npOpen = !npOpen; renderNowPlayingModal(); };

// ====== MULAI ======
loadUser(); render();