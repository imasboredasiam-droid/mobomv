export default function ChipLoader() {
  return (
    <div className="chip-loader" role="status" aria-label="Loading 3D view">
      <img src="/loader.svg" alt="" width={140} height={140} />
      <p>Engine loading…</p>
    </div>
  );
}
