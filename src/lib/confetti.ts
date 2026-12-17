'use client';

export async function fireSubtleConfetti() {
  if (typeof window === 'undefined') return;
  try {
    const confetti = (await import('canvas-confetti')).default;
    confetti({
      particleCount: 42,
      spread: 62,
      startVelocity: 28,
      ticks: 65, // ~1 saniyelik hafif kutlama
      gravity: 1.05,
      scalar: 0.85,
      origin: { y: 0.68 },
      disableForReducedMotion: true,
      colors: ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#3b82f6'],
    });
  } catch {
    // Konfeti isteğe bağlı görsel efekt; hata durumunda sessizce geç
  }
}

export function triggerHaptic(durationMs = 10) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Haptik desteklenmiyorsa sessizce geç
    }
  }
}
