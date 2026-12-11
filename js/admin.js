/* =========================================================
   PENTADBIR: LOG MASUK, DASHBOARD, CETAK PERMIT, TETAPAN
   ========================================================= */
const Admin = (function () {
  const $ = id => document.getElementById(id);
  let allData = [];
  let loaded = false;
  let chartDaerah = null, chartKategori = null;
  let rekodCetak = null;

  /* ---------- Log masuk / keluar ---------- */
  async function login(e) {
    e.preventDefault();
    $('loginErr').textContent = '';
    const id = $('loginId').value.trim();
    const password = $('loginPw').value;
    if (!id || !password) { $('loginErr').textContent = 'Masukkan ID dan kata laluan.'; return; }

    const btn = $('btnLogin');
    setBusy(btn, true, 'Menyemak...');
    const res = await callApi('login', { id: id, password: password });
    setBusy(btn, false);

    if (!res.ok) { $('loginErr').textContent = res.message || 'Log masuk gagal.'; return; }

    Session.set({ token: res.token, user: res.user });
    $('loginPw').value = '';
    loaded = false;
    showView('admin');
    notify.ok('Selamat datang, ' + res.user.nama + '.');
  }

  function logout(msg) {
    Session.clear();
    allData = []; loaded = false;
    if (chartDaerah) { chartDaerah.destroy(); chartDaerah = null; }
    if (chartKategori) { chartKategori.destroy(); chartKategori = null; }
    $('tbody').innerHTML = '';
    showView('login');
    if (msg) notify.info(msg);
  }

  function semakSesi(res) {
    if (res && res.sesiTamat) { logout('Sesi tamat. Sila log masuk semula.'); return false; }
    return true;
  }

  /* ---------- Buka dashboard ---------- */
  function open() {
    const s = Session.get();
    if (!s) return;
    const u = s.user;
    $('userLabel').textContent = u.peranan === 'JPN'
      ? u.nama + ' · Semua daerah'
      : u.nama + ' · Daerah ' + u.daerah;
    $('fDaerahWrap').classList.toggle('hidden', u.peranan !== 'JPN');
    $('tetapanCard').classList.toggle('hidden', u.peranan !== 'JPN');
    if (!loaded) { muat(); if (u.peranan === 'JPN') muatTetapan(); }
  }

  async function muat() {
    const s = Session.get(); if (!s) return;
    $('tableLoader').classList.remove('hidden');
    $('tbody').innerHTML = '';
    const res = await callApi('list', { token: s.token });
    $('tableLoader').classList.add('hidden');
    if (!semakSesi(res)) return;
    if (!res.ok) { notify.err(res.message); return; }

    allData = res.data || [];
    loaded = true;
    isiDaerah();
    tapis();
  }

  function isiDaerah() {
    const sel = $('fDaerah');
    const pilih = sel.value;
    const senarai = [...new Set(allData.map(r => r.daerah).filter(Boolean))].sort();
    sel.innerHTML = '<option value="">Semua daerah</option>' +
      senarai.map(d => '<option' + (d === pilih ? ' selected' : '') + '>' + esc(d) + '</option>').join('');
  }

  /* ---------- Tapis & papar ---------- */
  function tapis() {
    const cari = $('fCari').value.trim().toLowerCase();
    const daerah = $('fDaerah').value;
    const kategori = $('fKategori').value;

    const data = allData.filter(r =>
      (!cari || [r.nama, r.sekolah, r.noPermit].some(v => String(v || '').toLowerCase().includes(cari))) &&
      (!daerah || r.daerah === daerah) &&
      (!kategori || r.kategori === kategori)
    );

    $('statApps').textContent = data.length;
    $('statSchools').textContent = new Set(data.map(r => r.sekolah).filter(Boolean)).size;
    jadual(data);
    carta(data);
  }

  function jadual(data) {
    const tb = $('tbody');
    if (!data.length) {
      tb.innerHTML = '<tr><td colspan="8" class="empty">Tiada data sepadan dengan tapisan semasa.</td></tr>';
      return;
    }
    tb.innerHTML = data.slice().reverse().map(r => {
      const sedia = !!r.pdfUrl;
      const status = sedia
        ? '<span class="badge badge-ok"><i class="ti ti-circle-check"></i>Fail sedia</span>'
        : '<span class="badge badge-wait"><i class="ti ti-loader-2"></i>Proses fail</span>';
      const aksi = sedia
        ? '<a class="btn btn-ghost btn-sm" href="' + esc(r.pdfUrl) + '" target="_blank" rel="noopener noreferrer" title="Buka permit"><i class="ti ti-file-type-pdf"></i> Buka</a>'
        : '<button class="btn btn-dark btn-sm" data-cetak="' + esc(r.noPermit) + '"><i class="ti ti-printer"></i> Cetak</button>';
      return '<tr>' +
        '<td class="mono">' + esc(r.noPermit) + '</td>' +
        '<td><b>' + esc(r.nama) + '</b></td>' +
        '<td>' + esc(r.sekolah) + '</td>' +
        '<td>' + esc(r.daerah) + '</td>' +
        '<td>' + esc(r.tarikhMula) + '</td>' +
        '<td>' + esc(r.tarikhTamat) + '</td>' +
        '<td class="c">' + status + '</td>' +
        '<td class="c">' + aksi + '</td>' +
        '</tr>';
    }).join('');
  }

  function carta(data) {
    const kira = key => data.reduce((a, r) => { const k = r[key] || 'Tidak dinyatakan'; a[k] = (a[k] || 0) + 1; return a; }, {});
    const d = kira('daerah'), k = kira('kategori');
    const font = { family: 'Inter' };

    if (chartDaerah) chartDaerah.destroy();
    chartDaerah = new Chart($('chartDaerah'), {
      type: 'bar',
      data: { labels: Object.keys(d), datasets: [{ label: 'Permohonan', data: Object.values(d), backgroundColor: '#111111', hoverBackgroundColor: '#EA580C', borderRadius: 6, maxBarThickness: 28 }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0, font: font } }, y: { ticks: { font: font } } }
      }
    });

    if (chartKategori) chartKategori.destroy();
    chartKategori = new Chart($('chartKategori'), {
      type: 'doughnut',
      data: { labels: Object.keys(k), datasets: [{ data: Object.values(k), backgroundColor: ['#111111', '#FB923C', '#FFEDD5'], borderColor: '#ffffff', borderWidth: 3 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '58%', plugins: { legend: { position: 'bottom', labels: { font: font } } } }
    });
  }

  /* ---------- Pop-up cetak permit ---------- */
  const BULAN = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

  // 'dd-MMM-yyyy' → 'yyyy-mm-dd' untuk input tarikh
  function keIso(s) {
    const m = String(s || '').match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
    return m && BULAN[m[2]] ? m[3] + '-' + BULAN[m[2]] + '-' + ('0' + m[1]).slice(-2) : '';
  }

  function bukaModal(noPermit) {
    rekodCetak = allData.find(r => r.noPermit === noPermit);
    if (!rekodCetak) return;
    $('mNama').textContent = rekodCetak.nama;
    $('mNoPermit').textContent = rekodCetak.noPermit;
    $('mBayaran').value = rekodCetak.bayaran ? Number(rekodCetak.bayaran).toFixed(2) : '40.00';
    $('mNoPermitKerja').value = rekodCetak.noPermitKerja || '';
    $('mTarikhPermitKerja').value = keIso(rekodCetak.tarikhPermitKerja);
    $('mErr').textContent = '';
    $('modalCetak').classList.remove('hidden');
  }

  function tutupModal() {
    $('modalCetak').classList.add('hidden');
    rekodCetak = null;
  }

  async function sahkanCetak() {
    const s = Session.get(); if (!s || !rekodCetak) return;
    const bayaran = $('mBayaran').value;
    if (bayaran === '' || Number(bayaran) < 0) { $('mErr').textContent = 'Masukkan jumlah bayaran.'; return; }
    $('mErr').textContent = '';

    // Buka tab dahulu supaya tidak disekat oleh pelayar
    const tab = window.open('', '_blank');
    if (tab) tab.document.write('<div style="font-family:sans-serif;padding:32px;max-width:520px;line-height:1.6"><h2 style="margin:0 0 8px">Permit sedang dijana.</h2><p>Jika beberapa pengguna mencetak serentak, proses ini mungkin mengambil masa sehingga 1–2 minit.</p><p><b>Jangan tutup tab ini;</b> PDF akan terbuka sendiri.</p></div>');

    const btn = $('btnSahkanCetak');
    setBusy(btn, true, 'Menjana permit PDF, sila tunggu. Terima kasih atas kesabaran anda.');
    const res = await callApi('cetak', {
      token: s.token,
      noPermit: rekodCetak.noPermit,
      bayaran: bayaran,
      noPermitKerja: $('mNoPermitKerja').value.trim(),
      tarikhPermitKerja: $('mTarikhPermitKerja').value
    });
    setBusy(btn, false);

    if (!semakSesi(res)) { if (tab) tab.close(); tutupModal(); return; }
    if (!res.ok) { if (tab) tab.close(); $('mErr').textContent = res.message || 'Gagal menjana permit.'; return; }

    if (tab) tab.location.href = res.pdfUrl; else window.open(res.pdfUrl, '_blank');
    tutupModal();
    notify.ok('Permit berjaya dijana.');
    muat();
  }

  /* ---------- Tetapan (JPN) ---------- */
  async function muatTetapan() {
    const s = Session.get(); if (!s) return;
    const res = await callApi('getTetapan', { token: s.token });
    if (!semakSesi(res)) return;
    if (res.ok) $('nomborTerakhir').value = res.nomborTerakhir;
  }

  async function simpanTetapan() {
    const s = Session.get(); if (!s) return;
    const n = $('nomborTerakhir').value;
    if (n === '' || !/^\d+$/.test(n)) { notify.err('Masukkan nombor bulat (0 atau lebih).'); return; }
    if (!confirm('Tukar Nombor Terakhir kepada ' + n + '?\nPermohonan seterusnya akan menerima nombor ' + ('000' + (Number(n) + 1)).slice(-4) + '.')) return;

    const btn = $('btnSimpanTetapan');
    setBusy(btn, true, 'Menyimpan...');
    const res = await callApi('simpanTetapan', { token: s.token, nomborTerakhir: Number(n) });
    setBusy(btn, false);
    if (!semakSesi(res)) return;
    if (!res.ok) { notify.err(res.message); return; }
    notify.ok('Nombor Terakhir dikemas kini kepada ' + res.nomborTerakhir + '.');
  }

  /* ---------- Pasang acara ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    $('loginForm').addEventListener('submit', login);
    $('btnLogout').addEventListener('click', () => logout('Anda telah log keluar.'));
    $('btnRefresh').addEventListener('click', muat);
    ['fCari', 'fDaerah', 'fKategori'].forEach(id => $(id).addEventListener('input', tapis));
    $('tbody').addEventListener('click', ev => {
      const b = ev.target.closest('[data-cetak]');
      if (b) bukaModal(b.dataset.cetak);
    });
    $('btnTutupModal').addEventListener('click', tutupModal);
    $('btnBatalCetak').addEventListener('click', tutupModal);
    $('modalCetak').addEventListener('click', ev => { if (ev.target.id === 'modalCetak') tutupModal(); });
    $('btnSahkanCetak').addEventListener('click', sahkanCetak);
    $('btnSimpanTetapan').addEventListener('click', simpanTetapan);
  });

  return { open: open };
})();
