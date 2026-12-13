// Every monitor off / on at once, shared by Monitor Control "All monitors" and the Sleep Screens key.
// Off = each monitor's own DDC/CI standby. Windows display power-off (SC_MONITORPOWER) is never used: on Modern
// Standby PCs it puts the whole PC to sleep. On = DDC/CI power on. Moving the mouse or typing also switches the
// monitors back on: while they are off, Windows' last-input time is checked every two seconds.
import { log } from "../../../shared/base.js";
import { ps, type PsResult } from "../../../shared/ps.js";

let off = false;
let offAt = 0;
let busy = false;
let watch: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

/** True while the monitors were switched off by a key and nobody has woken them yet. */
export function screensAreOff(): boolean { return off; }
/** Called whenever the state changes (keys repaint). Returns an unsubscribe function. */
export function onScreensChange(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }
function changed(): void { for (const fn of listeners) { try { fn(); } catch { /* key gone */ } } }

/** Switch every monitor off. The state flips first so keys turn green at once; it flips back if nothing answered. */
export async function allScreensOff(who: string): Promise<PsResult> {
	off = true; offAt = Date.now(); changed();
	busy = true;
	try {
		const r = await ps.run("fx", ["alloff"], 15_000);
		if (r.status !== "ok") { off = false; changed(); return r; }
		offAt = Date.now();
		startWatch();
		log.info(`all screens off (${who}): ${r.message}`);
		return r;
	} finally { busy = false; }
}

/** Switch every monitor back on. */
export async function allScreensOn(why: string): Promise<PsResult> {
	if (watch) { clearInterval(watch); watch = undefined; }
	busy = true;
	try {
		const r = await ps.run("fx", ["allon"], 15_000);
		off = false; changed();
		log.info(`all screens on (${why}): ${r.message}`);
		return r;
	} finally { busy = false; }
}

/** Press handler for both keys: off when on, on when off. */
export function toggleAllScreens(who: string): Promise<PsResult> {
	return off ? allScreensOn(`${who} key`) : allScreensOff(who);
}

function startWatch(): void {
	if (watch) clearInterval(watch);
	watch = setInterval(async () => {
		if (!off || busy) return;
		const r = await ps.run("fx", ["idle"], 5_000);
		const idle = Number(r.message);
		if (r.status === "ok" && Number.isFinite(idle) && idle >= 0 && idle < Date.now() - offAt - 1500) await allScreensOn("input");
	}, 2000);
}
