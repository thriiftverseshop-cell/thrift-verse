/**
 * Ambient gold light behind the campaign. Purely decorative: fixed so it does
 * not grow the scroll height, and inert to pointers.
 */
export default function DtAura() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="dt-drift absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full blur-[130px]"
        style={{ background: 'radial-gradient(circle, rgba(212,163,115,0.20), transparent 65%)' }}
      />
      <div
        className="dt-drift absolute top-1/3 -right-32 h-[420px] w-[420px] rounded-full blur-[120px]"
        style={{
          background: 'radial-gradient(circle, rgba(203,153,126,0.16), transparent 65%)',
          animationDelay: '-4s',
        }}
      />
      <div
        className="dt-drift absolute -bottom-40 -left-24 h-[460px] w-[460px] rounded-full blur-[130px]"
        style={{
          background: 'radial-gradient(circle, rgba(245,229,200,0.10), transparent 65%)',
          animationDelay: '-8s',
        }}
      />
    </div>
  );
}
