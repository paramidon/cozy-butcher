/** The angle across the -π/+π seam must count as one small movement. */
export function angularStep(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function showCrank(root: HTMLElement, finish: () => void, cancel: () => void): void {
  root.replaceChildren();
  const label = document.createElement('p');
  label.textContent = 'Зажмите ручку и сделайте полный оборот. С клавиатуры — четыре нажатия стрелки вправо.';
  const dial = document.createElement('button');
  dial.type = 'button';
  dial.className = 'crank';
  dial.setAttribute('aria-label', 'Ручка мясорубки');
  const arm = document.createElement('span');
  arm.className = 'crank-arm';
  dial.append(arm);
  const progress = document.createElement('progress');
  progress.max = Math.PI * 2;
  progress.value = 0;
  progress.setAttribute('aria-label', 'Оборот ручки');
  const back = document.createElement('button');
  back.type = 'button';
  back.textContent = 'Отмена';
  back.onclick = cancel;
  root.append(label, dial, progress, back);
  root.hidden = false;
  dial.focus();
  let total = 0;
  let pointer: number | null = null;
  let last: number | null = null;
  let finished = false;
  const turn = (delta: number): void => {
    if (finished) return;
    total += delta;
    arm.style.transform = 'rotate(' + total + 'rad)';
    progress.value = Math.abs(total);
    if (Math.abs(total) + 1e-6 >= progress.max) {
      finished = true;
      finish();
    }
  };
  const angle = (event: PointerEvent): number | null => {
    const box = dial.getBoundingClientRect();
    const dx = event.clientX - box.left - box.width / 2;
    const dy = event.clientY - box.top - box.height / 2;
    if (Math.hypot(dx, dy) < box.width * 0.15) return null;
    return Math.atan2(dy, dx);
  };
  dial.onpointerdown = (event) => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    last = angle(event);
    dial.setPointerCapture(event.pointerId);
  };
  dial.onpointermove = (event) => {
    if (event.pointerId !== pointer) return;
    const next = angle(event);
    const previous = last;
    last = next;
    if (previous !== null && next !== null) turn(angularStep(previous, next));
  };
  dial.onlostpointercapture = () => { pointer = null; last = null; };
  dial.onkeydown = (event) => {
    if (event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) turn(Math.PI / 2);
  };
}

export function buttonChime(): void {
  if (typeof AudioContext === 'undefined') return;
  const audio = new AudioContext();
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.frequency.value = 1320;
  gain.gain.setValueAtTime(0.08, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.22);
  tone.connect(gain).connect(audio.destination);
  tone.onended = () => { void audio.close().catch(() => {}); };
  tone.start();
  tone.stop(audio.currentTime + 0.23);
}

