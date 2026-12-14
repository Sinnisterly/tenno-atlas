let soundEnabled = false
let audio: AudioContext | undefined

export async function playEquipTone(short = false) {
  if (!soundEnabled) return
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') await audio.resume()
    if (!soundEnabled) return
    const now = audio.currentTime
    // A short low strike followed by a higher resonant note.
    for (const [pitch, delay, level, length] of short
      ? [
          [660, 0, 0.06, 0.12],
          [1320, 0.01, 0.018, 0.09],
        ]
      : [
          [392, 0, 0.12, 0.17],
          [784, 0.034, 0.085, 0.25],
          [1176, 0.038, 0.032, 0.19],
        ]) {
      const start = now + delay
      const note = audio.createOscillator()
      const gain = audio.createGain()
      note.frequency.value = pitch
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(level, start + 0.007)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
      note.connect(gain).connect(audio.destination)
      note.start(start)
      note.stop(start + length)
    }
  } catch {
    // Audio can be unavailable even when the browser exposes AudioContext.
  }
}

let renderIcons: () => void
export function bindSound(button: HTMLButtonElement, icons?: () => void) {
  if (icons) renderIcons = icons
  button.hidden = !window.AudioContext
  function sync() {
    for (const el of document.querySelectorAll<HTMLButtonElement>(
      '#atlas-sound,#equip-tone',
    )) {
      el.setAttribute('aria-pressed', String(soundEnabled))
      el.title = soundEnabled
        ? 'Mute interface sounds'
        : 'Turn on interface sounds'
      el.setAttribute('aria-label', 'Interface sounds')
      if (el.id === 'atlas-sound')
        el.innerHTML =
          '<i data-lucide="' +
          (soundEnabled ? 'volume-2' : 'volume-x') +
          '"></i>'
    }
    renderIcons?.()
  }
  sync()
  button.onclick = () => {
    soundEnabled = !soundEnabled
    sync()
    void playEquipTone()
  }
}
