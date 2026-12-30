'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  async function login() {
    const err = $('err'), btn = $('go');
    err.classList.add('hidden');
    btn.disabled = true;
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: $('email').value, password: $('password').value })
      });
      if (res.ok) { window.location.assign('/admin/'); return; }
      const j = await res.json().catch(() => ({}));
      err.textContent = j.error || 'Gagal masuk.';
    } catch (e) {
      err.textContent = 'Tidak bisa terhubung ke server.';
    }
    err.classList.remove('hidden');
    btn.disabled = false;
  }
  $('go').addEventListener('click', login);
  ['email', 'password'].forEach((id) => $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); }));
})();
