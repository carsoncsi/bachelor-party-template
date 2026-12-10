/**
 * First paint before the cached payload is read.
 * Deliberately NOT the mascot: the gag here would cause layout shift, and
 * this has to land on exactly the geometry the real page uses.
 */
export function HomeSkeleton() {
  return (
    <div className="gutter" aria-busy="true" aria-label="Loading">
      <div className="flex justify-end pt-3 pb-1">
        <span className="skeleton h-4 w-24 rounded-full" />
      </div>
      <span className="skeleton block h-[42px] w-48 rounded-[10px]" />
      <span className="skeleton mt-2 block h-[22px] w-32 rounded-[8px]" />
      <div className="flex flex-col items-center pt-7 pb-2">
        <span className="skeleton block h-[76px] w-28 rounded-[14px]" />
        <span className="skeleton mt-3 block h-[22px] w-24 rounded-[8px]" />
      </div>
      <div className="skeleton mt-6 h-[192px] rounded-[18px]" />
      <span className="skeleton mt-7 block h-3.5 w-24 rounded-full" />
      <div className="skeleton mt-2 h-[92px] rounded-[18px]" />
    </div>
  );
}
