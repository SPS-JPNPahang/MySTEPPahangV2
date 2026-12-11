/* =========================================================
   BORANG PERMOHONAN (PEMOHON)
   ========================================================= */
(function () {
  const $ = id => document.getElementById(id);

  const WAJIB = {
    email: 'Masukkan e-mel.',
    nama: 'Masukkan nama penuh.',
    mykad: 'Masukkan No MyKad.',
    telefon: 'Masukkan No telefon.',
    alamat: 'Masukkan alamat tetap.',
    institusi: 'Masukkan nama institusi pengajian.',
    daerah: 'Pilih daerah.',
    kategori: 'Pilih kategori sekolah.',
    sekolah: 'Masukkan nama sekolah.',
    tarikhMula: 'Pilih tarikh mula bertugas.',
    tarikhTamat: 'Pilih tarikh tamat bertugas.'
  };

  function setErr(key, msg) {
    const el = document.querySelector('[data-err="' + key + '"]');
    if (el) el.textContent = msg || '';
    const inp = $(key);
    if (inp && inp.closest('.input')) inp.closest('.input').classList.toggle('invalid', !!msg);
  }

  function clearErrs() {
    document.querySelectorAll('#borangForm .err').forEach(e => (e.textContent = ''));
    document.querySelectorAll('#borangForm .input.invalid').forEach(e => e.classList.remove('invalid'));
  }

  function validate() {
    clearErrs();
    let first = null;
    const mark = (key, msg) => { setErr(key, msg); if (!first) first = key; };

    const semak = [...document.querySelectorAll('#senaraiSemak input:checked')];
    if (!semak.length) mark('senaraiSemak', 'Tandakan sekurang-kurangnya satu dokumen.');
    if (!$('tempoh').checked) mark('tempoh', 'Tandakan tempoh sah permit.');

    Object.keys(WAJIB).forEach(k => { if (!$(k).value.trim()) mark(k, WAJIB[k]); });

    const email = $('email').value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) mark('email', 'Format e-mel tidak sah.');

    const mykad = $('mykad').value.trim();
    if (mykad && !/^\d{12}$/.test(mykad)) mark('mykad', 'No MyKad mesti 12 digit tanpa sempang.');

    const tel = $('telefon').value.trim();
    if (tel && !/^\d{9,12}$/.test(tel)) mark('telefon', 'No telefon mesti nombor sahaja (9 hingga 12 digit).');

    const m = $('tarikhMula').value, t = $('tarikhTamat').value;
    if (m && t && t < m) mark('tarikhTamat', 'Tarikh tamat mesti selepas tarikh mula.');

    if (!$('persetujuan').checked) mark('persetujuan', 'Sila tandakan perakuan.');

    if (first) {
      const el = $(first) || document.querySelector('[data-err="' + first + '"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      notify.err('Sila semak medan yang bertanda merah.');
      return false;
    }
    return true;
  }

  async function hantar(e) {
    e.preventDefault();
    if (!validate()) return;

    const data = {
      email: $('email').value.trim(),
      senaraiSemak: [...document.querySelectorAll('#senaraiSemak input:checked')].map(c => c.value),
      tempoh: 12,
      nama: $('nama').value.trim(),
      mykad: $('mykad').value.trim(),
      telefon: $('telefon').value.trim(),
      alamat: $('alamat').value.trim(),
      institusi: $('institusi').value.trim(),
      daerah: $('daerah').value,
      sekolah: $('sekolah').value.trim(),
      kategori: $('kategori').value,
      tarikhMula: $('tarikhMula').value,
      tarikhTamat: $('tarikhTamat').value,
      noPermitKerja: $('noPermitKerja').value.trim(),
      tarikhPermitKerja: $('tarikhPermitKerja').value,
      persetujuan: $('persetujuan').value
    };

    const btn = $('btnHantar');
    setBusy(btn, true, 'Menghantar...');
    const res = await callApi('submit', { data: data });
    setBusy(btn, false);

    if (!res.ok) { notify.err(res.message || 'Permohonan gagal dihantar.'); return; }

    $('noPermitBaru').textContent = res.noPermit;
    $('borangForm').reset();
    $('borangForm').classList.add('hidden');
    $('borangBerjaya').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify.ok('No Permit: ' + res.noPermit, 'Permohonan dihantar');
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('borangForm').addEventListener('submit', hantar);
    $('borangForm').addEventListener('reset', () => setTimeout(clearErrs, 0));

    // Buang ralat sebaik pengguna membetulkan medan
    $('borangForm').addEventListener('input', ev => {
      const id = ev.target.id;
      if (id) setErr(id, '');
      if (ev.target.closest('#senaraiSemak')) setErr('senaraiSemak', '');
    });
    $('borangForm').addEventListener('change', ev => {
      const id = ev.target.id;
      if (id) setErr(id, '');
    });

    // MyKad & telefon: nombor sahaja
    ['mykad', 'telefon'].forEach(id => $(id).addEventListener('input', ev => {
      ev.target.value = ev.target.value.replace(/\D/g, '');
    }));

    $('btnBorangBaru').addEventListener('click', () => {
      $('borangBerjaya').classList.add('hidden');
      $('borangForm').classList.remove('hidden');
    });
  });
})();
