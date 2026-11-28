export type MidiStatus = 'unsupported' | 'denied' | 'none' | 'connected';

export interface MidiConnection {
  status: MidiStatus;
  inputs: string[];
  disconnect(): void;
}

/**
 * Web MIDI (note-on/off from any connected controller). Call from a user
 * gesture: some browsers show a permission prompt.
 */
export async function connectMidi(
  onNoteOn: (midi: number, velocity: number) => void,
  onChange?: (inputs: string[]) => void,
): Promise<MidiConnection> {
  const nav = navigator as Navigator & { requestMIDIAccess?: (o?: { sysex: boolean }) => Promise<MIDIAccess> };
  if (!nav.requestMIDIAccess) return { status: 'unsupported', inputs: [], disconnect() {} };
  let access: MIDIAccess;
  try {
    access = await nav.requestMIDIAccess({ sysex: false });
  } catch {
    return { status: 'denied', inputs: [], disconnect() {} };
  }
  const onMessage = (e: MIDIMessageEvent) => {
    const d = e.data;
    if (!d || d.length < 3) return;
    const cmd = d[0]! & 0xf0;
    if (cmd === 0x90 && d[2]! > 0) onNoteOn(d[1]!, d[2]! / 127);
  };
  const names = () => Array.from(access.inputs.values()).map((i) => i.name ?? 'MIDI');
  const wire = () => access.inputs.forEach((input) => (input.onmidimessage = onMessage));
  wire();
  access.onstatechange = () => {
    wire();
    onChange?.(names());
  };
  return {
    status: access.inputs.size > 0 ? 'connected' : 'none',
    inputs: names(),
    disconnect() {
      access.inputs.forEach((input) => (input.onmidimessage = null));
      access.onstatechange = null;
    },
  };
}
