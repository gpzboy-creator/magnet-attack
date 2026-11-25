/** Full-screen "turn your phone" message while a phone is held upright; the game is paused under it. */
export function RotateDeviceOverlay() {
  return (
    <div
      dir="rtl"
      role="alert"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        background: 'rgba(2, 6, 23, 0.96)',
        color: '#f8fafc',
        fontFamily: '"Heebo", "Assistant", sans-serif',
        textAlign: 'center',
        padding: 24,
      }}
    >
      <style>{'@keyframes ma-rotate-hint{0%,25%{transform:rotate(0)}55%,85%{transform:rotate(-90deg)}100%{transform:rotate(0)}}'}</style>
      <div style={{ fontSize: 72, animation: 'ma-rotate-hint 2.4s ease-in-out infinite' }}>📱</div>
      <div style={{ fontSize: 22, fontWeight: 700 }}>סובבו את הטלפון לרוחב</div>
      <div style={{ fontSize: 15, opacity: 0.75 }}>המשחק מושהה עד שהמסך לרוחב</div>
    </div>
  );
}
