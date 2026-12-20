export function GraveyardBackground() {
  return (
    <div className="cemetery" aria-hidden="true">
      <img src="/cemetery.png" alt="" width={736} height={245} fetchPriority="high" />
      <span className="lantern" />
    </div>
  )
}
