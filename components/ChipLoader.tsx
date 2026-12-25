export default function ChipLoader() {
  return (
    <div className="chip-loader" role="status" aria-label="Loading 3D view">
      <img src="/chip.svg" alt="" width={72} height={72} />
      <p>Engine loading…</p>
    </div>
  );
}
