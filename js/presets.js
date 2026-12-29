// OpenMK (GPL-3.0). Presets contain control values only.
const key = 'openmk.presets.v1';
const $ = id => document.getElementById(id);

export function validPreset(p, controls, effects) {
  return p && Number.isInteger(p.patch) && p.patch >= 0 && p.patch < 16 &&
    typeof p.chorus === 'boolean' && typeof p.tape === 'boolean' &&
    effects.includes(p.fx) && p.knobs &&
    Object.keys(p.knobs).length === controls.length &&
    controls.every(({id, dataset}) => Number.isFinite(p.knobs[id]) &&
      p.knobs[id] >= Number(dataset.min) && p.knobs[id] <= Number(dataset.max));
}

export function setupPresets({capture, restore}) {
  const list = $('presets'), remove = $('remove-preset'), status = $('preset-status');
  const dialog = $('save-dialog'), name = $('preset-name');
  const controls = [...document.querySelectorAll('.knob')];
  const effects = [...$('fx-preset').options].map(o => o.value);
  let bank;
  try {
    bank = new Map(JSON.parse(localStorage.getItem(key) || '[]'));
    for (const [label, p] of bank) {
      if (typeof label !== 'string' || !label.trim() || !validPreset(p, controls, effects))
        throw new Error('Invalid saved preset');
    }
  } catch {
    status.textContent = 'Preset storage unavailable';
    list.disabled = $('save-preset').disabled = true;
    return;
  }

  function render(selected) {
    list.replaceChildren(new Option(bank.size ? 'Choose preset' : 'No saved presets', ''));
    for (const label of bank.keys()) list.add(new Option(label, label));
    list.value = selected;
    list.disabled = !bank.size;
    remove.disabled = !selected;
  }
  function write(next, selected, message) {
    try { localStorage.setItem(key, JSON.stringify([...next])); }
    catch { status.textContent = 'Could not save changes'; return; }
    bank = next;
    render(selected);
    status.textContent = message;
  }
  render('');
  list.onchange = () => {
    remove.disabled = !list.value;
    const selected = list.value;
    if (selected) {
      restore(bank.get(selected));
      list.value = selected;
      remove.disabled = false;
    }
    status.textContent = list.value ? 'Loaded' : '';
    list.blur();
  };
  $('save-preset').onclick = () => {
    name.value = list.value;
    dialog.showModal();
    name.select();
  };
  $('cancel-preset').onclick = () => dialog.close();
  $('preset-form').onsubmit = event => {
    event.preventDefault();
    const label = name.value.trim();
    if (!label || (bank.has(label) && !confirm('Replace “' + label + '”?'))) return;
    dialog.close();
    write(new Map(bank).set(label, capture()), label, 'Saved');
  };
  remove.onclick = () => {
    if (!bank.has(list.value) || !confirm('Delete “' + list.value + '”?')) return;
    const next = new Map(bank);
    next.delete(list.value);
    write(next, '', 'Deleted');
  };
  function edited() {
    list.value = '';
    remove.disabled = true;
    status.textContent = '';
  }
  document.addEventListener('input', e => { if (e.target.matches('.knob')) edited(); });
  $('patch-select').addEventListener('patchchange', edited);
  $('fx-preset').addEventListener('change', edited);
  for (const id of ['tape-btn','chorus-btn']) $(id).addEventListener('click', edited);
}
