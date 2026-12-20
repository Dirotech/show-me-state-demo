// Local fixture. Nothing is submitted, stored or sent to a payment service.
// First attempt times out in both versions. Only "Before fix" clears the fields.
const get = (id) => document.getElementById(id);
const form = get('checkout');
const fields = [...form.querySelectorAll('input')];
let beforeFix = location.hash !== '#after';
let timer;
let retry;

function refresh() {
  const busy = timer !== undefined;
  const incomplete = fields.some((input) => !input.value.trim());
  fields.forEach((input) => { input.readOnly = busy; });
  get('place').disabled = busy || incomplete;
  get('caption').textContent = busy ? 'Placing order…' : retry ? 'Try again' : 'Place order';
  get('hint').textContent = busy ? 'Please wait while we place your order.'
    : incomplete ? 'Complete all five fields to place your order.' : '';
}

function clearProblem(input) {
  input.removeAttribute('aria-invalid');
  const message = get(input.id + '-error');
  if (message) message.hidden = true;
}

function reset() {
  clearTimeout(timer);
  timer = undefined;
  retry = false;
  get('before').setAttribute('aria-pressed', String(beforeFix));
  get('after').setAttribute('aria-pressed', String(!beforeFix));
  get('error').hidden = get('success').hidden = true;
  form.hidden = false;
  form.reset();
  fields.forEach(clearProblem);
  refresh();
}

for (const variant of ['before', 'after']) {
  get(variant).onclick = () => {
    if (beforeFix === (variant === 'before')) return;
    location.hash = variant;
  };
}
window.addEventListener('hashchange', () => {
  beforeFix = location.hash !== '#after';
  reset();
});
get('reset').onclick = reset;
get('again').onclick = () => { reset(); fields[0].focus(); };
form.oninput = (event) => {
  clearProblem(event.target);
  refresh();
};

form.onsubmit = (event) => {
  event.preventDefault();
  if (get('place').disabled || form.hidden) return;
  get('error').hidden = true;
  const invalid = fields.filter((input) => !input.validity.valid);
  if (invalid.length) {
    for (const input of invalid) {
      input.setAttribute('aria-invalid', 'true');
      get(input.id + '-error').hidden = false;
    }
    invalid[0].focus();
    return;
  }
  timer = setTimeout(() => {
    timer = undefined;
    if (retry) {
      form.hidden = true;
      get('success').hidden = false;
      get('success').focus();
    } else {
      retry = true;
      if (beforeFix) fields.forEach((input) => { input.value = ''; });
      get('error').hidden = false;
      get('error').focus();
    }
    refresh();
  }, 1400);
  refresh();
};
reset();
