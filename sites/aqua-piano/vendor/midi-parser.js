function ascii(bytes, offset, length) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function readVarLen(bytes, offset) {
  let value = 0;
  for (let i = 0; i < 4; i++) {
    if (offset >= bytes.length) throw new Error('Unexpected end of MIDI data');
    const b = bytes[offset++];
    value = (value << 7) | (b & 0x7f);
    if (!(b & 0x80)) return { value, offset };
  }
  throw new Error('Invalid MIDI variable-length value');
}

export function parseMidi(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  if (bytes.length < 14 || ascii(bytes, 0, 4) !== 'MThd') throw new Error('不是有效的 MIDI 文件');
  const trackCount = view.getUint16(10, false);
  const division = view.getUint16(12, false);
  if (!division) throw new Error('MIDI 文件缺少时间刻度');

  const smpte = !!(division & 0x8000);
  const fps = smpte ? -((division >> 8) & 0xff) : 0;
  const ticksPerFrame = division & 0xff;
  const raw = [];
  const tempos = [{ tick: 0, us: 500000 }];
  let offset = 14;
  let trackIndex = 0;

  while (offset + 8 <= bytes.length && trackIndex < trackCount) {
    const type = ascii(bytes, offset, 4);
    const length = view.getUint32(offset + 4, false);
    offset += 8;
    const end = Math.min(bytes.length, offset + length);
    if (type === 'MTrk') {
      let tick = 0;
      let runningStatus = 0;
      while (offset < end) {
        const delta = readVarLen(bytes, offset);
        offset = delta.offset;
        tick += delta.value;
        if (offset >= end) break;

        let status = bytes[offset];
        if (status & 0x80) {
          offset++;
          if (status < 0xf0) runningStatus = status;
        } else {
          if (!runningStatus) throw new Error('MIDI 轨道缺少运行状态');
          status = runningStatus;
        }

        if (status === 0xff) {
          const metaType = bytes[offset++];
          const metaLen = readVarLen(bytes, offset);
          offset = metaLen.offset;
          if (metaType === 0x51 && metaLen.value === 3) {
            const us = (bytes[offset] << 16) | (bytes[offset + 1] << 8) | bytes[offset + 2];
            if (us > 0) tempos.push({ tick, us });
          }
          offset += metaLen.value;
        } else if (status === 0xf0 || status === 0xf7) {
          const dataLen = readVarLen(bytes, offset);
          offset = dataLen.offset + dataLen.value;
        } else {
          const kind = status & 0xf0;
          const dataLength = kind === 0xc0 || kind === 0xd0 ? 1 : 2;
          const d1 = bytes[offset++];
          const d2 = dataLength === 2 ? bytes[offset++] : 0;
          if (kind === 0x90 && d2 > 0) {
            raw.push({ tick, track: trackIndex, channel: status & 0x0f, type: 'on', midi: d1, velocity: d2 / 127 });
          } else if (kind === 0x80 || (kind === 0x90 && d2 === 0)) {
            raw.push({ tick, track: trackIndex, channel: status & 0x0f, type: 'off', midi: d1, velocity: 0 });
          }
        }
        if (offset > end) throw new Error('MIDI 轨道数据损坏');
      }
    }
    offset = end;
    trackIndex++;
  }

  tempos.sort((a, b) => a.tick - b.tick);
  const tickToSeconds = tick => {
    if (smpte) return tick / Math.max(1, fps * ticksPerFrame);
    let seconds = 0;
    let lastTick = 0;
    let us = 500000;
    for (const tempo of tempos) {
      if (tempo.tick > tick) break;
      seconds += (tempo.tick - lastTick) * us / division / 1000000;
      lastTick = tempo.tick;
      us = tempo.us;
    }
    return seconds + (tick - lastTick) * us / division / 1000000;
  };

  raw.sort((a, b) => a.tick - b.tick);
  const active = new Map();
  const events = [];
  let nextId = 1;
  for (const item of raw) {
    const key = `${item.track}:${item.channel}:${item.midi}`;
    if (item.type === 'on') {
      const id = nextId++;
      if (!active.has(key)) active.set(key, []);
      active.get(key).push(id);
      events.push({ type: 'on', midi: item.midi, velocity: item.velocity, time: tickToSeconds(item.tick), id });
    } else {
      const stack = active.get(key);
      if (!stack || !stack.length) continue;
      const id = stack.pop();
      events.push({ type: 'off', midi: item.midi, velocity: 0, time: tickToSeconds(item.tick), id });
    }
  }
  for (const [key, stack] of active) {
    for (const id of stack) {
      const on = events.find(e => e.type === 'on' && e.id === id);
      if (on) events.push({ type: 'off', midi: on.midi, velocity: 0, time: on.time + 2, id });
    }
  }
  events.sort((a, b) => a.time - b.time || (a.type === 'off' ? -1 : 1));
  const duration = events.length ? events[events.length - 1].time + 0.5 : 0;
  return { duration, events };
}
