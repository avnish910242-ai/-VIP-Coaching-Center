const menuBtn = document.getElementById('menuBtn');
const nav = document.getElementById('nav');

function setMenuOpen(open) {
  nav.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'मेन्यू बंद करें' : 'मेन्यू खोलें');
}

menuBtn.addEventListener('click', () => {
  setMenuOpen(menuBtn.getAttribute('aria-expanded') !== 'true');
});
nav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => setMenuOpen(false));
});
document.addEventListener('click', (event) => {
  if (!nav.contains(event.target) && !menuBtn.contains(event.target)) setMenuOpen(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    setMenuOpen(false);
    menuBtn.focus();
  }
});
window.addEventListener('resize', () => {
  if (window.matchMedia('(min-width: 861px)').matches) setMenuOpen(false);
});

document.getElementById('year').textContent = new Date().getFullYear();
const form = document.getElementById('admissionForm');
const status = document.getElementById('formMessage');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const payload = Object.fromEntries(new FormData(form).entries());
  status.textContent = 'Enquiry submit हो रही है…';
  try {
    const response = await fetch('/api/admissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Submit नहीं हो पाया');
    status.textContent = 'Enquiry सेव हो गई! WhatsApp भी खुल रहा है।';
    const message = `Namaste V.I.P. Coaching Center! Admission enquiry:\nStudent: ${payload.studentName}\nParent phone: ${payload.parentPhone}\nClass: ${payload.className}\nMessage: ${payload.message || 'N/A'}\nEnquiry ID: ${result.id}`;
    window.open(`https://wa.me/918757711844?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
    form.reset();
  } catch (error) {
    status.textContent = 'Server से enquiry save नहीं हो सकी। कृपया call/WhatsApp करें या server चालू जाँचें।';
    console.error(error);
  }
});
