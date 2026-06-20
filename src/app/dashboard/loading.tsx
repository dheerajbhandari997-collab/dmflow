export default function Loading() {
  return (
    <div className="animate-in">
      <div className="skeleton h-8 w-40" />
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="skeleton h-24" />
        <div className="skeleton h-24" />
        <div className="skeleton h-24" />
      </div>
      <div className="mt-4 space-y-3">
        <div className="skeleton h-20" />
        <div className="skeleton h-20" />
        <div className="skeleton h-20" />
      </div>
    </div>
  );
}
