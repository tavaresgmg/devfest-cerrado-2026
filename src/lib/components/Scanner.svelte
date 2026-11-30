<script lang="ts">
	// Leitor ao vivo. Usa o BarcodeDetector nativo quando existe (Android) e o ZXing em WebAssembly no Safari.
	// O leitor só é baixado quando a câmera abre.
	import { onMount } from 'svelte';

	let { onCode, onClose }: { onCode: (code: string) => void; onClose: () => void } = $props();

	type Detector = { detect: (src: CanvasImageSource | ImageBitmap) => Promise<{ rawValue: string }[]> };
	let video: HTMLVideoElement;
	let file: HTMLInputElement;
	let mode = $state<'starting' | 'live' | 'denied' | 'nocam'>('starting');
	let stream: MediaStream | null = null;
	let stopped = false;

	async function detector(): Promise<Detector> {
		const Native = (globalThis as { BarcodeDetector?: { new (o: object): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
		if (Native && (await Native.getSupportedFormats()).includes('qr_code')) return new Native({ formats: ['qr_code'] });
		const [{ BarcodeDetector, prepareZXingModule }, { default: wasmUrl }] = await Promise.all([
			import('barcode-detector/ponyfill'),
			import('zxing-wasm/reader/zxing_reader.wasm?url')
		]);
		prepareZXingModule({ overrides: { locateFile: (p: string, prefix: string) => (p.endsWith('.wasm') ? wasmUrl : prefix + p) } });
		return new BarcodeDetector({ formats: ['qr_code'] });
	}
	const det = detector();

	function found(code: string) {
		if (stopped) return;
		stop();
		navigator.vibrate?.(30);
		onCode(code);
	}
	function stop() {
		stopped = true;
		stream?.getTracks().forEach((t) => t.stop());
	}

	onMount(() => {
		(async () => {
			try {
				stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
			} catch (e) {
				mode = (e as DOMException).name === 'NotAllowedError' ? 'denied' : 'nocam';
				return;
			}
			if (stopped) return stop();
			video.srcObject = stream;
			await video.play();
			mode = 'live';
			const d = await det;
			const loop = async () => {
				if (stopped) return;
				try {
					const [hit] = await d.detect(video);
					if (hit) return found(hit.rawValue);
				} catch { /* quadro ainda sem imagem */ }
				setTimeout(loop, 120);
			};
			loop();
		})();
		return stop;
	});

	async function fromPhoto() {
		const f = file.files?.[0];
		file.value = '';
		if (!f) return;
		const [hit] = await (await det).detect(await createImageBitmap(f));
		if (hit) found(hit.rawValue);
		else alertMsg = 'Não achamos um QR na foto. Chegue mais perto, com o QR inteiro e boa luz.';
	}
	let alertMsg = $state('');
</script>

<div class="scanner" role="dialog" aria-modal="true" aria-label="Ler QR Code">
	<video bind:this={video} playsinline muted class:on={mode === 'live'}></video>
	<div class="frame" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
	<div class="top">
		<button class="close" onclick={() => { stop(); onClose(); }} aria-label="Fechar leitor">✕</button>
	</div>
	<div class="bottom">
		{#if mode === 'starting'}<p>Abrindo a câmera…</p>
		{:else if mode === 'live'}<p>Aponte para o QR Code</p>
		{:else if mode === 'denied'}<p>A câmera está bloqueada. Libere nas configurações do navegador ou use uma foto.</p>
		{:else}<p>Não achamos uma câmera. Use uma foto do QR.</p>{/if}
		{#if alertMsg}<p class="err">{alertMsg}</p>{/if}
		<button class="btn" onclick={() => file.click()}>Usar uma foto</button>
		<input bind:this={file} type="file" accept="image/*" capture="environment" hidden onchange={fromPhoto} />
	</div>
</div>

<style>
	.scanner { position: fixed; inset: 0; z-index: 90; background: #000; color: #fff; display: grid; }
	video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 0.3s; }
	video.on { opacity: 1; }
	.frame { position: absolute; left: 50%; top: 42%; width: min(68vw, 280px); aspect-ratio: 1; transform: translate(-50%, -50%); }
	.frame span { position: absolute; width: 44px; height: 44px; border: 6px solid var(--yellow); }
	.frame span:nth-child(1) { top: 0; left: 0; border-right: 0; border-bottom: 0; border-radius: 18px 0 0 0; }
	.frame span:nth-child(2) { top: 0; right: 0; border-left: 0; border-bottom: 0; border-radius: 0 18px 0 0; }
	.frame span:nth-child(3) { bottom: 0; left: 0; border-right: 0; border-top: 0; border-radius: 0 0 0 18px; }
	.frame span:nth-child(4) { bottom: 0; right: 0; border-left: 0; border-top: 0; border-radius: 0 0 18px 0; }
	@media (prefers-reduced-motion: no-preference) {
		.frame { animation: breathe 2s ease-in-out infinite; }
	}
	@keyframes breathe { 50% { transform: translate(-50%, -50%) scale(0.94); } }
	.top { position: absolute; top: calc(12px + env(safe-area-inset-top, 0px)); right: max(16px, env(safe-area-inset-right, 0px)); }
	.close { width: 44px; height: 44px; border-radius: 50%; border: 2px solid #fff; background: rgba(0, 0, 0, 0.4); color: #fff; font-size: 18px; }
	.bottom {
		position: absolute; left: 0; right: 0; bottom: 0; padding: 20px max(16px, env(safe-area-inset-left, 0px)) calc(24px + env(safe-area-inset-bottom, 0px));
		display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; background: linear-gradient(transparent, rgba(0, 0, 0, 0.75));
		font-size: 17px; font-weight: 500;
	}
	.bottom .btn { color: #1e1e1e; background: #fff; border-color: #1e1e1e; }
	.err { color: #ffd427; font-size: 15px; }
</style>
