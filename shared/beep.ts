// A short, built-in alarm beep (three 880 Hz tones) as a WAV file, made in code so nothing binary ships with
// the plugin. It is played with Windows' own wave player, so it sounds even when the Windows sound scheme
// is set to "No Sounds" (which silences the Windows chime).
import { existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RATE = 22050;

/** 16-bit mono PCM WAV: `count` beeps of `toneMs`, `gapMs` apart, with soft edges so they don't click. */
export function beepWav({ hz = 880, toneMs = 180, gapMs = 120, count = 3, level = 0.6 } = {}): Buffer {
	const tone = Math.round((RATE * toneMs) / 1000), gap = Math.round((RATE * gapMs) / 1000), fade = Math.round(RATE * 0.008);
	const samples = count * tone + (count - 1) * gap;
	const buf = Buffer.alloc(44 + samples * 2);
	buf.write("RIFF", 0); buf.writeUInt32LE(36 + samples * 2, 4); buf.write("WAVE", 8);
	buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
	buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
	buf.write("data", 36); buf.writeUInt32LE(samples * 2, 40);
	for (let b = 0; b < count; b++) {
		const start = b * (tone + gap);
		for (let i = 0; i < tone; i++) {
			const edge = Math.min(1, i / fade, (tone - 1 - i) / fade);
			buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * hz * i) / RATE) * edge * level * 32767), 44 + (start + i) * 2);
		}
	}
	return buf;
}

/** Path of the beep file, written to the temp folder the first time it's needed. */
export function beepFile(): string {
	const file = join(tmpdir(), "windows-toolkit-beep-v1.wav");
	if (!existsSync(file)) writeFileSync(file, beepWav());
	return file;
}
