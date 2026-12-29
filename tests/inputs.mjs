import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInputs, connectMidi } from '../js/inputs.js';
import { validPreset } from '../js/presets.js';

function setup(start = async () => true) {
  const out = [];
  const inputs = createInputs((n,v) => out.push(['on',n,v]), n => out.push(['off',n]),
    down => out.push(['pedal',down]));
  const port = id => ({id, type:'input', state:'connected'});
  const a = port('a'), b = port('b');
  const access = {inputs:new Map([['a',a],['b',b]])};
  const midi = connectMidi(access, inputs, start, n => out.push(['patch',n]), () => {});
  const send = (device, ...data) => device.onmidimessage({data});
  function plug(device, state) {
    device.state = state;
    access.onstatechange({port:device});
  }
  return {inputs, midi, a, b, send, plug, out};
}

test('unplug releases only the lost device and its pedal', async () => {
  const {a,b,send,plug,out} = setup();
  await send(a,144,60,70);
  await send(a,176,64,127);
  await send(b,144,62,90);
  plug(a,'disconnected');
  assert.deepEqual(out.slice(3), [['off',60],['pedal',false]]);
  assert.equal(a.onmidimessage,null);
  await send(b,144,62,0);
  assert.deepEqual(out.at(-1),['off',62]);
});

test('shared pitch and sustain survive a channel or device release', async () => {
  const {inputs,a,send,plug,out} = setup();
  await send(a,144,60,100);
  await send(a,145,60,90);
  await send(a,128,60,0);
  inputs.sustain('local',true);
  await send(a,176,64,127);
  assert.equal(out.length,3);
  plug(a,'disconnected');
  assert.deepEqual(out.slice(3),[['off',60]]);
  inputs.sustain('local',false);
  assert.deepEqual(out.at(-1),['pedal',false]);
});

test('selection follows the chosen port through reconnect and Off', async () => {
  const {midi,a,b,send,plug,out} = setup();
  await send(b,144,70,90);
  midi.select('id:a');
  assert.deepEqual(out.at(-1),['off',70]);
  assert.equal(b.onmidimessage,null);
  plug(a,'disconnected');
  plug(a,'connected');
  await send(a,192,17);
  await send(a,224,0,64);
  assert.deepEqual(out.at(-1),['patch',1]);
  midi.select('off');
  assert.equal(a.onmidimessage,null);
});

test('startup callbacks cannot resurrect a note after panic or unplug', async () => {
  let ready;
  const waiting = new Promise(resolve => { ready = resolve; });
  const {a,b,midi,send,plug,out} = setup(() => waiting);
  const x = send(a,144,60,100), y = send(b,176,64,127);
  plug(a,'disconnected');
  midi.reset();
  ready(true);
  await Promise.all([x,y]);
  assert.deepEqual(out,[]);
});

test('preset validation protects controls from corrupted storage', () => {
  const valid = p => validPreset(p,[{id:'tune',dataset:{min:'-100',max:'100'}}],['dry']);
  const p = {patch:0,fx:'dry',chorus:true,tape:false,knobs:{tune:-100}};
  assert.ok(valid(p));
  for (const change of [{patch:16},{fx:'unknown'},{knobs:{}},{knobs:{tune:101}},{tape:1}])
    assert.ok(!valid({...p,...change}));
});
