// OpenMK (GPL-3.0). The board has one keyboard and one damper.
// Keep a note down until its last input releases it.
export function createInputs(on, off, pedal) {
  const notes = new Map(), pedals = new Set();
  function note(source, key, velocity) {
    let owners = notes.get(key);
    if (velocity) {
      if (!owners) notes.set(key, owners = new Set());
      owners.add(source);
      on(key, velocity);
    } else if (owners?.delete(source) && !owners.size) {
      notes.delete(key);
      off(key);
    }
  }
  function sustain(source, down) {
    const wasDown = pedals.size > 0;
    if (down) pedals.add(source); else pedals.delete(source);
    if (wasDown !== !!pedals.size) pedal(!wasDown);
  }
  function release(source) {
    for (const key of notes.keys()) note(source, key, 0);
    sustain(source, false);
  }
  return { note, sustain, release, reset() {
    for (const key of notes.keys()) off(key);
    notes.clear();
    if (pedals.size) pedal(false);
    pedals.clear();
  }};
}

// Invalidate pending audio startup callbacks on detach, reselection and panic.
export function connectMidi(access, inputs, start, patch, display) {
  let selected = '*';
  const attached = new Map();
  function detach(port) {
    port.onmidimessage = null;
    const channels = attached.get(port);
    attached.delete(port);
    channels.forEach(inputs.release);
  }
  function attach(port) {
    const channels = Array.from({length: 16}, () => Symbol());
    attached.set(port, channels);
    port.onmidimessage = async ({data: [status, key, value]}) => {
      const type = status & 0xf0, source = channels[status & 15];
      if (type !== 0x90 && type !== 0x80 && type !== 0xc0 &&
          !(type === 0xb0 && key === 64)) return;
      await start();
      if (attached.get(port) !== channels) return;
      if (type === 0xc0) patch(key & 15);
      else if (type === 0xb0) inputs.sustain(source, value >= 64);
      else inputs.note(source, key, type === 0x90 ? value : 0);
    };
  }
  function sync() {
    const ports = [...access.inputs.values()].filter(p => p.state === 'connected');
    const wanted = ports.filter(p => selected === '*' || selected === 'id:' + p.id);
    for (const port of attached.keys()) if (!wanted.includes(port)) detach(port);
    for (const port of wanted) if (!attached.has(port)) attach(port);
    display(ports, selected, wanted.length);
  }
  access.onstatechange = ({port}) => {
    if (port.type !== 'input') return;
    if (port.state === 'disconnected' && attached.has(port)) detach(port);
    sync();
  };
  sync();
  return {
    select(id) { selected = id; sync(); },
    reset() { for (const p of attached.keys()) detach(p); sync(); }
  };
}
